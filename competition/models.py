from django.db import models
from django.contrib.auth.models import User


# Problem
class Problem(models.Model):
    DIFFICULTY_CHOICES = [
        ("practice", "Practice"),
        ("novice",   "Novice"),
        ("expert",   "Expert"),
    ]

    title             = models.CharField(max_length=200, db_index=True)
    description       = models.TextField()
    difficulty        = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, blank=True, db_index=True)
    category          = models.CharField(max_length=20, blank=True, db_index=True)
    input_format      = models.TextField()
    output_format     = models.TextField()
    test_data         = models.TextField(blank=True)
    solution_language = models.CharField(max_length=20, blank=True)
    solution_file     = models.FileField(upload_to="solutions/", blank=True, null=True)
    added_by          = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="problems"
    )

    PROB_STATUS_CHOICES = [
        ('active',  'Active'),
        ('retired', 'Retired'),
        ('deleted', 'Deleted'),
    ]
    status     = models.CharField(max_length=10, choices=PROB_STATUS_CHOICES, default='active', db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return self.title


# Competition
class Competition(models.Model):
    STATUS_CHOICES = [("Draft", "Draft"), ("Published", "Published")]

    name     = models.CharField(max_length=200, blank=True)
    year     = models.IntegerField(default=2026, db_index=True)
    status   = models.CharField(max_length=20, choices=STATUS_CHOICES, default="Draft")
    practice_problems = models.ManyToManyField(Problem, blank=True, related_name='competition_practice_set')
    novice_problems   = models.ManyToManyField(Problem, blank=True, related_name='competition_novice_set')
    advanced_problems = models.ManyToManyField(Problem, blank=True, related_name='competition_advanced_set')

    def __str__(self):
        return f"{self.name} ({self.year})"


# TestCase
class TestCase(models.Model):
    """
    Sample input/expected-output pair displayed to students alongside the
    problem statement. These are purely for display — no auto-grading.
    """
    problem   = models.ForeignKey(Problem, on_delete=models.CASCADE, related_name="test_cases")
    input     = models.TextField(blank=True)
    expected  = models.TextField(blank=True)
    is_sample = models.BooleanField(default=True)
    order     = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"TestCase #{self.order} for {self.problem.title}"
