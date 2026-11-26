"""Unit tests for scientific curves, graphs, and predefined physics diagram detection."""

from pathlib import Path
import sys
import unittest

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cv_figures import detect_scientific_figures


class ScientificFigureDetectionTest(unittest.TestCase):
    def test_detects_cartesian_curve_and_absorbs_axis_labels(self):
        binary = np.zeros((900, 700), dtype=np.uint8)
        # Draw Cartesian axes (L-frame) + exponential curve u(t)
        cv2.line(binary, (120, 460), (560, 460), 255, 2)  # horizontal t axis
        cv2.line(binary, (120, 460), (120, 180), 255, 2)  # vertical u(t) axis
        pts = np.array(
            [[120 + i, int(455 - 230 * (1 - np.exp(-i / 110.0)))] for i in range(0, 410, 4)],
            dtype=np.int32,
        )
        cv2.polylines(binary, [pts], False, 255, 2)

        # Simulated OCR regions: a prose heading above + short axis labels inside the graph
        regions = [
            (80, 60, 460, 35, {'kind': 'TEXT', 'text': 'On trace la réponse indicielle du circuit'}),
            (102, 168, 36, 22, {'kind': 'TEXT', 'text': 'u(t)'}),
            (540, 464, 20, 20, {'kind': 'TEXT', 'text': 't'}),
            (102, 464, 18, 18, {'kind': 'TEXT', 'text': '0'}),
        ]
        figures = detect_scientific_figures(binary, regions)
        self.assertEqual(len(figures), 1)
        fig = figures[0]
        self.assertEqual(fig.kind, 'GRAPH')
        self.assertIn('Courbe / Graphe', fig.label)
        # Axis labels (indices 1, 2, 3) absorbed; prose sentence (index 0) preserved!
        self.assertNotIn(0, fig.absorbed_indices)
        self.assertTrue({1, 2, 3}.issubset(set(fig.absorbed_indices)))

    def test_detects_rc_electrical_circuit_schema(self):
        binary = np.zeros((900, 700), dtype=np.uint8)
        # Rectangular closed loop + voltage source circle + resistor rectangle
        cv2.rectangle(binary, (150, 240), (520, 480), 255, 2)
        cv2.circle(binary, (150, 360), 26, 255, 2)
        cv2.rectangle(binary, (290, 222), (380, 258), 255, 2)
        # Parallel capacitor plates on right branch
        cv2.line(binary, (496, 350), (544, 350), 255, 2)
        cv2.line(binary, (496, 370), (544, 370), 255, 2)

        regions = [
            (108, 350, 22, 20, {'kind': 'TEXT', 'text': 'E'}),
            (325, 196, 22, 20, {'kind': 'TEXT', 'text': 'R'}),
            (548, 350, 24, 22, {'kind': 'TEXT', 'text': 'C'}),
            (220, 215, 18, 18, {'kind': 'TEXT', 'text': 'i'}),
        ]
        figures = detect_scientific_figures(binary, regions)
        self.assertEqual(len(figures), 1)
        self.assertEqual(figures[0].kind, 'ELECTRIC')
        self.assertIn('Circuit électrique', figures[0].label)

    def test_detects_geometric_optics_diagram(self):
        binary = np.zeros((900, 700), dtype=np.uint8)
        # Horizontal optical axis + vertical converging lens + oblique light rays
        cv2.line(binary, (80, 360), (620, 360), 255, 2)
        cv2.line(binary, (350, 200), (350, 520), 255, 2)
        cv2.line(binary, (140, 270), (350, 270), 255, 2)
        cv2.line(binary, (350, 270), (570, 440), 255, 2)
        cv2.line(binary, (140, 270), (570, 440), 255, 2)

        regions = [
            (340, 368, 18, 18, {'kind': 'TEXT', 'text': 'O'}),
            (460, 368, 22, 18, {'kind': 'TEXT', 'text': "F'"}),
            (132, 248, 20, 18, {'kind': 'TEXT', 'text': 'B'}),
            (565, 445, 24, 18, {'kind': 'TEXT', 'text': "B'"}),
        ]
        figures = detect_scientific_figures(binary, regions)
        self.assertEqual(len(figures), 1)
        self.assertEqual(figures[0].kind, 'OPTICS')
        self.assertIn('Optique géométrique', figures[0].label)

    def test_detects_sii_control_block_diagram(self):
        binary = np.zeros((900, 700), dtype=np.uint8)
        # Summing circle + transfer function rectangle + feedback loop
        cv2.circle(binary, (150, 300), 18, 255, 2)
        cv2.line(binary, (80, 300), (132, 300), 255, 2)
        cv2.line(binary, (168, 300), (260, 300), 255, 2)
        cv2.rectangle(binary, (260, 260), (440, 340), 255, 2)
        cv2.line(binary, (440, 300), (580, 300), 255, 2)
        # Feedback return path
        cv2.line(binary, (520, 300), (520, 420), 255, 2)
        cv2.line(binary, (520, 420), (150, 420), 255, 2)
        cv2.line(binary, (150, 420), (150, 318), 255, 2)

        regions = [
            (315, 290, 65, 24, {'kind': 'TEXT', 'text': 'H(p)'}),
            (85, 272, 42, 22, {'kind': 'TEXT', 'text': 'E(p)'}),
            (535, 272, 42, 22, {'kind': 'TEXT', 'text': 'S(p)'}),
        ]
        figures = detect_scientific_figures(binary, regions)
        self.assertEqual(len(figures), 1)
        self.assertEqual(figures[0].kind, 'SII_BLOCK')
        self.assertIn('Schéma-bloc', figures[0].label)

    def test_ignores_pure_prose_page_without_figures(self):
        binary = np.zeros((900, 700), dtype=np.uint8)
        # Draw small character-sized blobs covered by prose text blocks
        regions = []
        for row in range(5):
            y = 120 + row * 70
            for col in range(18):
                cv2.rectangle(binary, (90 + col * 24, y), (104 + col * 24, y + 16), 255, -1)
            regions.append((85, y - 4, 460, 26, {'kind': 'TEXT', 'text': 'Soit une fonction continue sur un intervalle'}))
        figures = detect_scientific_figures(binary, regions)
        self.assertEqual(figures, [])


if __name__ == '__main__':
    unittest.main()
