import os
import math
import json
from rest_framework import serializers
from django.contrib.auth.models import User
from django.utils import timezone
from .models import Problem, Competition, TestCase

DIFFICULTY_CHOICES = ['practice', 'novice', 'expert']


# TestCase Serializer
class TestCaseSerializer(serializers.ModelSerializer):
    class Meta:
        model  = TestCase
        fields = ['id', 'input', 'expected', 'is_sample', 'order']


# Problem Serializer
class ProblemSerializer(serializers.ModelSerializer):
    id         = serializers.ReadOnlyField()
    added_by   = serializers.SerializerMethodField()
    test_cases = TestCaseSerializer(many=True, read_only=True)

    # Expose input_format / output_format as 'input' / 'output' to match frontend
    input  = serializers.CharField(source='input_format', allow_blank=True, default='')
    output = serializers.CharField(source='output_format', allow_blank=True, default='')

    # Division derived from category. Practice now remains Practice (own division).
    division = serializers.SerializerMethodField()

    # Solution file helpers for the frontend
    solution_file_url  = serializers.SerializerMethodField()
    solution_file_name = serializers.SerializerMethodField()

    # Lifecycle fields
    status          = serializers.CharField(read_only=True)
    deleted_at      = serializers.DateTimeField(read_only=True)
    days_until_purge = serializers.SerializerMethodField()

    class Meta:
        model  = Problem
        fields = [
            'id', 'title', 'description', 'difficulty', 'category',
            'input', 'output', 'test_data',
            'solution_language', 'solution_file',
            'solution_file_url', 'solution_file_name',
            'added_by', 'division', 'test_cases',
            'status', 'deleted_at', 'days_until_purge',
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

    def get_days_until_purge(self, obj):
        if obj.status != 'deleted' or not obj.deleted_at:
            return None
        elapsed = (timezone.now() - obj.deleted_at).total_seconds()
        remaining = 30 * 24 * 3600 - elapsed
        return max(0, math.ceil(remaining / 86400))

    def validate_difficulty(self, value):
        if value and value not in DIFFICULTY_CHOICES:
            raise serializers.ValidationError(
                f"Difficulty must be one of: {', '.join(DIFFICULTY_CHOICES)}"
            )
        return value

    def to_internal_value(self, data):
        # test_cases arrives as a JSON string from multipart/form-data
        mutable = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'test_cases' in mutable:
            raw = mutable['test_cases']
            if isinstance(raw, str):
                try:
                    mutable['test_cases'] = json.loads(raw)
                except json.JSONDecodeError:
                    mutable['test_cases'] = []
        return super().to_internal_value(mutable)

    def _save_test_cases(self, instance, test_cases_data):
        if test_cases_data is None:
            return
        instance.test_cases.all().delete()
        TestCase.objects.bulk_create([
            TestCase(
                problem=instance,
                input=tc.get('input', ''),
                expected=tc.get('expected', ''),
                is_sample=tc.get('is_sample', True),
                order=tc.get('order', 0),
            )
            for tc in test_cases_data
        ])

    def create(self, validated_data):
        test_cases_data = validated_data.pop('test_cases', None)
        instance = super().create(validated_data)
        self._save_test_cases(instance, test_cases_data)
        return instance

    def update(self, instance, validated_data):
        test_cases_data = validated_data.pop('test_cases', None)
        instance = super().update(instance, validated_data)
        self._save_test_cases(instance, test_cases_data)
        return instance

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Description must be at least 10 characters.")
        return value

    def validate_title(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Title must be at least 3 characters.")
        return value


# Competition Serializer
class CompetitionSerializer(serializers.ModelSerializer):
    practice_problems = ProblemSerializer(many=True, read_only=True)
    novice_problems   = ProblemSerializer(many=True, read_only=True)
    advanced_problems = ProblemSerializer(many=True, read_only=True)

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
            'practice_problems', 'novice_problems', 'advanced_problems',
            'novice_problem_ids', 'advanced_problem_ids', 'practice_problem_ids',
            'novice_count', 'advanced_count', 'practice_count',
        ]

    def get_novice_count(self, obj):
        return len(obj.novice_problems.all())

    def get_advanced_count(self, obj):
        return len(obj.advanced_problems.all())

    def get_practice_count(self, obj):
        return len(obj.practice_problems.all())

    def _set_problems(self, instance, novice_ids, advanced_ids, practice_ids):
        instance.practice_problems.set(Problem.objects.filter(pk__in=practice_ids))
        instance.novice_problems.set(Problem.objects.filter(pk__in=novice_ids))
        instance.advanced_problems.set(Problem.objects.filter(pk__in=advanced_ids))

    def create(self, validated_data):
        novice_ids   = validated_data.pop('novice_problem_ids', [])
        advanced_ids = validated_data.pop('advanced_problem_ids', [])
        practice_ids = validated_data.pop('practice_problem_ids', [])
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


# User Serializer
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
