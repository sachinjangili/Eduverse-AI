"""Unit tests for conservative document grounding."""
import unittest
from app.modules.retrieval.evidence import evidence_coverage, evidence_text, meaningful_terms


class EvidenceTests(unittest.TestCase):
    def test_question_terms_are_not_generic_words(self):
        self.assertEqual(meaningful_terms("Does it say whether foreign keys may be null?"),
                         {"foreign", "key", "null"})

    def test_unicode_words_keep_combining_marks(self):
        self.assertEqual(meaningful_terms("తెలుగు పాఠం"), {"తెలుగు", "పాఠం"})

    def test_legacy_visual_placeholder_is_not_evidence(self):
        self.assertEqual(evidence_text("Page 1: Visual handwritten study notes, diagrams, and illustrations from SQL.", {}), "")

    def test_generated_visual_metadata_is_not_evidence(self):
        self.assertEqual(evidence_text("Generated placeholder", {"grounding_eligible": False}), "")

    def test_short_question_requires_all_terms(self):
        coverage, supported = evidence_coverage("What is database indexing?", [{"content": "A database stores data."}])
        self.assertLess(coverage, 1)
        self.assertFalse(supported)

    def test_explicit_support_question_declines_missing_fact(self):
        coverage, supported = evidence_coverage(
            "Does it say whether foreign keys may be null?",
            [{"content": "A foreign key references a key in another table."}],
        )
        self.assertLess(coverage, 1)
        self.assertFalse(supported)

    def test_supported_definition(self):
        self.assertEqual(evidence_coverage("What is a primary key?", [{"content": "A primary key uniquely identifies each row."}]), (1.0, True))
