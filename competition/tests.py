# API 04.08
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework import status
from django.contrib.auth.models import User
from .models import Problem, Competition, Submission


# ========== Problem API Tests ==========
class ProblemAPITest(APITestCase):

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.regular_user = User.objects.create_user(
            username='regular', password='regularpass'
        )

        self.problem = Problem.objects.create(
            title='Sample Problem',
            description='A sample problem for testing purposes',
            difficulty='Practice',
            input_format='An integer n',
            output_format='A single integer'
        )

        self.list_url = reverse('competition:problem-list')
        self.detail_url = reverse(
            'competition:problem-detail', args=[self.problem.id]
        )

        # Use serializer field names: 'input' / 'output' (not input_format / output_format)
        self.valid_data = {
            'title': 'Test Problem',
            'description': 'A valid description for testing purposes',
            'difficulty': 'Practice',
            'input': 'An integer n',
            'output': 'A single integer',
        }

    # ---- GET (list) ----

    def test_list_problems(self):
        """GET /api/problems/ should return 200 with a list of problems."""
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 1)

    # ---- GET (retrieve) ----

    def test_retrieve_problem(self):
        """GET /api/problems/{id}/ should return 200 with the correct problem."""
        response = self.client.get(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['title'], 'Sample Problem')

    # ---- GET (filter) ----

    def test_filter_by_difficulty(self):
        """GET /api/problems/?difficulty=Practice should return only matching problems."""
        Problem.objects.create(
            title='Expert Problem',
            description='An expert level problem for testing',
            difficulty='Expert',
            input_format='A string',
            output_format='A string',
        )
        response = self.client.get(self.list_url, {'difficulty': 'Practice'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for item in response.data:
            self.assertEqual(item['difficulty'], 'Practice')

    # ---- POST ----

    def test_create_problem_as_admin(self):
        """POST /api/problems/ as admin should return 201."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], 'Test Problem')

    def test_create_problem_unauthenticated(self):
        """POST /api/problems/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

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
        """DELETE /api/problems/{id}/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# ========== Competition API Tests ==========
class CompetitionAPITest(APITestCase):

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.regular_user = User.objects.create_user(
            username='regular', password='regularpass'
        )

        self.competition = Competition.objects.create(
            name='2026 Competition', year=2026, status='Draft'
        )

        self.list_url = reverse('competition:competition-list')
        self.detail_url = reverse(
            'competition:competition-detail', args=[self.competition.id]
        )

        self.valid_data = {
            'name': 'New Competition',
            'year': 2027,
            'status': 'Draft',
        }

    # ---- GET ----

    def test_list_competitions(self):
        """GET /api/competitions/ should return 200."""
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_retrieve_competition(self):
        """GET /api/competitions/{id}/ should return 200."""
        response = self.client.get(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], '2026 Competition')

    # ---- POST ----

    def test_create_competition_as_admin(self):
        """POST /api/competitions/ as admin should return 201."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'New Competition')

    def test_create_competition_unauthenticated(self):
        """POST /api/competitions/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # ---- PUT ----

    def test_update_competition_as_admin(self):
        """PUT /api/competitions/{id}/ as admin should return 200."""
        self.client.force_authenticate(user=self.admin_user)
        updated_data = self.valid_data.copy()
        updated_data['name'] = 'Updated Competition'
        response = self.client.put(self.detail_url, updated_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Competition')

    # ---- DELETE ----

    def test_delete_competition_as_admin(self):
        """DELETE /api/competitions/{id}/ as admin should return 204."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Competition.objects.filter(id=self.competition.id).exists())

    def test_delete_competition_unauthenticated(self):
        """DELETE /api/competitions/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# ========== User API Tests ==========
class UserAPITest(APITestCase):

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.regular_user = User.objects.create_user(
            username='regular', password='regularpass'
        )

        self.list_url = reverse('competition:user-list')
        self.detail_url = reverse(
            'competition:user-detail', args=[self.regular_user.id]
        )

        self.valid_data = {
            'username': 'newuser',
            'password': 'newuserpass',
            'role': 'contributor',
        }

    # ---- GET ----

    def test_list_users_as_admin(self):
        """GET /api/users/ as admin should return 200."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_list_users_unauthenticated(self):
        """GET /api/users/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_list_users_as_regular_user(self):
        """GET /api/users/ as non-admin should return 403."""
        self.client.force_authenticate(user=self.regular_user)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # ---- POST ----

    def test_create_user_as_admin(self):
        """POST /api/users/ as admin should return 201."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['username'], 'newuser')

    def test_create_user_unauthenticated(self):
        """POST /api/users/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.post(self.list_url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # ---- DELETE ----

    def test_delete_user_as_admin(self):
        """DELETE /api/users/{id}/ as admin should return 204."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(User.objects.filter(id=self.regular_user.id).exists())

    def test_delete_user_unauthenticated(self):
        """DELETE /api/users/{id}/ without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# ========== Auth Login Tests ==========
class AuthLoginTest(APITestCase):

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.login_url = reverse('competition:auth-login')

    def test_login_valid_credentials(self):
        """POST /api/auth/login with valid credentials should return 200 with token."""
        response = self.client.post(
            self.login_url,
            {'username': 'admin', 'password': 'adminpass'},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['username'], 'admin')
        self.assertEqual(response.data['role'], 'admin')

    def test_login_invalid_credentials(self):
        """POST /api/auth/login with wrong password should return 401."""
        response = self.client.post(
            self.login_url,
            {'username': 'admin', 'password': 'wrongpass'},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# ========== Stats Tests ==========
class StatsAPITest(APITestCase):

    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username='admin', password='adminpass'
        )
        self.regular_user = User.objects.create_user(
            username='regular', password='regularpass'
        )
        self.stats_url = reverse('competition:stats')

    def test_stats_as_admin(self):
        """GET /api/stats as admin should return 200 with counts."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(self.stats_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('problems', response.data)
        self.assertIn('competitions', response.data)
        self.assertIn('users', response.data)

    def test_stats_unauthenticated(self):
        """GET /api/stats without auth should return 401."""
        self.client.force_authenticate(user=None)
        response = self.client.get(self.stats_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
