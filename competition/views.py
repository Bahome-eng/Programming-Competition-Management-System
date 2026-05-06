import logging

from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db.models import Count, Max

from rest_framework import viewsets, filters, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django_filters.rest_framework import DjangoFilterBackend

from .models import Problem, Competition
from .serializers import ProblemSerializer, CompetitionSerializer, UserSerializer
from .permissions import IsAdminOrReadOnly
from .utils import now_utc

logger = logging.getLogger(__name__)


# Auth Login
@ensure_csrf_cookie
@csrf_exempt
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def auth_login(request):
    username = request.data.get('username', '').strip()
    password = request.data.get('password', '')
    user = authenticate(request, username=username, password=password)
    if not user:
        return Response({'detail': 'Invalid username or password.'},
                        status=status.HTTP_401_UNAUTHORIZED)
    refresh = RefreshToken.for_user(user)
    role = 'admin' if user.is_superuser else ('manager' if user.is_staff else 'contributor')
    return Response({
        'username': user.username,
        'role':     role,
        'token':    str(refresh.access_token),
    })


# Stats
@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def stats(request):
    comp_agg = Competition.objects.aggregate(count=Count('id'), latest_year=Max('year'))
    return Response({
        'problems':     Problem.objects.count(),
        'competitions': comp_agg['count'],
        'users':        User.objects.count() if request.user.is_staff else None,
        'latest_year':  comp_agg['latest_year'],
    })


# Problem ViewSet
class ProblemViewSet(viewsets.ModelViewSet):
    queryset = (
        Problem.objects
        .all()
        .order_by('title')
        .select_related('added_by')
        .prefetch_related('test_cases')
    )
    serializer_class = ProblemSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['difficulty', 'category']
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


# Competition ViewSet
class CompetitionViewSet(viewsets.ModelViewSet):
    queryset = (
        Competition.objects
        .all()
        .prefetch_related(
            'practice_problems__test_cases',
            'practice_problems__added_by',
            'novice_problems__test_cases',
            'novice_problems__added_by',
            'advanced_problems__test_cases',
            'advanced_problems__added_by',
        )
    )
    serializer_class = CompetitionSerializer
    permission_classes = [IsAdminOrReadOnly]


# User ViewSet
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('username')
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAdminUser]


# Me (own profile)
@api_view(['GET', 'PATCH'])
@permission_classes([permissions.IsAuthenticated])
def me(request):
    user = request.user
    role = 'admin' if user.is_superuser else ('manager' if user.is_staff else 'contributor')
    if request.method == 'GET':
        return Response({'username': user.username, 'role': role})
    new_username = (request.data.get('username') or '').strip()
    new_password = (request.data.get('password') or '').strip()
    if new_username and new_username != user.username:
        if User.objects.filter(username=new_username).exclude(pk=user.pk).exists():
            return Response({'detail': 'Username already taken.'}, status=status.HTTP_400_BAD_REQUEST)
        user.username = new_username
    if new_password:
        user.set_password(new_password)
    user.save()
    refresh = RefreshToken.for_user(user)
    role = 'admin' if user.is_superuser else ('manager' if user.is_staff else 'contributor')
    return Response({'username': user.username, 'role': role, 'token': str(refresh.access_token)})