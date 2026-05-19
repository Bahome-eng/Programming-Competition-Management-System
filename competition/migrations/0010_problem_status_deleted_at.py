from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("competition", "0009_add_indexes"),
    ]

    operations = [
        migrations.AddField(
            model_name='problem',
            name='status',
            field=models.CharField(
                choices=[('active', 'Active'), ('retired', 'Retired'), ('deleted', 'Deleted')],
                db_index=True,
                default='active',
                max_length=10,
            ),
        ),
        migrations.AddField(
            model_name='problem',
            name='deleted_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
