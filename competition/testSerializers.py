# API 03.22, 04.08
from django.test import TestCase
from competition.serializers import ProblemSerializer


class ProblemSerializerTest(TestCase):

    # Valid data as the example for the test cases 
    def get_valid_data(self):
        return {
            'title': 'The Problem Title',
            'description': 'The Description of the Problem and further details',
            'difficulty': 'Practice',
            'input_format': 'Two integers and a target',
            'output_format': 'Indices of the two numbers'
        }


    def test_valid_data_is_accepted(self):
        """Serializer should be valid with correct data."""
        serializer = ProblemSerializer(data=self.get_valid_data())
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_create_problem(self):
        """Serializer should save a new Problem instance."""
        serializer = ProblemSerializer(data=self.get_valid_data())
        self.assertTrue(serializer.is_valid(), serializer.errors)
        problem = serializer.save()
        self.assertEqual(problem.title, 'The Problem Title')
        self.assertEqual(problem.difficulty, 'Practice')

    def test_update_problem(self):
        """Serializer should update an existing Problem instance."""
        # Create first
        serializer = ProblemSerializer(data=self.get_valid_data())
        self.assertTrue(serializer.is_valid())
        problem = serializer.save()

        # Now update
        updated_data = self.get_valid_data()
        updated_data['difficulty'] = 'Expert'
        update_serializer = ProblemSerializer(problem, data=updated_data)
        self.assertTrue(update_serializer.is_valid(), update_serializer.errors)
        updated_problem = update_serializer.save()
        self.assertEqual(updated_problem.difficulty, 'Expert')

    def test_invalid_difficulty_rejected(self):
        """Difficulty values outside allowed choices should fail."""
        data = self.get_valid_data()
        data['difficulty'] = 'Hard' #old choice, now invalid
        serializer = ProblemSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('difficulty', serializer.errors)

    def test_short_description_rejected(self):
        """Descriptions under 10 characters should fail."""
        data = self.get_valid_data()
        data['description'] = 'Too short'
        serializer = ProblemSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('description', serializer.errors)

    def test_short_title_rejected(self):
        """Titles under 3 characters should fail."""
        data = self.get_valid_data()
        data['title'] = 'AB'
        serializer = ProblemSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('title', serializer.errors)

    def test_id_is_read_only(self):
        """Passing an id in input should not affect the created object's id."""
        data = self.get_valid_data()
        data['id'] = 999
        serializer = ProblemSerializer(data=data)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        problem = serializer.save()
        self.assertNotEqual(problem.id, 999)

    def test_all_difficulty_choices_accepted(self):
        """Practice, Novice, Expert should all be valid."""
        for level in ['Practice', 'Novice', 'Expert']:
            data = self.get_valid_data()
            data['difficulty'] = level
            serializer = ProblemSerializer(data=data)
            self.assertTrue(serializer.is_valid(), f"{level} should be valid: {serializer.errors}")