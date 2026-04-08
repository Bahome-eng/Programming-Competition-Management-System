# API 04.08
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework import status
from django.contrib.auth.models import User
from .models import Problem


class ProblemAPITest(APITestCase):

    def setUp(self):
        # Create users
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.regular_user = User.objects.create_user(
            username='regular', password='regularpass'
        )

        # Create a sample problem
        self.problem = Problem.objects.create(
            title='Sample Problem',
            description='A sample problem for testing purposes',
            difficulty='Practice',
            input_format='An integer n',
            output_format='A single integer'
        )

        # URLs
        self.list_url = reverse('competition:problem-list')
        self.detail_url = reverse(
            'competition:problem-detail', args=[self.problem.id]
        )

        # Reusable valid data for POST/PUT
        self.valid_data = {
            'title': 'Test Problem',
            'description': 'A valid description for testing purposes',
            'difficulty': 'Practice',
            'input_format': 'An integer n',
            'output_format': 'A single integer',
        }

    # ---- GET (list) ----

    def test_list_problems(self):
        """GET /api/problems/ should return 200 with a list of problems."""
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data['results']), 1)

    # ---- GET (retrieve) ----

    def test_retrieve_problem(self):
        """GET /api/problems/{id}/ should return 200 with the correct problem."""
        response = self.client.get(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['title'], 'Sample Problem')

    # ---- GET (filter) ----

    def test_filter_by_difficulty(self):
        """GET /api/problems/?difficulty=Practice should return only matching problems."""
        # Add a second problem with a different difficulty
        Problem.objects.create(
            title='Expert Problem',
            description='An expert level problem for testing',
            difficulty='Expert',
            input_format='A string',
            output_format='A string',
        )
        response = self.client.get(self.list_url, {'difficulty': 'Practice'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for item in response.data['results']:
            self.assertEqual(item['difficulty'], 'Practice')

    # ---- POST ----

    def test_create_problem_as_admin(self):
        """POST /api/problems/ as admin should return 201."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'Test Problem')

    def test_create_problem_unauthenticated(self):
        """POST /api/problems/ without auth should return 403."""
        self.client.force_authenticate(user=None)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_create_problem_as_regular_user(self):
        """POST /api/problems/ as a non-admin user should return 403."""
        self.client.force_authenticate(user=self.regular_user)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # ---- PUT ----

    def test_update_problem_as_admin(self):
        """PUT /api/problems/{id}/ as admin should return 200 with updated data."""
        self.client.force_authenticate(user=self.admin_user)
        updated_data = self.valid_data.copy()
        updated_data['title'] = 'Updated Title'
        response = self.client.put(self.detail_url, updated_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['title'], 'Updated Title')

    # ---- DELETE ----

    def test_delete_problem_as_admin(self):
        """DELETE /api/problems/{id}/ as admin should return 204 and remove the problem."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Problem.objects.filter(id=self.problem.id).exists())

    def test_delete_problem_unauthenticated(self):
        """DELETE /api/problems/{id}/ without auth should return 403."""
        self.client.force_authenticate(user=None)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
