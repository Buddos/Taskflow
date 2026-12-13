from django.urls import path

from .views import CurrentUserView, LoginView, LogoutView, RegisterView, csrf_token

urlpatterns = [
    path("csrf/", csrf_token, name="csrf"),
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentUserView.as_view(), name="current-user"),
]