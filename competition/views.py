#
import logging
import json
import subprocess
import uuid
import os
import shutil
from django.http import JsonResponse
from django.shortcuts import render, get_object_or_404
from django.views.decorators.http import require_http_methods
from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
 
from .models import Problem, Competition, Submission
from .serializers import ProblemSerializer, CompetitionSerializer, SubmissionSerializer
from .permissions import IsAdminOrReadOnly
from .utils import now_utc
#

# Logging
logger = logging.getLogger(__name__)


# Get current time
current_time = now_utc()
print(current_time)

# Custom permission to allow read-only access for unauthenticated users

class ProblemViewSet(viewsets.ModelViewSet):
    """
    A viewset that provides default 'create', 'retrieve', 'update',
    'partial_update', 'destroy', and 'list' actions for Problems.
    """
    queryset = Problem.objects.all().order_by('title')
    serializer_class = ProblemSerializer
    permission_classes = [IsAdminOrReadOnly]
      # Setup of different queires
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['difficulty']
    search_fields = ['title', 'description']
    ordering_fields = ['title', 'difficulty']


    def perform_create(self, serializer):
        instance = serializer.save()
        logger.info(f"Problem created: {instance.title}")

    def perform_update(self, serializer):
        instance = serializer.save()
        logger.info(f"Problem updated: {instance.title}")

    def perform_destroy(self, instance):
        logger.info(f"Problem deleted: {instance.title}")
        instance.delete()
from .models import Competition, Submission
from .serializers import CompetitionSerializer, SubmissionSerializer


# ---------- Competition ViewSet ----------
class CompetitionViewSet(viewsets.ModelViewSet):
    queryset = Competition.objects.all()
    serializer_class = CompetitionSerializer
    permission_classes = [IsAdminOrReadOnly]


# ---------- Submission ViewSet ----------
class SubmissionViewSet(viewsets.ModelViewSet):
    queryset = Submission.objects.all()
    serializer_class = SubmissionSerializer

# ---------- Docker Judge Logic ----------
 
LANGUAGE_CONFIG = {
    "python": ("python:3.11-slim", "solution.py",   "python3 solution.py"),
    "cpp":    ("gcc:12",           "solution.cpp",  "g++ solution.cpp -o solution && ./solution"),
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
            [
                "docker", "run", "--rm", "-i",
                "--memory=256m",
                "--cpus=0.5",
                "--network=none",
                "-v", f"{job_dir}:/app",
                "-w", "/app",
                image,
                "sh", "-c", command,
            ],
            input=input_data,
            capture_output=True,
            text=True,
            timeout=15,
        )
 
        stdout = result.stdout.strip()
        stderr = result.stderr.strip()
 
        if result.returncode != 0 and stderr:
            return {"passed": False, "output": stdout, "expected": expected_output.strip(), "error": stderr}
 
        passed = stdout == expected_output.strip()
        return {"passed": passed, "output": stdout, "expected": expected_output.strip()}
 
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
 
        all_passed = all(r.get("passed", False) for r in results)
        return JsonResponse({"all_passed": all_passed, "results": results})
 
    except Exception as e:
        logger.exception("run_code view failed")
        return JsonResponse({"error": str(e)}, status=400)
 
 
def problem_page(request, problem_id):
    problem = get_object_or_404(Problem, pk=problem_id)
    test_cases = list(problem.test_cases.values("input", "expected"))
    context = {
        "problem": problem,
        "test_cases": test_cases,
    }
    return render(request, "judge/problem.html", context)
