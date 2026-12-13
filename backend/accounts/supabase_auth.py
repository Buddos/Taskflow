import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings


class SupabaseAuthError(Exception):
    pass


class SupabaseInvalidToken(SupabaseAuthError):
    pass


class SupabaseUserAlreadyExists(SupabaseAuthError):
    pass


def _request(method, endpoint, api_key, payload=None, access_token=None, query=None):
    auth_url = settings.SUPABASE_AUTH_URL
    if not auth_url or not api_key:
        raise SupabaseAuthError("Supabase Auth configuration is incomplete.")

    api_key = "".join(api_key.split())
    url = f"{auth_url}/auth/v1/{endpoint}"
    if query:
        url = f"{url}?{urlencode(query)}"
    headers = {
        "Accept": "application/json",
        "apikey": api_key,
        "Authorization": f"Bearer {access_token or api_key}",
    }
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    request = Request(url, data=data, headers=headers, method=method)

    try:
        with urlopen(request, timeout=10) as response:
            response_body = response.read()
            status_code = response.status
    except HTTPError as error:
        response_body = error.read()
        status_code = error.code
    except (TimeoutError, URLError) as error:
        raise SupabaseAuthError("Could not reach Supabase Auth.") from error

    if not response_body:
        return status_code, {}
    try:
        return status_code, json.loads(response_body)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise SupabaseAuthError("Supabase Auth returned an invalid response.") from error


def verify_supabase_access_token(access_token):
    if not settings.SUPABASE_ANON_KEY:
        raise SupabaseAuthError("Supabase Auth configuration is incomplete.")
    status_code, user = _request(
        "GET",
        "user",
        settings.SUPABASE_ANON_KEY,
        access_token=access_token,
    )
    if status_code in (401, 403):
        raise SupabaseInvalidToken("Supabase access token is invalid or expired.")
    if status_code != 200:
        raise SupabaseAuthError("Supabase could not verify the access token.")
    if not isinstance(user, dict):
        raise SupabaseAuthError("Supabase returned an invalid user response.")
    return user


def create_supabase_staff_user(email, password, display_name):
    service_key = settings.SUPABASE_SERVICE_ROLE_KEY
    if not service_key:
        raise SupabaseAuthError("Supabase service-role key is not configured.")
    status_code, response = _request(
        "POST",
        "admin/users",
        service_key,
        payload={
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {"full_name": display_name},
        },
    )
    if status_code in (400, 409, 422):
        detail = json.dumps(response).lower()
        if any(marker in detail for marker in ("email_exists", "already registered")):
            raise SupabaseUserAlreadyExists("This admin email already exists in Supabase Auth.")
    if status_code not in (200, 201) or not isinstance(response, dict):
        raise SupabaseAuthError("Supabase could not create the admin identity.")
    try:
        return response["id"]
    except KeyError as error:
        raise SupabaseAuthError("Supabase returned an incomplete admin identity.") from error


def send_supabase_password_reset(email, provision_user):
    service_key = settings.SUPABASE_SERVICE_ROLE_KEY
    if not service_key or not settings.SUPABASE_ANON_KEY:
        raise SupabaseAuthError("Supabase Auth configuration is incomplete.")

    if provision_user:
        status_code, response = _request(
            "POST",
            "invite",
            service_key,
            payload={"email": email},
            query={"redirect_to": settings.SUPABASE_AUTH_REDIRECT_URL},
        )
        if status_code in (200, 201):
            return
        detail = json.dumps(response).lower()
        if status_code not in (400, 409, 422) or not any(
            marker in detail for marker in ("email_exists", "already registered", "already been registered")
        ):
            raise SupabaseAuthError("Supabase could not send an account invitation.")

    status_code, _ = _request(
        "POST",
        "recover",
        settings.SUPABASE_ANON_KEY,
        payload={"email": email},
        query={"redirect_to": settings.SUPABASE_AUTH_REDIRECT_URL},
    )
    if status_code not in (200, 201):
        raise SupabaseAuthError("Supabase could not send password recovery instructions.")


def delete_supabase_user(supabase_user_id):
    service_key = settings.SUPABASE_SERVICE_ROLE_KEY
    if not service_key:
        raise SupabaseAuthError("Supabase service-role key is not configured.")
    status_code, _ = _request(
        "DELETE",
        f"admin/users/{supabase_user_id}",
        service_key,
    )
    if status_code not in (200, 204, 404):
        raise SupabaseAuthError("Supabase could not delete the user identity.")
