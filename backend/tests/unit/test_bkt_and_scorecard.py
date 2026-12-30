"""Dependency-free checks for the BKT model and evaluation scorecard."""
import unittest
from app.modules.learning_intelligence.bkt import BayesianKnowledgeTracing
from scripts.evaluate_tutor import QUESTIONS, score_response


class BayesianKnowledgeTracingTests(unittest.TestCase):
    def test_correct_answer_increases_mastery(self):
        engine = BayesianKnowledgeTracing()
        self.assertGreater(engine.update_mastery(0.4, True), 0.4)

    def test_incorrect_answer_has_lower_mastery_than_correct_answer(self):
        engine = BayesianKnowledgeTracing()
        self.assertLess(engine.update_mastery(0.5, False), engine.update_mastery(0.5, True))

    def test_probabilities_remain_bounded(self):
        engine = BayesianKnowledgeTracing()
        for value in (0, 0.1, 0.5, 0.99, 1):
            for correct in (True, False):
                with self.subTest(value=value, correct=correct):
                    self.assertGreaterEqual(engine.update_mastery(value, correct), 0.01)
                    self.assertLessEqual(engine.update_mastery(value, correct), 0.99)

    def test_tier_boundaries(self):
        level = BayesianKnowledgeTracing.get_mastery_level
        self.assertEqual(level(0.49), "Weak")
        self.assertEqual(level(0.50), "Moderate")
        self.assertEqual(level(0.74), "Moderate")
        self.assertEqual(level(0.75), "Strong")


class ScorecardTests(unittest.TestCase):
    def test_supported_answer_has_expected_page(self):
        result = score_response(QUESTIONS[0], {
            "answer": "A primary key uniquely identifies each row.",
            "citations": [{"page_number": 1}],
        })
        self.assertTrue(result["pass_indicator"])

    def test_wrong_page_is_flagged(self):
        result = score_response(QUESTIONS[0], {
            "answer": "A primary key uniquely identifies each row.",
            "citations": [{"page_number": 2}],
        })
        self.assertFalse(result["pass_indicator"])

    def test_unsupported_answer_is_flagged(self):
        result = score_response(QUESTIONS[3], {"answer": "Indexes speed queries."})
        self.assertFalse(result["pass_indicator"])

    def test_deferred_answer_is_recognized(self):
        result = score_response(QUESTIONS[3], {
            "answer": "The uploaded document does not contain sufficient evidence.",
            "citations": [],
        })
        self.assertTrue(result["pass_indicator"])


if __name__ == "__main__":
    unittest.main()
