import logging
import json
import subprocess
import uuid
import os
import shutil
from django.http import JsonResponse
from django.shortcuts import render, get_object_or_404
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import viewsets, filters, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django_filters.rest_framework import DjangoFilterBackend

from .models import Problem, Competition, Submission
from .serializers import ProblemSerializer, CompetitionSerializer, SubmissionSerializer, UserSerializer
from .permissions import IsAdminOrReadOnly
from .utils import now_utc

logger = logging.getLogger(__name__)
current_time = now_utc()
print(current_time)


# ── Auth Login ───────────────────────────────────────────────────
@ensure_csrf_cookie  # Sets the csrftoken cookie so the frontend can read it
@csrf_exempt         # Login itself is exempt — user has no token yet
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def auth_login(request):
    username = request.data.get('username', '').strip()
    password = request.data.get('password', '')
    user = authenticate(request, username=username, password=password)
    if not user:
        return Response({'detail': 'Invalid username or password.'}, status=status.HTTP_401_UNAUTHORIZED)
    refresh = RefreshToken.for_user(user)
    role = 'admin' if user.is_superuser else ('manager' if user.is_staff else 'contributor')
    return Response({'username': user.username, 'role': role, 'token': str(refresh.access_token)})


# ── Stats ────────────────────────────────────────────────────────
@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def stats(request):
    latest = Competition.objects.order_by('-year').first()
    return Response({
        'problems':     Problem.objects.count(),
        'competitions': Competition.objects.count(),
        'users':        User.objects.count() if request.user.is_staff else None,
        'latest_year':  latest.year if latest else None,
    })


# ── Problem ViewSet ──────────────────────────────────────────────
class ProblemViewSet(viewsets.ModelViewSet):
    queryset = Problem.objects.all().order_by('title')
    serializer_class = ProblemSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['difficulty']
    search_fields = ['title', 'description']
    ordering_fields = ['title', 'difficulty']

    def perform_create(self, serializer):
        instance = serializer.save(added_by=self.request.user)
        logger.info(f"Problem created: {instance.title}")

    def perform_update(self, serializer):
        instance = serializer.save()
        logger.info(f"Problem updated: {instance.title}")

    def perform_destroy(self, instance):
        logger.info(f"Problem deleted: {instance.title}")
        instance.delete()


# ── Competition ViewSet ──────────────────────────────────────────
class CompetitionViewSet(viewsets.ModelViewSet):
    queryset = Competition.objects.all()
    serializer_class = CompetitionSerializer
    permission_classes = [IsAdminOrReadOnly]


# ── Submission ViewSet ───────────────────────────────────────────
class SubmissionViewSet(viewsets.ModelViewSet):
    queryset = Submission.objects.all()
    serializer_class = SubmissionSerializer


# ── User ViewSet ─────────────────────────────────────────────────
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('username')
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAdminUser]


# ── Docker Judge ─────────────────────────────────────────────────
LANGUAGE_CONFIG = {
    "python": ("python:3.11-slim",   "solution.py",   "python3 solution.py"),
    "cpp":    ("gcc:12",             "solution.cpp",  "g++ solution.cpp -o solution && ./solution"),
    "java":   ("eclipse-temurin:17", "Solution.java", "javac Solution.java && java Solution"),
}

def run_submission(code: str, language: str, input_data: str, expected_output: str) -> dict:
    config = LANGUAGE_CONFIG.get(language)
    if not config:
        return {"passed": False, "error": f"Unsupported language: {language}"}
    image, filename, command = config
    job_id  = str(uuid.uuid4())
    job_dir = os.path.join("/tmp", f"judge_{job_id}")
    os.makedirs(job_dir, exist_ok=True)
    try:
        with open(os.path.join(job_dir, filename), "w") as f:
            f.write(code)
        result = subprocess.run(
            ["docker", "run", "--rm", "-i",
             "--memory=256m", "--cpus=0.5", "--network=none",
             "-v", f"{job_dir}:/app", "-w", "/app",
             image, "sh", "-c", command],
            input=input_data, capture_output=True, text=True, timeout=15,
        )
        stdout = result.stdout.strip()
        stderr = result.stderr.strip()
        if result.returncode != 0 and stderr:
            return {"passed": False, "output": stdout, "expected": expected_output.strip(), "error": stderr}
        return {"passed": stdout == expected_output.strip(), "output": stdout, "expected": expected_output.strip()}
    except subprocess.TimeoutExpired:
        return {"passed": False, "error": "Time Limit Exceeded"}
    except Exception as e:
        logger.exception("run_submission failed")
        return {"passed": False, "error": str(e)}
    finally:
        shutil.rmtree(job_dir, ignore_errors=True)


@require_http_methods(["POST"])
def run_code(request):
    try:
        body     = json.loads(request.body)
        code     = body.get("code", "").strip()
        language = body.get("language", "python")
        tests    = body.get("tests", [])
        if not code or not tests:
            return JsonResponse({"error": "Missing code or tests"}, status=400)
        results = []
        for i, tc in enumerate(tests):
            outcome = run_submission(code, language, tc.get("input", ""), tc.get("expected", ""))
            results.append({"case": i + 1, "input": tc.get("input", ""), **outcome})
        return JsonResponse({"all_passed": all(r.get("passed", False) for r in results), "results": results})
    except Exception as e:
        logger.exception("run_code view failed")
        return JsonResponse({"error": str(e)}, status=400)


def problem_page(request, problem_id):
    problem = get_object_or_404(Problem, pk=problem_id)
    test_cases = list(problem.test_cases.values("input", "expected"))
    return render(request, "judge/problem.html", {"problem": problem, "test_cases": test_cases})