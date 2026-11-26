import importlib.util
import sys
import unittest
from pathlib import Path

_CV = all(importlib.util.find_spec(name) for name in ('cv2', 'numpy', 'PIL'))
if _CV:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    try:
        from cv_preprocess import straighten_page_boundary
        from PIL import Image, ImageDraw
    except ImportError:
        _CV = False


@unittest.skipUnless(_CV, 'Local CV dependencies are unavailable')
class PageBoundaryTest(unittest.TestCase):
    def test_crops_visible_sheet_without_touching_original(self):
        page = Image.new('RGB', (900, 1100), '#4d4d4d')
        draw = ImageDraw.Draw(page)
        draw.polygon([(86, 63), (817, 102), (789, 1020), (63, 984)], fill='white')
        draw.rectangle((220, 290, 580, 310), fill='black')
        cropped = straighten_page_boundary(page)
        self.assertTrue(700 < cropped.width < 775)
        self.assertTrue(885 < cropped.height < 960)
        self.assertEqual(cropped.getpixel((15, 15)), (255, 255, 255))
        self.assertEqual(page.getpixel((0, 0)), (77, 77, 77))

    def test_leaves_a_table_on_a_white_page_in_place(self):
        page = Image.new('RGB', (900, 1100), 'white')
        ImageDraw.Draw(page).rectangle((75, 55, 825, 1045), outline='black', width=5)
        self.assertIs(straighten_page_boundary(page), page)
