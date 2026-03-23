from rest_framework import permissions
from rest_framework.permissions import BasePermission, SAFE_METHODS

class IsAdminOrReadOnly(permissions.BasePermission):
    """
    Custom permission to only allow admin users (staff) to edit or delete.
    Everyone else can use 'Safe Methods' (GET, HEAD, OPTIONS).
    """
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return request.user and request.user.is_staff