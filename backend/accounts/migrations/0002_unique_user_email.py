from django.conf import settings
from django.db import migrations
from django.db.models import Count
from django.db.models.functions import Lower, Trim


INDEX_NAME = "accounts_user_email_ci_unique"


def create_unique_email_index(apps, schema_editor):
    app_label, model_name = settings.AUTH_USER_MODEL.split(".")
    user_model = apps.get_model(app_label, model_name)
    manager = user_model._default_manager.using(schema_editor.connection.alias)
    duplicates = (
        manager.exclude(email="")
        .values(normalized_email=Lower(Trim("email")))
        .annotate(total=Count("pk"))
        .filter(total__gt=1)
    )
    if duplicates.exists():
        raise RuntimeError(
            "Resolve duplicate user email addresses before applying this migration."
        )

    quote_name = schema_editor.connection.ops.quote_name
    table = quote_name(user_model._meta.db_table)
    column = quote_name(user_model._meta.get_field("email").column)
    index = quote_name(INDEX_NAME)
    schema_editor.execute(
        f"CREATE UNIQUE INDEX {index} ON {table} "
        f"(LOWER(TRIM({column}))) WHERE {column} <> ''"
    )


def drop_unique_email_index(apps, schema_editor):
    index = schema_editor.connection.ops.quote_name(INDEX_NAME)
    schema_editor.execute(f"DROP INDEX {index}")


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [
        migrations.RunPython(create_unique_email_index, drop_unique_email_index),
    ]
