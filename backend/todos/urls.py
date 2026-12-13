from django.urls import path

from .views import (
    TodoItemCollectionView,
    TodoItemDetailView,
    TodoListCollectionView,
    TodoListDetailView,
)

urlpatterns = [
    path("lists/", TodoListCollectionView.as_view(), name="list-collection"),
    path("lists/<int:pk>/", TodoListDetailView.as_view(), name="list-detail"),
    path("lists/<int:list_id>/items/", TodoItemCollectionView.as_view(), name="item-collection"),
    path("items/<int:pk>/", TodoItemDetailView.as_view(), name="item-detail"),
]