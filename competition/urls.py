from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProblemViewSet, CompetitionViewSet, SubmissionViewSet, UserViewSet, auth_login, stats

app_name = 'competition'

router = DefaultRouter()
router.register(r'problems',     ProblemViewSet,     basename='problem')
router.register(r'competitions', CompetitionViewSet, basename='competition')
router.register(r'submissions',  SubmissionViewSet,  basename='submission')
router.register(r'users',        UserViewSet,        basename='user')

urlpatterns = [
    path('auth/login', auth_login, name='auth-login'),  # ✅ NEW
    path('stats',      stats,      name='stats'),        # ✅ NEW
    path('',           include(router.urls)),
]