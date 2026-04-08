#API 03.22
from rest_framework import serializers
from .models import Problem


# Define the difficulty ranking 
DIFFICULTY_CHOICES = ['Practice', 'Novice', 'Expert']

class ProblemSerializer(serializers.ModelSerializer):

    id = serializers.ReadOnlyField()  # Ensure ID is read-only

    class Meta:
        model = Problem
        fields = ['id', 'title', 'description', 'difficulty', 'input_format', 'output_format']

    def validate_difficulty(self, value):
        if value not in DIFFICULTY_CHOICES:
            raise serializers.ValidationError(f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}")
        return value

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Description must contain at least 10 characters.")
        return value

    def validate_title(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Title must contain at least 3 characters.")
        return value
