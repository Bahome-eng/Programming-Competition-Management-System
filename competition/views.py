from .utils import now_utc
 #API 03.22 the 7 below and the rest
import logging
from rest_framework import viewsets, filters
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAdminUser, SAFE_METHODS, BasePermission
from django_filters.rest_framework import DjangoFilterBackend
from .models import Problem
from .serializers import ProblemSerializer
from .permissions import IsAdminOrReadOnly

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
