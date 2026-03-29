from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProblemViewSet, CompetitionViewSet, SubmissionViewSet

app_name = 'competition'

# Create router
router = DefaultRouter()
router.register(r'problems', ProblemViewSet, basename='problem')
router.register(r'competitions', CompetitionViewSet, basename='competition')
router.register(r'submissions', SubmissionViewSet, basename='submission')

# API URLs
urlpatterns = [
    path('', include(router.urls)),
]
