import logging

from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db.models import Count, Max

from rest_framework import viewsets, filters, permissions, status
from rest_framework.decorators import api_view, permission_classes, action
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
    active = Problem.objects.filter(status='active')
    comp_agg = Competition.objects.aggregate(count=Count('id'), latest_year=Max('year'))
    return Response({
        'problems':          active.count(),
        'practice_problems': active.filter(difficulty='practice').count(),
        'novice_problems':   active.filter(difficulty='novice').count(),
        'expert_problems':   active.filter(difficulty='expert').count(),
        'competitions':      comp_agg['count'],
        'users':             User.objects.count() if request.user.is_staff else None,
        'latest_year':       comp_agg['latest_year'],
    })


# Problem ViewSet
class ProblemViewSet(viewsets.ModelViewSet):
    serializer_class = ProblemSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['difficulty', 'category']
    search_fields = ['title', 'description']
    ordering_fields = ['title', 'difficulty']

    def get_queryset(self):
        qs = (
            Problem.objects
            .all()
            .order_by('title')
            .select_related('added_by')
            .prefetch_related('test_cases')
        )
        if self.action == 'list':
            prob_status = self.request.query_params.get('status', 'active')
            qs = qs.filter(status=prob_status)
        return qs

    def perform_create(self, serializer):
        instance = serializer.save(added_by=self.request.user)
        logger.info(f"Problem created: {instance.title}")

    def perform_update(self, serializer):
        instance = serializer.save()
        logger.info(f"Problem updated: {instance.title}")

    def perform_destroy(self, instance):
        from django.utils import timezone as tz
        if instance.status == 'deleted':
            logger.info(f"Problem hard-deleted: {instance.title}")
            instance.delete()
        else:
            instance.status = 'deleted'
            instance.deleted_at = tz.now()
            instance.save()
            logger.info(f"Problem soft-deleted (trashed): {instance.title}")

    @action(detail=True, methods=['post'])
    def retire(self, request, pk=None):
        instance = self.get_object()
        if not request.user.is_staff:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        instance.status = 'retired'
        instance.deleted_at = None
        instance.save()
        logger.info(f"Problem retired: {instance.title}")
        return Response({'status': 'retired'})

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        instance = self.get_object()
        if not request.user.is_staff:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        instance.status = 'active'
        instance.deleted_at = None
        instance.save()
        logger.info(f"Problem restored: {instance.title}")
        return Response({'status': 'active'})

    @action(detail=False, methods=['post'])
    def bulk_action(self, request):
        if not request.user.is_staff:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        ids = request.data.get('ids', [])
        action_name = request.data.get('action', '')
        if not ids or not isinstance(ids, list):
            return Response({'detail': 'ids list is required.'}, status=status.HTTP_400_BAD_REQUEST)
        qs = Problem.objects.filter(pk__in=ids)
        if action_name == 'retire':
            count = qs.update(status='retired', deleted_at=None)
        elif action_name == 'trash':
            from django.utils import timezone as tz
            count = qs.update(status='deleted', deleted_at=tz.now())
        elif action_name == 'restore':
            count = qs.update(status='active', deleted_at=None)
        elif action_name == 'permanent_delete':
            count, _ = qs.filter(status='deleted').delete()
        else:
            return Response({'detail': f'Unknown action: {action_name}'}, status=status.HTTP_400_BAD_REQUEST)
        logger.info(f"Bulk '{action_name}' on {count} problems by {request.user.username}")
        return Response({'action': action_name, 'count': count})

    @action(detail=False, methods=['post'])
    def rename_category(self, request):
        old_name = (request.data.get('old_name') or '').strip()
        new_name = (request.data.get('new_name') or '').strip()
        if not old_name or not new_name:
            return Response({'detail': 'old_name and new_name are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.is_staff:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        count = Problem.objects.filter(category=old_name).update(category=new_name)
        logger.info(f"Category renamed: '{old_name}' -> '{new_name}' ({count} problems)")
        return Response({'updated': count, 'old_name': old_name, 'new_name': new_name})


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