from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import ProblemViewSet, CompetitionViewSet, UserViewSet, auth_login, stats, me

app_name = 'competition'

router = DefaultRouter()
router.register(r'problems',     ProblemViewSet,     basename='problem')
router.register(r'competitions', CompetitionViewSet, basename='competition')
router.register(r'users',        UserViewSet,        basename='user')

urlpatterns = [
    path('auth/login', auth_login, name='auth-login'),
    path('stats',      stats,      name='stats'),
    path('me',         me,         name='me'),
    path('',           include(router.urls)),
]
