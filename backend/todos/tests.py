from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import TodoItem, TodoList

User = get_user_model()


class TodoOwnershipTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner", email="owner@example.com", password="StrongPass!827"
        )
        self.other = User.objects.create_user(
            username="other", email="other@example.com", password="StrongPass!827"
        )
        self.todo_list = TodoList.objects.create(user=self.owner, name="Personal")
        self.item = TodoItem.objects.create(todo_list=self.todo_list, text="Private task")

    def test_unauthenticated_list_requests_return_401(self):
        response = self.client.get("/api/lists/")
        self.assertEqual(response.status_code, 401)

    def test_user_cannot_read_or_change_another_users_list(self):
        self.client.force_authenticate(self.other)
        collection = self.client.get("/api/lists/")
        self.assertEqual(collection.status_code, 200)
        self.assertEqual(collection.data, [])
        self.assertEqual(self.client.get(f"/api/lists/{self.todo_list.pk}/").status_code, 404)
        self.assertEqual(
            self.client.patch(
                f"/api/lists/{self.todo_list.pk}/", {"name": "Stolen"}, format="json"
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/lists/{self.todo_list.pk}/").status_code, 404
        )
        self.todo_list.refresh_from_db()
        self.assertEqual(self.todo_list.name, "Personal")

    def test_user_cannot_read_change_or_delete_another_users_task(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.patch(f"/api/items/{self.item.pk}/", {"text": "No"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/items/{self.item.pk}/").status_code, 404)
        self.item.refresh_from_db()
        self.assertEqual(self.item.text, "Private task")

    def test_nested_tasks_and_counts_are_persisted(self):
        self.client.force_authenticate(self.owner)
        created_list = self.client.post("/api/lists/", {"name": "Work"}, format="json")
        self.assertEqual(created_list.status_code, 201)
        list_id = created_list.data["id"]
        created_item = self.client.post(
            f"/api/lists/{list_id}/items/",
            {"text": "Ship it", "due_date": "2026-12-20"},
            format="json",
        )
        self.assertEqual(created_item.status_code, 201)
        self.assertEqual(created_item.data["due_date"], "2026-12-20")
        item_id = created_item.data["id"]
        edited = self.client.patch(
            f"/api/items/{item_id}/", {"text": "Updated task"}, format="json"
        )
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data["text"], "Updated task")
        completed = self.client.patch(
            f"/api/items/{item_id}/", {"is_completed": True}, format="json"
        )
        self.assertEqual(completed.status_code, 200)
        reopened = self.client.patch(
            f"/api/items/{item_id}/", {"is_completed": False}, format="json"
        )
        self.assertEqual(reopened.status_code, 200)
        self.assertFalse(reopened.data["is_completed"])
        fetched = self.client.get(f"/api/lists/{list_id}/")
        self.assertEqual(fetched.data["total_tasks"], 1)
        self.assertEqual(fetched.data["open_tasks"], 1)
        self.assertEqual(fetched.data["items"][0]["text"], "Updated task")
        self.assertEqual(fetched.data["items"][0]["due_date"], "2026-12-20")

    def test_due_date_can_be_cleared(self):
        self.client.force_authenticate(self.owner)
        response = self.client.patch(
            f"/api/items/{self.item.pk}/", {"due_date": None}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["due_date"])

    def test_cannot_add_item_to_another_users_list(self):
        self.client.force_authenticate(self.other)
        response = self.client.post(
            f"/api/lists/{self.todo_list.pk}/items/",
            {"text": "Unauthorized"},
            format="json",
        )
        self.assertEqual(response.status_code, 404)

    def test_deleting_a_list_deletes_its_tasks(self):
        self.client.force_authenticate(self.owner)
        response = self.client.delete(f"/api/lists/{self.todo_list.pk}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(TodoItem.objects.filter(pk=self.item.pk).exists())