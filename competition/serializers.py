#API 03.22
from rest_framework import serializers
from .models import Problem


# Define the difficulty ranking 
DIFFICULTY_CHOICES = [ 'Easy', 'Medium', 'Novice']

class ProblemSerializer(serializers.ModelSerializer):

    id = serializers.ReadOnlyField()  # Ensure ID is read-only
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

        def validate_difficulty(self, value): # make sure that difficulty is valid
            """Make sure that difficulty is a valid choice"""
            if value not in DIFFICULTY_CHOICES:
                raise serializers.ValidationError(f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}")
            return value

        def validate_description(self, value): # make sure that description is not empty
            """Make sure that description is not empty"""
            if len(value.strip()) < 10: 
                raise serializers.ValidationError("Description cannot be empty, must contain 10 characters.")
            return value

        def validate_title(self, value): # make sure that title is not empty
            """Make sure that title is not blank or too short"""
            if len(value.strip()) < 3: 
                raise serializers.ValidationError("Title cannot be empty, must contain 3 characters.")
            return value

