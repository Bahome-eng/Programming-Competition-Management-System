from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Problem, Competition, Submission

DIFFICULTY_CHOICES = ['Easy', 'Medium', 'Novice', 'Practice', 'Advanced']


# ---------- Problem Serializer ----------
class ProblemSerializer(serializers.ModelSerializer):
    id       = serializers.ReadOnlyField()
    added_by = serializers.SerializerMethodField()

    class Meta:
        model  = Problem
        fields = [
            'id', 'title', 'description', 'difficulty', 'category',
            'input_format', 'output_format', 'test_data', 'solution_file', 'added_by',
        ]

    def get_added_by(self, obj):
        return obj.added_by.username if obj.added_by else None

    def validate_difficulty(self, value):
        if value not in DIFFICULTY_CHOICES:
            raise serializers.ValidationError(f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}")
        return value

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Description must be at least 10 characters.")
        return value

    def validate_title(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Title must be at least 3 characters.")
        return value


# ---------- Competition Serializer ----------
class CompetitionSerializer(serializers.ModelSerializer):
    problems = ProblemSerializer(many=True, read_only=True)

    class Meta:
        model  = Competition
        fields = ['id', 'name', 'year', 'status', 'problems']


# ---------- Submission Serializer ----------
class SubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Submission
        fields = '__all__'


# ---------- User Serializer ----------
class UserSerializer(serializers.ModelSerializer):
    role     = serializers.SerializerMethodField()
    school   = serializers.SerializerMethodField()
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model  = User
        fields = ['id', 'username', 'role', 'school', 'date_joined', 'password']
        read_only_fields = ['date_joined']

    def get_role(self, obj):
        if obj.is_superuser: return 'admin'
        if obj.is_staff:     return 'manager'
        return 'contributor'

    def get_school(self, obj):
        return ''

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        role     = self.initial_data.get('role', 'contributor')
        user = User(**validated_data)
        if password: user.set_password(password)
        user.is_staff     = role in ('manager', 'admin')
        user.is_superuser = role == 'admin'
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        role     = self.initial_data.get('role')
        if role:
            instance.is_staff     = role in ('manager', 'admin')
            instance.is_superuser = role == 'admin'
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password: instance.set_password(password)
        instance.save()
        return instance