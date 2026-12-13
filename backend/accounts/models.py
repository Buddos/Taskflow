from django.conf import settings
from django.db import models


class SupabaseIdentity(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="supabase_identity",
    )
    supabase_user_id = models.UUIDField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)


class SupabasePendingIdentity(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="supabase_pending_identity",
    )
    email = models.EmailField()
    requested_at = models.DateTimeField(auto_now=True)