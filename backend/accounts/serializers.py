from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    is_admin = serializers.BooleanField(source="is_staff", read_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "display_name", "email", "date_joined", "is_admin")
        read_only_fields = fields

    def get_display_name(self, user):
        return user.first_name or user.username


class AdminUserSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    is_admin = serializers.BooleanField(source="is_staff", read_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "display_name", "email", "date_joined", "is_admin", "is_active")
        read_only_fields = fields

    def get_display_name(self, user):
        return user.first_name or user.username