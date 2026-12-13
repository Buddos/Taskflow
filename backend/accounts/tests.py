from unittest.mock import MagicMock, patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from .models import SupabaseIdentity, SupabasePendingIdentity
from .supabase_auth import (
    SupabaseAuthError,
    SupabaseInvalidToken,
    _request,
    send_supabase_password_reset,
)

User = get_user_model()


class SupabaseAuthenticationTests(APITestCase):
    def test_user_email_is_unique_case_insensitively(self):
        User.objects.create_user(
            username="first",
            email="duplicate@example.com",
            password="StrongPass!827",
        )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                User.objects.create_user(
                    username="second",
                    email="DUPLICATE@example.com",
                    password="StrongPass!827",
                )

    def test_legacy_password_endpoints_are_disabled(self):
        registration = self.client.post(
            "/api/auth/register/",
            {"email": "new@example.com", "password": "StrongPass!827"},
            format="json",
        )
        login = self.client.post(
            "/api/auth/login/",
            {"email": "old@example.com", "password": "StrongPass!827"},
            format="json",
        )

        self.assertEqual(registration.status_code, 410)
        self.assertEqual(login.status_code, 410)

    @patch("accounts.views.verify_supabase_access_token")
    def test_verified_supabase_user_is_linked_to_existing_taskflow_account(self, verify_user):
        legacy_user = User.objects.create_user(
            username="legacy",
            email="legacy@example.com",
            password="LegacyPass!827",
        )
        SupabasePendingIdentity.objects.create(
            user=legacy_user,
            email=legacy_user.email,
        )
        supabase_user_id = uuid4()
        verify_user.return_value = {
            "id": str(supabase_user_id),
            "email": "legacy@example.com",
            "email_confirmed_at": "2026-01-01T00:00:00Z",
            "user_metadata": {"full_name": "Legacy User"},
        }

        response = self.client.post(
            "/api/auth/supabase/session/",
            {"access_token": "valid-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["id"], legacy_user.pk)
        self.assertEqual(response.data["user"]["display_name"], "Legacy User")
        self.assertTrue(SupabaseIdentity.objects.filter(
            user=legacy_user,
            supabase_user_id=supabase_user_id,
        ).exists())
        legacy_user.refresh_from_db()
        self.assertFalse(legacy_user.has_usable_password())
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.assertFalse(SupabasePendingIdentity.objects.filter(user=legacy_user).exists())

    @patch("accounts.views.verify_supabase_access_token")
    def test_existing_local_account_requires_password_reset_invitation(self, verify_user):
        User.objects.create_user(
            username="legacy",
            email="legacy@example.com",
            password="LegacyPass!827",
        )
        verify_user.return_value = {
            "id": str(uuid4()),
            "email": "legacy@example.com",
            "email_confirmed_at": "2026-01-01T00:00:00Z",
            "user_metadata": {},
        }

        response = self.client.post(
            "/api/auth/supabase/session/",
            {"access_token": "valid-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        self.assertFalse(SupabaseIdentity.objects.exists())

    @patch("accounts.views.verify_supabase_access_token")
    def test_verified_new_supabase_user_gets_a_local_taskflow_account(self, verify_user):
        verify_user.return_value = {
            "id": str(uuid4()),
            "email": "new@example.com",
            "email_confirmed_at": "2026-01-01T00:00:00Z",
            "user_metadata": {"full_name": "New User"},
        }

        response = self.client.post(
            "/api/auth/supabase/session/",
            {"access_token": "valid-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        user = User.objects.get(email="new@example.com")
        self.assertEqual(user.first_name, "New User")
        self.assertFalse(user.has_usable_password())
        self.assertTrue(SupabaseIdentity.objects.filter(user=user).exists())

    @patch("accounts.views.verify_supabase_access_token")
    def test_unconfirmed_supabase_email_cannot_link_a_local_account(self, verify_user):
        verify_user.return_value = {
            "id": str(uuid4()),
            "email": "unconfirmed@example.com",
            "user_metadata": {},
        }

        response = self.client.post(
            "/api/auth/supabase/session/",
            {"access_token": "unconfirmed-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="unconfirmed@example.com").exists())

    @patch("accounts.views.verify_supabase_access_token", side_effect=SupabaseInvalidToken)
    def test_invalid_supabase_token_is_rejected(self, verify_user):
        response = self.client.post(
            "/api/auth/supabase/session/",
            {"access_token": "invalid-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    @patch("accounts.views.send_supabase_password_reset")
    def test_password_reset_invites_legacy_accounts(self, send_reset):
        User.objects.create_user(
            username="legacy",
            email="legacy@example.com",
            password="LegacyPass!827",
        )

        response = self.client.post(
            "/api/auth/password-reset/",
            {"email": "LEGACY@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        send_reset.assert_called_once_with("legacy@example.com", provision_user=True)
        self.assertTrue(SupabasePendingIdentity.objects.filter(
            email="legacy@example.com"
        ).exists())

    @patch("accounts.views.send_supabase_password_reset")
    def test_password_reset_response_does_not_disclose_unknown_accounts(self, send_reset):
        response = self.client.post(
            "/api/auth/password-reset/",
            {"email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["detail"],
            "If an account exists for this email, reset instructions will be sent.",
        )
        send_reset.assert_called_once_with("unknown@example.com", provision_user=False)

    @patch(
        "accounts.views.send_supabase_password_reset",
        side_effect=SupabaseAuthError("Supabase unavailable."),
    )
    def test_failed_invitation_does_not_leave_a_pending_account_link(self, send_reset):
        legacy_user = User.objects.create_user(
            username="legacy",
            email="legacy@example.com",
            password="LegacyPass!827",
        )

        with self.assertLogs("accounts.views", level="ERROR"):
            response = self.client.post(
                "/api/auth/password-reset/",
                {"email": "legacy@example.com"},
                format="json",
            )

        self.assertEqual(response.status_code, 503)
        self.assertFalse(SupabasePendingIdentity.objects.filter(user=legacy_user).exists())

    @patch("accounts.views.send_supabase_password_reset")
    def test_password_reset_endpoint_requires_csrf(self, send_reset):
        User.objects.create_user(
            username="legacy",
            email="legacy@example.com",
            password="LegacyPass!827",
        )
        client = APIClient(enforce_csrf_checks=True)
        payload = {"email": "legacy@example.com"}

        response = client.post("/api/auth/password-reset/", payload, format="json")
        self.assertEqual(response.status_code, 403)

        client.get("/api/auth/csrf/")
        token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/auth/password-reset/",
            payload,
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 200)

    @patch("accounts.views.create_supabase_staff_user")
    def test_staff_can_bootstrap_supabase_auth_with_their_django_password(
        self, create_supabase_user
    ):
        admin = User.objects.create_superuser(
            username="admin",
            email="admin@example.com",
            password="AdminPass!827",
        )
        supabase_user_id = uuid4()
        create_supabase_user.return_value = supabase_user_id

        response = self.client.post(
            "/api/auth/supabase/bootstrap-staff/",
            {"email": "admin@example.com", "password": "AdminPass!827"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        create_supabase_user.assert_called_once_with(
            "admin@example.com",
            "AdminPass!827",
            "",
        )
        self.assertTrue(SupabaseIdentity.objects.filter(
            user=admin,
            supabase_user_id=supabase_user_id,
        ).exists())
        admin.refresh_from_db()
        self.assertFalse(admin.has_usable_password())

    @patch("accounts.views.create_supabase_staff_user")
    def test_non_staff_users_cannot_use_staff_bootstrap(self, create_supabase_user):
        User.objects.create_user(
            username="member",
            email="member@example.com",
            password="MemberPass!827",
        )

        response = self.client.post(
            "/api/auth/supabase/bootstrap-staff/",
            {"email": "member@example.com", "password": "MemberPass!827"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        create_supabase_user.assert_not_called()

    @patch("accounts.views.create_supabase_staff_user")
    def test_existing_linked_admin_must_reset_supabase_password(self, create_supabase_user):
        admin = User.objects.create_superuser(
            username="admin",
            email="admin@example.com",
            password="AdminPass!827",
        )
        SupabaseIdentity.objects.create(user=admin, supabase_user_id=uuid4())

        response = self.client.post(
            "/api/auth/supabase/bootstrap-staff/",
            {"email": "admin@example.com", "password": "AdminPass!827"},
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        create_supabase_user.assert_not_called()


class SupabaseProviderTests(APITestCase):
    @patch("accounts.supabase_auth.urlopen")
    def test_request_removes_whitespace_from_api_key_headers(self, urlopen):
        response = MagicMock()
        response.__enter__.return_value = response
        response.read.return_value = b"{}"
        response.status = 200
        urlopen.return_value = response

        _request("GET", "user", "anon-\nkey")

        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_header("Apikey"), "anon-key")
        self.assertEqual(request.get_header("Authorization"), "Bearer anon-key")

    @override_settings(
        SUPABASE_AUTH_URL="https://project.supabase.co",
        SUPABASE_ANON_KEY="anon-key",
        SUPABASE_SERVICE_ROLE_KEY="server-only-key",
        SUPABASE_AUTH_REDIRECT_URL="https://taskflow.example/reset-password",
    )
    @patch("accounts.supabase_auth._request", return_value=(200, {"id": "invited-user"}))
    def test_legacy_user_is_invited_with_the_reset_redirect(self, request):
        send_supabase_password_reset("legacy@example.com", provision_user=True)

        request.assert_called_once_with(
            "POST",
            "invite",
            "server-only-key",
            payload={"email": "legacy@example.com"},
            query={"redirect_to": "https://taskflow.example/reset-password"},
        )

    @override_settings(
        SUPABASE_AUTH_URL="https://project.supabase.co",
        SUPABASE_ANON_KEY="anon-key",
        SUPABASE_SERVICE_ROLE_KEY="server-only-key",
        SUPABASE_AUTH_REDIRECT_URL="https://taskflow.example/reset-password",
    )
    @patch(
        "accounts.supabase_auth._request",
        side_effect=[
            (422, {"msg": "User already registered"}),
            (200, {}),
        ],
    )
    def test_existing_supabase_identity_receives_recovery_email(self, request):
        send_supabase_password_reset("member@example.com", provision_user=True)

        self.assertEqual(request.call_count, 2)
        self.assertEqual(request.call_args_list[1].kwargs["payload"], {
            "email": "member@example.com",
        })
        self.assertEqual(request.call_args_list[1].kwargs["query"], {
            "redirect_to": "https://taskflow.example/reset-password",
        })


class AdminUserManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="admin",
            email="admin@example.com",
            password="StrongPass!827",
            is_staff=True,
        )
        self.member = User.objects.create_user(
            username="member",
            email="member@example.com",
            password="StrongPass!827",
        )

    def test_user_listing_requires_staff_access(self):
        self.assertEqual(self.client.get("/api/auth/users/").status_code, 401)

        self.client.force_authenticate(user=self.member)
        self.assertEqual(self.client.get("/api/auth/users/").status_code, 403)

        self.client.force_authenticate(user=self.admin)
        response = self.client.get("/api/auth/users/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {user["email"] for user in response.data["users"]},
            {"admin@example.com", "member@example.com"},
        )
        self.assertTrue(next(
            user for user in response.data["users"] if user["email"] == "admin@example.com"
        )["is_admin"])

    def test_staff_can_delete_another_user(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.delete(f"/api/auth/users/{self.member.pk}/")

        self.assertEqual(response.status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.member.pk).exists())

    @patch("accounts.views.delete_supabase_user")
    def test_staff_deletion_removes_the_linked_supabase_identity(self, delete_identity):
        supabase_user_id = uuid4()
        SupabaseIdentity.objects.create(
            user=self.member,
            supabase_user_id=supabase_user_id,
        )
        self.client.force_authenticate(user=self.admin)

        response = self.client.delete(f"/api/auth/users/{self.member.pk}/")

        self.assertEqual(response.status_code, 204)
        delete_identity.assert_called_once_with(supabase_user_id)

    @patch(
        "accounts.views.delete_supabase_user",
        side_effect=SupabaseAuthError("Supabase unavailable."),
    )
    def test_account_is_kept_if_supabase_identity_deletion_fails(self, delete_identity):
        SupabaseIdentity.objects.create(
            user=self.member,
            supabase_user_id=uuid4(),
        )
        self.client.force_authenticate(user=self.admin)

        with self.assertLogs("accounts.views", level="ERROR"):
            response = self.client.delete(f"/api/auth/users/{self.member.pk}/")

        self.assertEqual(response.status_code, 503)
        self.assertTrue(User.objects.filter(pk=self.member.pk).exists())

    def test_staff_cannot_delete_their_own_account(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.delete(f"/api/auth/users/{self.admin.pk}/")

        self.assertEqual(response.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())
