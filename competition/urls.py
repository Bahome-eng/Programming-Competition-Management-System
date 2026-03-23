from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProblemViewSet
from django.utils import timezone

app_name = 'competition'  # Enables namespacing: reverse('competition:problem-list')

# Create a router and register our viewsets with it.
router = DefaultRouter()
router.register(r'problems', ProblemViewSet, basename='problem')

# The API URLs are now determined automatically by the router.
urlpatterns = [
    path('', include(router.urls)),
]

def now_utc():
    return timezone.now()