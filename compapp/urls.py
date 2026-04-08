from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.static import serve
from django.shortcuts import render

BASE_DIR = settings.BASE_DIR

def login_view(request):        return render(request, 'login.html')
def index_view(request):        return render(request, 'index.html')
def problems_view(request):     return render(request, 'problems.html')
def competitions_view(request): return render(request, 'competitions.html')
def users_view(request):        return render(request, 'users.html')

urlpatterns = [
    # HTML pages (Django-style URLs)
    path('',                login_view,        name='login'),
    path('login/',          login_view,        name='login-page'),
    path('index/',          index_view,        name='dashboard'),
    path('problems/',       problems_view,     name='problems'),
    path('competitions/',   competitions_view, name='competitions'),
    path('users/',          users_view,        name='users'),

    # HTML pages (.html-style URLs for old JS compatibility)
    path('login.html',        login_view,        name='login-html'),
    path('index.html',        index_view,        name='index-html'),
    path('problems.html',     problems_view,     name='problems-html'),
    path('competitions.html', competitions_view, name='competitions-html'),
    path('users.html',        users_view,        name='users-html'),

    # Django admin
    path('admin/', admin.site.urls),

    # API
    path('api/', include(('competition.urls', 'competition'), namespace='competition')),

    # DRF browsable API
    path('api-auth/', include('rest_framework.urls')),

    # Serve CSS and JS directly
    re_path(r'^css/(?P<path>.*)$', serve, {'document_root': BASE_DIR / 'competition' / 'pcms-frontend' / 'css'}),
    re_path(r'^js/(?P<path>.*)$',  serve, {'document_root': BASE_DIR / 'competition' / 'pcms-frontend' / 'js'}),

] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)