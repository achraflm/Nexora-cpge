import runpy
import sys
import unittest
from pathlib import Path

processor = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(processor))
evaluate = runpy.run_path(str(processor / "evaluate-ocr.py"))["evaluate"]


class OcrEvaluationTest(unittest.TestCase):
    def test_reports_errors_repetitions_and_missing_formulas(self):
        references = {
            "a": {"text": "abc def", "formulas": ["x", "x", "y"]},
            "b": {"text": "exact", "formulas": []},
        }
        predictions = {
            "a": {"text": "abc deg", "formulas": ["x", "y", "z", "z"]},
            "b": {"text": "exact", "formulas": []},
        }
        report = evaluate(references, predictions)
        self.assertAlmostEqual(report["text_character_error_rate"], 1 / 12)
        self.assertAlmostEqual(report["text_word_error_rate"], 1 / 3)
        self.assertAlmostEqual(report["formula_precision"], 1 / 2)
        self.assertAlmostEqual(report["formula_recall"], 2 / 3)
        self.assertAlmostEqual(report["formula_f1"], 4 / 7)
        self.assertEqual(report["page_exact_match_accuracy"], .5)

    def test_rejects_an_incomplete_sample(self):
        with self.assertRaises(ValueError):
            evaluate({"missing": {}}, {})
