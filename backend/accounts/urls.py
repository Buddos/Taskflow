from django.urls import path

from .views import (
    AdminUserDeleteView,
    AdminUsersView,
    CurrentUserView,
    LoginView,
    LogoutView,
    PasswordResetRequestView,
    RegisterView,
    SupabaseSessionView,
    SupabaseStaffBootstrapView,
    csrf_token,
)

urlpatterns = [
    path("csrf/", csrf_token, name="csrf"),
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentUserView.as_view(), name="current-user"),
    path("supabase/session/", SupabaseSessionView.as_view(), name="supabase-session"),
    path("supabase/bootstrap-staff/", SupabaseStaffBootstrapView.as_view(), name="supabase-staff-bootstrap"),
    path("password-reset/", PasswordResetRequestView.as_view(), name="password-reset"),
    path("users/", AdminUsersView.as_view(), name="admin-users"),
    path("users/<int:user_id>/", AdminUserDeleteView.as_view(), name="admin-user-detail"),
]