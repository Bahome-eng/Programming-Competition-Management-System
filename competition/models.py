from django.db import models
from django.contrib.auth.models import User


# ---------- Problem ----------
class Problem(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField()
    difficulty = models.CharField(max_length=20)

    input_format = models.TextField()
    output_format = models.TextField()

    # ✅ NEW (required by professor)
    test_data = models.TextField(blank=True)

    # ✅ NEW (solution file)
    solution_file = models.FileField(upload_to='solutions/', blank=True, null=True)

    def __str__(self):
        return self.title


# ---------- Competition ----------
class Competition(models.Model):
    name = models.CharField(max_length=200)

    # ✅ NEW (organized by year)
    year = models.IntegerField(default=2026)

    problems = models.ManyToManyField(Problem, blank=True)

    def __str__(self):
        return f"{self.name} ({self.year})"


# ---------- Submission ----------
class Submission(models.Model):
    LANGUAGE_CHOICES = [
        ('python', 'Python'),
        ('java', 'Java'),
        ('cpp', 'C++'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    problem = models.ForeignKey(Problem, on_delete=models.CASCADE)

    file = models.FileField(upload_to='submissions/')
    language = models.CharField(max_length=10, choices=LANGUAGE_CHOICES)

    submitted_at = models.DateTimeField(auto_now_add=True)
    score = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.user} - {self.problem}"

# TEST CASES

class TestCase(models.Model):
    problem = models.ForeignKey(Problem, on_delete=models.CASCADE, related_name='test_cases')
    input = models.TextField()
    expected = models.TextField()
    is_sample = models.BooleanField(default=False, help_text="Show this test case to students on the problem page")

    def __str__(self):
        return f"TestCase for {self.problem.title} ({'sample' if self.is_sample else 'hidden'})"