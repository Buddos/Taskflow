from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.text import slugify
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "display_name", "email", "date_joined")
        read_only_fields = fields

    def get_display_name(self, user):
        return user.first_name or user.username


class RegistrationSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        display_name = attrs.get("name", "").strip()
        username = attrs.get("username", "").strip()
        generated_username = bool(display_name) or not username
        if display_name:
            username = slugify(display_name)
        if not username:
            username = slugify(attrs["email"].split("@", 1)[0]) or "taskflow-user"
        if generated_username:
            base = username[:150]
            suffix = 1
            while User.objects.filter(username__iexact=username).exists():
                ending = str(suffix)
                username = f"{base[:150 - len(ending)]}{ending}"
                suffix += 1
        elif User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({"username": "This username is already taken."})
        try:
            User._meta.get_field("username").run_validators(username)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"username": list(exc.messages)}) from exc
        attrs["username"] = username
        if display_name:
            attrs["first_name"] = display_name
        try:
            validate_password(
                attrs["password"],
                User(
                    username=username,
                    email=attrs["email"],
                    first_name=display_name,
                ),
            )
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        validated_data.pop("name", None)
        password = validated_data.pop("password")
        return User.objects.create_user(password=password, **validated_data)