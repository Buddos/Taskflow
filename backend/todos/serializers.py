from rest_framework import serializers

from .models import TodoItem, TodoList


class TodoItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = TodoItem
        fields = ("id", "text", "is_completed", "due_date", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_text(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Task text cannot be empty.")
        return value


class TodoListSerializer(serializers.ModelSerializer):
    total_tasks = serializers.IntegerField(read_only=True)
    open_tasks = serializers.IntegerField(read_only=True)
    completed_tasks = serializers.IntegerField(read_only=True)

    class Meta:
        model = TodoList
        fields = (
            "id",
            "name",
            "created_at",
            "updated_at",
            "total_tasks",
            "open_tasks",
            "completed_tasks",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("List name cannot be empty.")
        return value


class TodoListDetailSerializer(TodoListSerializer):
    items = TodoItemSerializer(many=True, read_only=True)

    class Meta(TodoListSerializer.Meta):
        fields = TodoListSerializer.Meta.fields + ("items",)