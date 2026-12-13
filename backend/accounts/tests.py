from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase

User = get_user_model()


class AuthenticationTests(APITestCase):
    def test_registration_accepts_full_name_and_generates_valid_username(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "name": "Ada Lovelace",
                "email": "ada@example.com",
                "password": "StrongPass!827",
                "confirm_password": "StrongPass!827",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email="ada@example.com")
        self.assertEqual(user.username, "ada-lovelace")
        self.assertEqual(user.first_name, "Ada Lovelace")
        self.assertEqual(response.data["user"]["display_name"], "Ada Lovelace")

    def test_registration_creates_hashed_password_and_session(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "sample",
                "email": "sample@example.com",
                "password": "StrongPass!827",
                "confirm_password": "StrongPass!827",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email="sample@example.com")
        self.assertNotEqual(user.password, "StrongPass!827")
        self.assertTrue(user.check_password("StrongPass!827"))
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

    def test_duplicate_email_is_rejected(self):
        User.objects.create_user(
            username="first", email="same@example.com", password="StrongPass!827"
        )
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "same@example.com",
                "password": "StrongPass!827",
                "confirm_password": "StrongPass!827",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_login_and_logout(self):
        User.objects.create_user(
            username="sample", email="sample@example.com", password="StrongPass!827"
        )
        login = self.client.post(
            "/api/auth/login/",
            {"email": "sample@example.com", "password": "StrongPass!827"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_invalid_login_returns_a_clear_error(self):
        response = self.client.post(
            "/api/auth/login/",
            {"email": "nobody@example.com", "password": "not-the-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Email or password is incorrect.")

    def test_authentication_endpoints_require_csrf_tokens(self):
        client = APIClient(enforce_csrf_checks=True)
        response = client.post(
            "/api/auth/register/",
            {
                "email": "csrf@example.com",
                "password": "StrongPass!827",
                "confirm_password": "StrongPass!827",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        client.get("/api/auth/csrf/")
        token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/auth/register/",
            {
                "email": "csrf@example.com",
                "password": "StrongPass!827",
                "confirm_password": "StrongPass!827",
            },
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 201)