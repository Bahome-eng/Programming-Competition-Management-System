from django.db import models
from django.contrib.auth.models import User


class Problem(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField()
    difficulty = models.CharField(max_length=20)
    input_format = models.TextField()
    output_format = models.TextField()

    def __str__(self):
        return self.title


class Competition(models.Model):
    name = models.CharField(max_length=200)
    problems = models.ManyToManyField(Problem, blank=True)

    def __str__(self):
        return self.name

class Submission(models.Model):
    LANGUAGE_CHOICES = [
        ('python', 'Python'),
        ('java', 'Java'),
        ('cpp', 'C++'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    problem = models.ForeignKey(Problem, on_delete=models.CASCADE)

    # 🔥 file upload
    file = models.FileField(upload_to='submissions/')

    # 🔥 dropdown
    language = models.CharField(max_length=10, choices=LANGUAGE_CHOICES)

    submitted_at = models.DateTimeField(auto_now_add=True)
    score = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.user} - {self.problem}"
