import os
from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Problem, Competition

DIFFICULTY_CHOICES = ['practice', 'novice', 'expert']


# ---------- Problem Serializer ----------
class ProblemSerializer(serializers.ModelSerializer):
    id       = serializers.ReadOnlyField()
    added_by = serializers.SerializerMethodField()

    # Expose input_format / output_format as 'input' / 'output' to match frontend
    input  = serializers.CharField(source='input_format', allow_blank=True, default='')
    output = serializers.CharField(source='output_format', allow_blank=True, default='')

    # Division derived from category. Practice now remains Practice (own division).
    division = serializers.SerializerMethodField()

    # Solution file helpers for the frontend
    solution_file_url  = serializers.SerializerMethodField()
    solution_file_name = serializers.SerializerMethodField()

    class Meta:
        model  = Problem
        fields = [
            'id', 'title', 'description', 'difficulty', 'category',
            'input', 'output', 'test_data',
            'solution_language', 'solution_file',
            'solution_file_url', 'solution_file_name',
            'added_by', 'division',
        ]

    def get_added_by(self, obj):
        return obj.added_by.username if obj.added_by else None

    def get_division(self, obj):
        # Each category is now its own division.
        if obj.category in ('Novice', 'Advanced', 'Practice'):
            return obj.category
        return obj.category or None

    def get_solution_file_url(self, obj):
        if not obj.solution_file:
            return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(obj.solution_file.url)
        return obj.solution_file.url

    def get_solution_file_name(self, obj):
        if not obj.solution_file:
            return None
        return os.path.basename(obj.solution_file.name)

    def validate_difficulty(self, value):
        if value and value not in DIFFICULTY_CHOICES:
            raise serializers.ValidationError(
                f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}"
            )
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

    # Write-only: frontend sends separate lists for each division
    novice_problem_ids   = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False, default=list
    )
    advanced_problem_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False, default=list
    )
    practice_problem_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False, default=list
    )

    # Counts for dashboard / competition cards
    novice_count   = serializers.SerializerMethodField()
    advanced_count = serializers.SerializerMethodField()
    practice_count = serializers.SerializerMethodField()

    class Meta:
        model  = Competition
        fields = [
            'id', 'name', 'year', 'status',
            'problems',
            'novice_problem_ids', 'advanced_problem_ids', 'practice_problem_ids',
            'novice_count', 'advanced_count', 'practice_count',
        ]

    def get_novice_count(self, obj):
        return obj.problems.filter(category='Novice').count()

    def get_advanced_count(self, obj):
        return obj.problems.filter(category='Advanced').count()

    def get_practice_count(self, obj):
        return obj.problems.filter(category='Practice').count()

    def _set_problems(self, instance, novice_ids, advanced_ids, practice_ids):
        all_ids = list(set(novice_ids + advanced_ids + practice_ids))
        instance.problems.set(Problem.objects.filter(pk__in=all_ids))

    def create(self, validated_data):
        novice_ids   = validated_data.pop('novice_problem_ids', [])
        advanced_ids = validated_data.pop('advanced_problem_ids', [])
        practice_ids = validated_data.pop('practice_problem_ids', [])
        # Auto-generate name if not provided
        if not validated_data.get('name'):
            validated_data['name'] = f"{validated_data.get('year', '')} Competition"
        comp = Competition.objects.create(**validated_data)
        self._set_problems(comp, novice_ids, advanced_ids, practice_ids)
        return comp

    def update(self, instance, validated_data):
        novice_ids   = validated_data.pop('novice_problem_ids', None)
        advanced_ids = validated_data.pop('advanced_problem_ids', None)
        practice_ids = validated_data.pop('practice_problem_ids', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if not instance.name:
            instance.name = f"{instance.year} Competition"
        instance.save()
        if novice_ids is not None or advanced_ids is not None or practice_ids is not None:
            self._set_problems(
                instance,
                novice_ids or [],
                advanced_ids or [],
                practice_ids or [],
            )
        return instance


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
