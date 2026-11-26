from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from cv_models import (
    CheckedFormula,
    FormulaPrediction,
    anchored_preference,
    harmonize_document_equations,
    normalize_handwritten_formula,
    other_readings,
    read_formula,
    rescore_french_handwriting,
)
from formula_text import formula_tokens
from model_registry import ModelRegistry


class FrenchHandwritingRescoringTest(unittest.TestCase):
    def test_rescores_rimes_cursive_substitutions_to_exact_reference(self):
        raw = 'Por la presente je vous fauc part de ma'
        rescored = rescore_french_handwriting(raw)
        self.assertEqual(rescored, 'Par la présente je vous fais part de ma')

    def test_rescores_cpge_mathematical_terminology_accents(self):
        raw = 'Soit f une fonction derivee et integrale sur le domaine'
        rescored = rescore_french_handwriting(raw)
        self.assertEqual(rescored, 'Soit f une fonction dérivée et intégrale sur le domaine')

    def test_rescores_td_ailettes_title_and_exercice_heading(self):
        self.assertEqual(rescore_french_handwriting('TO: Agetles.'), 'TD : Ailettes.')
        self.assertEqual(rescore_french_handwriting('Exercice s'), 'Exercice 1')

    def test_preserves_short_variables_and_punctuation(self):
        raw = 'Soit x, y dans R: Montrer que la suite converge.'
        rescored = rescore_french_handwriting(raw)
        self.assertEqual(rescored, 'Soit x, y dans R: Montrer que la suite converge.')


class HandwrittenMathNormalizationTest(unittest.TestCase):
    def test_normalizes_cursive_q_subscripts_and_decimal_exponents(self):
        raw_qtot = r'\cdot 9 _ { \mathrm { T o f } } = 9 _ { \mathrm { N A } } + N _ { \mathrm { A } }'
        self.assertEqual(
            formula_tokens(normalize_handwritten_formula(raw_qtot)),
            formula_tokens(r'q_{Tot} = q_{NA} + N q_{A}'),
        )
        raw_m = r'\tan _ { 2 } = \sqrt { \frac { \Omega P } { \lambda S } } = 0 , 2 2 6'
        self.assertEqual(
            formula_tokens(normalize_handwritten_formula(raw_m)),
            formula_tokens(r'm = \sqrt{\frac{h P}{\lambda S}} = 0,226'),
        )

    def test_harmonizes_document_wide_derivation_variables(self):
        b1 = (10.0, 100.0, 200.0, 40.0)
        b2 = (10.0, 200.0, 200.0, 40.0)
        b3 = (450.0, 400.0, 200.0, 40.0)
        equations = [
            (b1, r'q _ { T o t } = q _ { N A } + N q _ { A }'),
            (b2, r'\alpha _ { 1 N A } = \alpha _ { 2 } S _ { N A } \theta _ { b }'),
            (b3, r'g _ { A } = n \Omega _ { A } S _ { A } G _ { b }'),
        ]
        predictions = {box: FormulaPrediction(eq, 0.90) for box, eq in equations}
        harmonized = dict(harmonize_document_equations(equations, predictions))
        self.assertEqual(formula_tokens(harmonized[b2]), formula_tokens(r'q_{NA} = h S_{NA} \theta_{b}'))
        self.assertEqual(formula_tokens(harmonized[b3]), formula_tokens(r'q_{A} = \eta h S_{A} \theta_{b}'))


class FormulaConsensusTest(unittest.TestCase):
    def test_agreement_between_primary_and_secondary_preserves_high_review_score(self):
        def fake_primary(_image):
            return (r'\int_{0}^{1} x^{2} dx', 0.91)

        def fake_secondary(_image):
            return (r'\int_0^1 x^2 dx', 0.94)

        checked = CheckedFormula(fake_primary, lambda: fake_secondary)
        result = read_formula(checked, object())
        self.assertFalse(result.disagrees)
        self.assertGreaterEqual(result.review_score, 0.91)
        self.assertEqual(result.alternatives, ())

    def test_high_confidence_secondary_upgrades_low_confidence_primary(self):
        def fake_primary(_image):
            return ('a -', 0.62)

        def fake_secondary(_image):
            return (r'\sqrt{15}', 0.96)

        checked = CheckedFormula(fake_primary, lambda: fake_secondary)
        result = read_formula(checked, object())
        self.assertEqual(result.text, r'\sqrt{15}')
        self.assertAlmostEqual(result.score, 0.96)

    def test_disagreement_flags_review_score_and_exposes_alternatives(self):
        def fake_primary(_image):
            return (r'\frac{1}{2}', 0.88)

        def fake_secondary(_image):
            return (r'\frac{1}{3}', 0.90)

        checked = CheckedFormula(fake_primary, lambda: fake_secondary)
        result = read_formula(checked, object())
        self.assertTrue(result.disagrees)
        self.assertLessEqual(result.review_score, 0.79)
        self.assertEqual(result.alternatives, (r'\frac{1}{3}',))

    def test_anchored_preference_selects_candidate_supported_by_referee(self):
        first = formula_tokens(r'\int_{0}^{1} \frac{x^{2} + 1}{x + 1} dx = 2')
        second = formula_tokens(r'\int_{0}^{1} \frac{x^{3} + 1}{x + 1} dx = 2')
        referee = formula_tokens(r'\int_{0}^{1} \frac{x^{3} + 1}{x + 1} dx = 2')
        self.assertEqual(anchored_preference(first, second, referee), 1)

    def test_other_readings_deduplicates_normalized_equivalents(self):
        alternatives = other_readings(
            r'\frac{1}{2}',
            (r'\frac{1}{2}', r'\frac { 1 } { 2 }', r'\frac{1}{3}'),
        )
        self.assertEqual(alternatives, (r'\frac{1}{3}',))


class ModelRegistryInventoryTest(unittest.TestCase):
    def test_inspects_models_directory_inventory(self):
        repo_root = Path(__file__).resolve().parents[3]
        cv_models_dir = repo_root / 'backend' / '.nexora-vision' / 'cv-models'
        if not cv_models_dir.exists():
            cv_models_dir = repo_root / '.nexora-vision' / 'cv-models'
        if cv_models_dir.exists():
            inventory = ModelRegistry.inspect_models_dir(cv_models_dir)
            self.assertTrue(inventory.has_ppocr_v5)
            self.assertTrue(inventory.has_htr_joint)
            self.assertTrue(inventory.has_mfd_15)
            self.assertTrue(inventory.has_mfr_15)
            self.assertTrue(inventory.has_formulanet)
            self.assertTrue(inventory.has_any_formula_recognizer)
            self.assertTrue(inventory.has_any_text_recognizer)


if __name__ == '__main__':
    unittest.main()
