import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cv_regions import layout_blocks


def region(name, x, y, w=260, h=35, kind='TEXT'):
    return x, y, w, h, {'text': name, 'kind': kind}


class PageLayoutTest(unittest.TestCase):
    def test_title_two_columns_and_full_width_conclusion(self):
        blocks = layout_blocks([
            region('title', 170, 25, 640, kind='TITLE'),
            region('left first', 70, 175), region('right first', 560, 170),
            region('right second', 560, 295), region('left second', 65, 305),
            region('conclusion', 100, 600, 800),
        ], (1000, 800), has_rule=lambda gutter: 450 < gutter < 550)
        self.assertEqual([b['text'] for b in blocks], [
            'title', 'left first', 'left second', 'right first', 'right second', 'conclusion',
        ])
        self.assertEqual([b['layout'].get('column') for b in blocks], [None, 1, 1, 2, 2, None])
        self.assertTrue(blocks[3]['layout']['separator'])
        self.assertEqual(blocks[2]['bounds']['x'], .065)

    def test_text_and_equation_share_a_reading_row(self):
        blocks = layout_blocks([
            region('Soit', 50, 50, 60), region('x_1', 121, 53, 50, kind='EQUATION'),
            region('un nombre réel', 182, 50, 220),
        ], (500, 700))
        self.assertEqual([b['layout']['line'] for b in blocks], [1, 1, 1])
        self.assertTrue(all(b['layout']['inline'] for b in blocks))

    def test_column_rule_vertical_band_keeps_single_column_above_and_below(self):
        blocks = layout_blocks([
            region('TD : Ailettes.', 313, 23, 215, 44, kind='TITLE'),
            region('= 5 W.', 134, 521, 141, 47, kind='EQUATION'),
            region('q_A = sqrt(h P lambda S)', 6, 587, 343, 81, kind='EQUATION'),
            region('avec', 4, 693, 94, 56, kind='TEXT'),
            region('S = H . e', 98, 693, 134, 56, kind='EQUATION'),
            region('q_A = eta h S_A theta_b', 447, 558, 271, 86, kind='EQUATION'),
            region('avec', 439, 681, 96, 71, kind='TEXT'),
            region('eta = th(mL)/mL', 535, 681, 242, 71, kind='EQUATION'),
            region('SAME', 398, 876, 82, 45, kind='TEXT'),
            region('m = sqrt(hP/lambda S) = 0,226', 20, 955, 331, 112, kind='EQUATION'),
        ], (859, 1223), column_rule=(428.0, 555.0, 850.0))
        self.assertEqual([b['layout'].get('column') for b in blocks], [
            None, None, 1, 1, 1, 2, 2, 2, None, None,
        ])
        self.assertEqual([b['layout']['section'] for b in blocks], [
            1, 1, 2, 2, 2, 2, 2, 2, 3, 3,
        ])
