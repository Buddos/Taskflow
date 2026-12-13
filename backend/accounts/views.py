import logging
from datetime import timedelta
from uuid import UUID

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.utils import timezone
from django.utils.text import slugify
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.serializers import EmailField, Serializer
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import SupabaseIdentity, SupabasePendingIdentity
from .serializers import AdminUserSerializer, UserSerializer
from .supabase_auth import (
    SupabaseAuthError,
    SupabaseInvalidToken,
    SupabaseUserAlreadyExists,
    create_supabase_staff_user,
    delete_supabase_user,
    send_supabase_password_reset,
    verify_supabase_access_token,
)

User = get_user_model()
logger = logging.getLogger(__name__)


@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(
            {"detail": "Create accounts through Supabase Auth."},
            status=status.HTTP_410_GONE,
        )


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(
            {"detail": "Sign in through Supabase Auth."},
            status=status.HTTP_410_GONE,
        )


class CurrentUserView(APIView):
    def get(self, request):
        return Response({"user": UserSerializer(request.user).data})


class PasswordResetRequestSerializer(Serializer):
    email = EmailField()


class SupabaseAccountConflict(Exception):
    pass


class SupabaseAccountInactive(Exception):
    pass


class SupabaseLegacyAccountNotInvited(Exception):
    pass


def _new_local_username(email, display_name):
    base = slugify(display_name) if display_name else slugify(email.split("@", 1)[0])
    base = base[:150] or "taskflow-user"
    username = base
    suffix = 1
    while User.objects.filter(username__iexact=username).exists():
        ending = str(suffix)
        username = f"{base[:150 - len(ending)]}{ending}"
        suffix += 1
    return username


def _link_supabase_user(supabase_user):
    raw_id = supabase_user.get("id")
    raw_email = supabase_user.get("email")
    if not isinstance(raw_id, str) or not isinstance(raw_email, str):
        raise SupabaseInvalidToken("Supabase returned an incomplete user.")
    try:
        supabase_user_id = UUID(raw_id)
    except ValueError as error:
        raise SupabaseInvalidToken("Supabase returned an incomplete user.") from error
    email = raw_email.strip().lower()
    if not email:
        raise SupabaseInvalidToken("Supabase returned an incomplete user.")

    metadata = supabase_user.get("user_metadata")
    metadata = metadata if isinstance(metadata, dict) else {}
    display_name = str(metadata.get("full_name") or metadata.get("name") or "").strip()[:150]

    with transaction.atomic():
        identity = (
            SupabaseIdentity.objects.select_related("user")
            .filter(supabase_user_id=supabase_user_id)
            .first()
        )
        if identity:
            user = identity.user
        else:
            matches = list(User.objects.filter(email__iexact=email).order_by("pk")[:2])
            if len(matches) > 1:
                raise SupabaseAccountConflict("The account email matches multiple local users.")
            if matches:
                user = matches[0]
                pending = SupabasePendingIdentity.objects.filter(
                    user=user,
                    email__iexact=email,
                    requested_at__gte=timezone.now() - timedelta(hours=1),
                ).first()
                if pending is None:
                    raise SupabaseLegacyAccountNotInvited(
                        "Use Forgot password to link this existing TaskFlow account."
                    )
            else:
                try:
                    with transaction.atomic():
                        user = User.objects.create_user(
                            username=_new_local_username(email, display_name),
                            email=email,
                            first_name=display_name,
                            password=None,
                        )
                except IntegrityError as error:
                    if User.objects.filter(email__iexact=email).exists():
                        raise SupabaseAccountConflict(
                            "An account already exists with this email."
                        ) from error
                    raise
            try:
                with transaction.atomic():
                    SupabaseIdentity.objects.create(
                        user=user,
                        supabase_user_id=supabase_user_id,
                    )
            except IntegrityError:
                identity = (
                    SupabaseIdentity.objects.select_related("user")
                    .filter(supabase_user_id=supabase_user_id)
                    .first()
                )
                if identity is None:
                    raise SupabaseAccountConflict(
                        "This local account is already linked to another Supabase account."
                    )
                user = identity.user
        SupabasePendingIdentity.objects.filter(user=user).delete()

        if not user.is_active:
            raise SupabaseAccountInactive("This account is inactive.")

        changed_fields = set()
        if user.email != email:
            if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
                raise SupabaseAccountConflict("This email is already linked to another account.")
            user.email = email
            changed_fields.add("email")
        if display_name and user.first_name != display_name:
            user.first_name = display_name
            changed_fields.add("first_name")
        if user.has_usable_password():
            user.set_unusable_password()
            changed_fields.add("password")
        if changed_fields:
            user.save(update_fields=sorted(changed_fields))
    return user


@method_decorator(csrf_protect, name="dispatch")
class SupabaseSessionView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        access_token = request.data.get("access_token")
        if not isinstance(access_token, str) or not access_token or len(access_token) > 8192:
            return Response(
                {"detail": "A valid Supabase access token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            supabase_user = verify_supabase_access_token(access_token)
            is_email_confirmed = (
                supabase_user.get("email_confirmed_at")
                or supabase_user.get("confirmed_at")
                or supabase_user.get("email_confirmed")
            )
            if not is_email_confirmed:
                return Response(
                    {"detail": "Confirm your email before signing in."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            user = _link_supabase_user(supabase_user)
        except SupabaseInvalidToken:
            return Response(
                {"detail": "Your Supabase session is invalid or expired."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        except SupabaseAccountInactive:
            return Response(
                {"detail": "This account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )
        except SupabaseLegacyAccountNotInvited as error:
            return Response({"detail": str(error)}, status=status.HTTP_409_CONFLICT)
        except SupabaseAccountConflict as error:
            return Response({"detail": str(error)}, status=status.HTTP_409_CONFLICT)
        except SupabaseAuthError:
            logger.exception("Could not verify the Supabase session.")
            return Response(
                {"detail": "Supabase authentication is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return Response({"user": UserSerializer(user).data})


@method_decorator(csrf_protect, name="dispatch")
class SupabaseStaffBootstrapView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "staff_bootstrap"

    def post(self, request):
        email_serializer = EmailField()
        email = email_serializer.run_validation(request.data.get("email", "")).strip().lower()
        password = request.data.get("password")
        if not isinstance(password, str) or not password or len(password) > 1024:
            return Response(
                {"detail": "A valid password is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        candidates = list(
            User.objects.filter(email__iexact=email, is_active=True, is_staff=True).order_by("pk")[:2]
        )
        user = candidates[0] if len(candidates) == 1 else None
        authenticated = (
            authenticate(request, username=user.username, password=password) if user else None
        )
        if authenticated is None or not authenticated.is_staff:
            return Response(
                {"detail": "Email or password is incorrect."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if SupabaseIdentity.objects.filter(user=authenticated).exists():
            return Response(
                {"detail": "Use Forgot password to update this admin's Supabase password."},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            supabase_user_id = create_supabase_staff_user(
                authenticated.email,
                password,
                authenticated.first_name,
            )
        except SupabaseUserAlreadyExists:
            return Response(
                {"detail": "This admin already has a Supabase identity. Use Forgot password to link it."},
                status=status.HTTP_409_CONFLICT,
            )
        except SupabaseAuthError:
            logger.exception("Could not provision the Django staff account in Supabase Auth.")
            return Response(
                {"detail": "Admin sign-in setup is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            with transaction.atomic():
                SupabaseIdentity.objects.create(
                    user=authenticated,
                    supabase_user_id=UUID(str(supabase_user_id)),
                )
                authenticated.set_unusable_password()
                authenticated.save(update_fields=["password"])
        except (IntegrityError, ValueError):
            try:
                delete_supabase_user(supabase_user_id)
            except SupabaseAuthError:
                logger.exception("Could not clean up an unlinked Supabase staff identity.")
            return Response(
                {"detail": "Admin sign-in setup could not be completed. Use Forgot password to continue."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class PasswordResetRequestView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        matches = list(
            User.objects.filter(email__iexact=email, is_active=True).order_by("pk")[:2]
        )
        user = matches[0] if len(matches) == 1 else None
        provision_user = (
            user is not None
            and not SupabaseIdentity.objects.filter(user=user).exists()
        )
        pending = None
        pending_created = False
        if provision_user:
            pending, pending_created = SupabasePendingIdentity.objects.update_or_create(
                user=user,
                defaults={"email": email},
            )
        try:
            send_supabase_password_reset(email, provision_user=provision_user)
        except SupabaseAuthError:
            logger.exception("Could not start the Supabase password reset flow.")
            if pending_created:
                pending.delete()
            return Response(
                {"detail": "Password reset is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({
            "detail": "If an account exists for this email, reset instructions will be sent."
        })


class AdminUsersView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        users = User.objects.all().order_by("-date_joined", "id")
        return Response({"users": AdminUserSerializer(users, many=True).data})


class AdminUserDeleteView(APIView):
    permission_classes = [IsAdminUser]

    def delete(self, request, user_id):
        if request.user.pk == user_id:
            return Response(
                {"detail": "You cannot delete your own admin account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = get_object_or_404(User, pk=user_id)
        identity = SupabaseIdentity.objects.filter(user=user).first()
        if identity:
            try:
                delete_supabase_user(identity.supabase_user_id)
            except SupabaseAuthError:
                logger.exception("Could not delete the user's Supabase Auth identity.")
                return Response(
                    {"detail": "The Supabase identity could not be deleted; the account was not removed."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response({"detail": "Signed out."})