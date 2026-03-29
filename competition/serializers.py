from rest_framework import serializers
from .models import Problem, Competition, Submission


# Define valid difficulty levels
DIFFICULTY_CHOICES = ['Easy', 'Medium', 'Novice']


# ---------- Problem Serializer ----------
class ProblemSerializer(serializers.ModelSerializer):
    id = serializers.ReadOnlyField()

    class Meta:
        model = Problem
        fields = [
            'id',
            'title',
            'description',
            'difficulty',
            'input_format',
            'output_format'
        ]

    def validate_difficulty(self, value):
        if value not in DIFFICULTY_CHOICES:
            raise serializers.ValidationError(
                f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}"
            )
        return value

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError(
                "Description must be at least 10 characters."
            )
        return value

    def validate_title(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError(
                "Title must be at least 3 characters."
            )
        return value


# ---------- Competition Serializer ----------
class CompetitionSerializer(serializers.ModelSerializer):
    problems = ProblemSerializer(many=True, read_only=True)

    class Meta:
        model = Competition
        fields = '__all__'


# ---------- Submission Serializer ----------
class SubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Submission
        fields = '__all__'
