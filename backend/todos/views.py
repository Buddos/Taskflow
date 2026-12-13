from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import TodoItem, TodoList
from .serializers import TodoItemSerializer, TodoListDetailSerializer, TodoListSerializer


def owned_lists(user):
    return TodoList.objects.filter(user=user).annotate(
        total_tasks=Count("items", distinct=True),
        open_tasks=Count("items", filter=Q(items__is_completed=False), distinct=True),
        completed_tasks=Count("items", filter=Q(items__is_completed=True), distinct=True),
    )


class TodoListCollectionView(APIView):
    def get(self, request):
        return Response(TodoListSerializer(owned_lists(request.user), many=True).data)

    def post(self, request):
        serializer = TodoListSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        todo_list = serializer.save(user=request.user)
        result = owned_lists(request.user).get(pk=todo_list.pk)
        return Response(TodoListSerializer(result).data, status=status.HTTP_201_CREATED)


class TodoListDetailView(APIView):
    def get_object(self, request, pk):
        return get_object_or_404(owned_lists(request.user), pk=pk)

    def get(self, request, pk):
        return Response(TodoListDetailSerializer(self.get_object(request, pk)).data)

    def patch(self, request, pk):
        todo_list = self.get_object(request, pk)
        serializer = TodoListSerializer(todo_list, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(TodoListSerializer(self.get_object(request, pk)).data)

    def delete(self, request, pk):
        self.get_object(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TodoItemCollectionView(APIView):
    def get_list(self, request, list_id):
        return get_object_or_404(TodoList, pk=list_id, user=request.user)

    def get(self, request, list_id):
        return Response(TodoItemSerializer(self.get_list(request, list_id).items.all(), many=True).data)

    def post(self, request, list_id):
        todo_list = self.get_list(request, list_id)
        serializer = TodoItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save(todo_list=todo_list)
        todo_list.save(update_fields=("updated_at",))
        return Response(TodoItemSerializer(item).data, status=status.HTTP_201_CREATED)


class TodoItemDetailView(APIView):
    def get_object(self, request, pk):
        return get_object_or_404(TodoItem, pk=pk, todo_list__user=request.user)

    def patch(self, request, pk):
        item = self.get_object(request, pk)
        serializer = TodoItemSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        item.todo_list.save(update_fields=("updated_at",))
        return Response(TodoItemSerializer(item).data)

    def delete(self, request, pk):
        self.get_object(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)