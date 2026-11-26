import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from corpus import validate_manifest
from evaluate_regions import evaluate_regions
from formula_text import formula_tokens


def page(document, author, split='test'):
    return {
        'document_id': document, 'writer_id': author, 'split': split, 'page': 1,
        'document_type': 'TD_SUBMISSION', 'source': 'fixture', 'rights': 'fixture',
        'image': document + '.png', 'width': 100, 'height': 100,
        'regions': [
            {'id': 'math', 'kind': 'EQUATION', 'bbox': [20, 10, 60, 20], 'reading_order': 1, 'latex': 'x^{2}'},
            {'id': 'text', 'kind': 'TEXT', 'bbox': [5, 40, 80, 20], 'reading_order': 2,
             'text': 'Début de preuve', 'handwritten': True},
        ],
    }


class CorpusTest(unittest.TestCase):
    def test_normalization_preserves_word_boundaries_inside_physical_units(self):
        self.assertNotEqual(formula_tokens(r'x=2\text{m N}'), formula_tokens(r'x=2\text{mN}'))
        self.assertEqual(formula_tokens(r'\operatorname{tanh}(x)'), formula_tokens(r'\tanh(x)'))

    def test_rejects_writer_leakage_and_unsafe_paths(self):
        with self.assertRaisesRegex(ValueError, 'writer'):
            validate_manifest([page('a', 'one', 'train'), page('b', 'one')])
        broken = page('c', 'three')
        broken['image'] = '../hidden.png'
        with self.assertRaisesRegex(ValueError, 'path'):
            validate_manifest([broken])

    def test_rejects_inverted_boxes_and_duplicate_orders(self):
        broken = page('a', 'one')
        broken['regions'][0]['bbox'] = [20, 10, 81, 20]
        with self.assertRaisesRegex(ValueError, 'bbox'):
            validate_manifest([broken])
        broken['regions'][0]['bbox'] = [20, 10, 60, 20]
        broken['regions'][0]['reading_order'] = 2
        with self.assertRaisesRegex(ValueError, 'reading_order'):
            validate_manifest([broken])

    def test_scores_order_content_and_rendering_independently(self):
        original = page('a', 'one')
        blocks = [
            {'kind': 'TEXT', 'text': 'Début de preuv', 'bounds': dict(x=.05, y=.4, w=.8, h=.2)},
            {'kind': 'EQUATION', 'text': 'x^2', 'bounds': dict(x=.2, y=.1, w=.6, h=.2),
             'rendered': True, 'confidence': .60},
        ]
        result = evaluate_regions([original], {('a', 1): {'blocks': blocks, 'seconds': 2}})
        self.assertEqual(result['layout']['recall'], 1)
        self.assertEqual(result['layout']['reading_order_accuracy'], 0)
        self.assertEqual(result['math']['exact'], 0)
        self.assertEqual(result['math']['normalized_exact'], 1)
        self.assertEqual(result['math']['render_rate'], 1)
        self.assertEqual(result['handwriting']['character_error_rate'], 1 / len('Début de preuve'))
