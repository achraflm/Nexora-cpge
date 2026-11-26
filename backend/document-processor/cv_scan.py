"""Nexora Next Vision — Modular recognition engine for handwritten and scientific pages."""

import argparse
import base64
import io
import json
import math
import os
from pathlib import Path
import re
from statistics import median
import sys
from uuid import uuid4

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cv_figures import detect_scientific_figures
from cv_formula_paddle import PaddleFormulaNet
from cv_models import (
    CheckedFormula,
    FormulaNet,
    FormulaRecognition,
    HandwrittenLine,
    harmonize_document_equations,
    load_onnx,
    read_formula,
    rescore_french_handwriting,
)
from cv_preprocess import (
    deskew,
    detect_column_rule,
    figure_boxes,
    formula_line_windows,
    grids,
    has_column_rule,
    ink,
    ink_windows,
    normalize_photo,
    straighten_page_boundary,
)
from cv_regions import gutters, layout_blocks, limit_region_pairs, overlap
from formula_text import complete_formula, formula_structures, formula_tokens
from model_registry import (
    ModelRegistry,
    PADDLE_MODEL_FILES,
    PADDLE_MODEL_NAMES,
    RAPID_FORMULA_WEIGHTS as FORMULA_WEIGHTS,
    inspect_models_dir,
)
from resource_usage import peak_rss_bytes


MAX_BYTES = 16 * 1024 * 1024
MAX_PIXELS = 24_000_000
MAX_SIDE = 2300
MAX_FORMULAS = 24
MAX_TEXT_LINES = 300
OPERAND = r'(?:[0-9]+(?:[.,][0-9]+)?|[A-Za-z])'
SIMPLE_EQUATION = re.compile(rf'-?{OPERAND}(?:[+\-]{OPERAND})*=-?{OPERAND}(?:[+\-]{OPERAND})*')
PROSE = re.compile(r"[^\W\d_]+(?:[’'-][^\W\d_]+)*")
HEADING = re.compile(r'^(?:question|ex[cs]?erci[cs]es?|figure|sch[ée]ma)\b|^t\s*[do0]\s*[:.]|^avec\s*[:.]?$', re.IGNORECASE)
CAPITAL_LABEL = re.compile(r'[A-ZÀ-ÖØ-Þ]{4,16}')
INLINE_MATH_INTRO = re.compile(
    r'^((?i:avec|et|soit|soient|on\s+a|pour\s+tout|montrer\s+que|calculer|où))(?:\s+|(?=[A-Z]))[^=]+='
)
MATH_MARK = re.compile(
    r'[=≤≥±√∑∫∞^_{}<>×÷]|\\(?:frac|dfrac|tfrac|sqrt|sum|int|iint|oint|lim|sin|cos|tan|log|ln|begin|alpha|beta|theta|pi|to|rightarrow)\b'
)


def formula_ocr(models: Path):
    """Fallback legacy RapidLaTeXOCR reader when MFR / FormulaNet weights are absent."""
    from rapid_latex_ocr import LaTeXOCR

    resolved = str(Path(models).resolve())
    return ModelRegistry.get_or_create(
        'rapid_latex_ocr',
        resolved,
        lambda: LaTeXOCR(**{key: Path(resolved) / filename for key, filename in FORMULA_WEIGHTS.items()}),
    )


def text_ocr(models: Path, prepare: bool = False):
    """Load cached PP-OCRv4 Det + PP-OCRv5 Latin Rec (or fallback to PP-OCRv3 in light environments)."""
    models = Path(models)
    resolved = str(models.resolve())

    def _build():
        v5_det = models / 'ch_PP-OCRv4_det_mobile.onnx'
        v5_rec = models / 'latin_PP-OCRv5_rec_mobile.onnx'
        v3_rec = models / 'latin_PP-OCRv3_rec_mobile.onnx'
        try:
            import rapidocr
            from rapidocr import EngineType, LangRec, ModelType, OCRVersion, RapidOCR

            if prepare or (v5_det.is_file() and v5_rec.is_file()):
                ort_threads = min(8, max(2, (os.cpu_count() or 4) // 2))
                options = {
                    'EngineConfig.onnxruntime.intra_op_num_threads': ort_threads,
                    'EngineConfig.onnxruntime.inter_op_num_threads': 1,
                    'Det.engine_type': EngineType.ONNXRUNTIME,
                    'Rec.engine_type': EngineType.ONNXRUNTIME,
                    'Det.ocr_version': OCRVersion.PPOCRV4,
                    'Rec.ocr_version': OCRVersion.PPOCRV5,
                    'Rec.lang_type': LangRec.LATIN,
                    'Det.model_type': ModelType.MOBILE,
                    'Rec.model_type': ModelType.MOBILE,
                    'Global.model_root_dir': str(models),
                    'Global.use_cls': False,
                    'Cls.model_path': str(Path(rapidocr.__file__).parent / 'models' / 'ch_ppocr_mobile_v2.0_cls_infer.onnx'),
                }
                if not prepare:
                    options['Det.model_path'] = str(v5_det)
                    options['Rec.model_path'] = str(v5_rec)
                return RapidOCR(params=options)
        except ImportError:
            pass

        from rapidocr_onnxruntime import RapidOCR as RapidOCROnnx

        rec_path = v3_rec if v3_rec.is_file() else v5_rec
        if not prepare and not rec_path.is_file():
            raise FileNotFoundError(rec_path.name)
        return RapidOCROnnx(
            rec_model_path=str(rec_path) if rec_path.is_file() else None,
            det_use_cuda=False,
            cls_use_cuda=False,
            rec_use_cuda=False,
            intra_op_num_threads=2,
            inter_op_num_threads=1,
        )

    if prepare:
        return _build()
    return ModelRegistry.get_or_create('text_ocr', resolved, _build)


def formula_regions(model, image: Image.Image):
    input_info = model.get_inputs()[0]
    height, width = [dim if isinstance(dim, int) else 640 for dim in input_info.shape[2:]]
    scale = min(width / image.width, height / image.height)
    resized = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.BILINEAR)
    left, top = (width - resized.width) // 2, (height - resized.height) // 2
    padded = Image.new('RGB', (width, height), (114, 114, 114))
    padded.paste(resized, (left, top))
    tensor = (np.asarray(padded, dtype=np.float32).transpose(2, 0, 1) / 255)[None]
    rows = np.squeeze(model.run(None, {input_info.name: tensor})[0], axis=0)
    if rows.shape[0] == 6:
        rows = rows.T
    if rows.ndim != 2 or rows.shape[1] != 6:
        raise ValueError('Unsupported formula detector output')
    for x, y, w, h, inline, isolated in rows:
        score = float(max(inline, isolated))
        if score <= 0.5:
            continue
        x0 = max(0, math.floor((x - w / 2 - left) / scale))
        y0 = max(0, math.floor((y - h / 2 - top) / scale))
        x1 = min(image.width, math.ceil((x + w / 2 - left) / scale))
        y1 = min(image.height, math.ceil((y + h / 2 - top) / scale))
        if x1 > x0 and y1 > y0:
            yield (x0, y0, x1 - x0, y1 - y0), score


def formula_tiles(image: Image.Image):
    width, height = image.size
    tile_height = math.ceil(height * 0.64)
    if height >= 1350 and height >= width * 1.2:
        yield 0, image.crop((0, 0, width, tile_height))
        yield height - tile_height, image.crop((0, height - tile_height, width, height))


def detect_formulas(weights: Path, image: Image.Image, windows, protected, device: str = 'cpu'):
    model = load_onnx(weights, device)
    regions = list(formula_regions(model, image))
    for offset, tile in formula_tiles(image):
        for (x, y, w, h), score in formula_regions(model, tile):
            if (offset and y < 5) or (offset + tile.height < image.height and y + h > tile.height - 5):
                continue
            regions.append(((x, y + offset, w, h), score))
    for box in list(windows)[:18]:
        if any(overlap(box, other) >= 0.74 for other in protected):
            continue
        x, y, w, h = box
        padding = max(18, round(h * 0.24))
        left, top = max(0, x - padding), max(0, y - padding)
        crop = crop_region(image, box, padding)
        for (a, b, c, d), score in formula_regions(model, crop):
            found = (a + left, b + top, c, d)
            if overlap(found, box) >= 0.52:
                regions.append((found, score))
    regions = [(box, score) for box, score in regions if box[2] * box[3] <= image.width * image.height * 0.2]
    provider = model.get_providers()[0]
    if not regions:
        return [], False, provider
    candidates, scores = zip(*regions)
    selected = cv2.dnn.NMSBoxes(candidates, scores, 0.5, 0.45)
    return [candidates[index] for index in selected[:MAX_FORMULAS]], len(selected) > MAX_FORMULAS, provider


def block(kind: str, text: str, confidence: float | None = None) -> dict:
    value = {'id': str(uuid4()), 'page': 1, 'kind': kind, 'text': text.replace('\0', '').strip()[:12000]}
    if confidence is not None:
        value['confidence'] = min(1.0, max(0.0, float(confidence)))
    return value


def equation_block(text: str, prediction) -> dict:
    value = block('EQUATION', text, prediction.review_score if prediction else None)
    if prediction and prediction.alternatives:
        value['alternatives'] = [alt.replace('\0', '') for alt in prediction.alternatives]
    return value


def read_text(model, image: Image.Image, *, use_det: bool = True):
    bgr = np.asarray(image)[:, :, ::-1].copy()
    if not use_det:
        try:
            result = model(bgr, use_det=False, use_cls=False)
        except TypeError:
            result = model(bgr, use_cls=False)
        if isinstance(result, tuple):
            raw = result[0] or []
            txts = [item[1] if len(item) == 3 else item[0] for item in raw]
            scores = [float(item[2] if len(item) == 3 else item[1]) for item in raw]
            return txts, scores
        return list(result.txts or []), [float(s) for s in (result.scores or [])]

    result = model(bgr, use_cls=False)
    lines = []
    if isinstance(result, tuple):
        raw = result[0] or []
        for points, text, score in raw[:MAX_TEXT_LINES]:
            pts = np.asarray(points)
            x, y = pts.min(axis=0)
            w, h = pts.max(axis=0) - (x, y)
            if w > 0 and h > 0 and text.strip():
                refined = rescore_french_handwriting(text.strip())
                lines.append(((float(x), float(y), float(w), float(h)), refined, float(score)))
        return lines, len(raw) > MAX_TEXT_LINES

    if getattr(result, 'boxes', None) is None:
        return [], False
    for points, text, score in zip(result.boxes[:MAX_TEXT_LINES], result.txts, result.scores):
        x, y = points.min(axis=0)
        w, h = points.max(axis=0) - (x, y)
        if w > 0 and h > 0 and text.strip():
            refined = rescore_french_handwriting(text.strip())
            lines.append(((float(x), float(y), float(w), float(h)), refined, float(score)))
    return lines, len(result.boxes) > MAX_TEXT_LINES


def crop_region(image: Image.Image, box: tuple[float, float, float, float], padding: float) -> Image.Image:
    x, y, w, h = box
    return image.crop((
        max(0, math.floor(x - padding)),
        max(0, math.floor(y - padding)),
        min(image.width, math.ceil(x + w + padding)),
        min(image.height, math.ceil(y + h + padding)),
    ))


def text_kind(text: str, y: float, height: float, page_height: int, line_height: float) -> str:
    if re.match(r'^(?:exercice|question|probl[eè]me)\s+(?:\d+|[IVX]+)\b', text, re.IGNORECASE):
        return 'QUESTION'
    if y < page_height * 0.12 and len(text) <= 100 and re.match(
        r'^(?:(?:cours de|exercices|travaux dirig[ée]s|concours)\b|t\s*d\s*[:.])', text, re.IGNORECASE
    ):
        return 'TITLE'
    for label, kind in (
        ('définition', 'DEFINITION'),
        ('théorème', 'THEOREM'),
        ('preuve', 'PROOF'),
        ('partie', 'SECTION'),
    ):
        if re.match(rf'^{label}\b', text, re.IGNORECASE):
            return kind
    if re.match(r'^(?:\d{1,2}[.)]\s*)?[a-h]\)\s+\D', text):
        return 'SUBQUESTION'
    if re.match(r'^\(?\d{1,2}[.)]\s+\D', text):
        return 'QUESTION'
    if y < page_height * 0.18 and height > line_height * 1.44 and len(text) <= 100:
        return 'TITLE'
    return 'TEXT'


def is_prose(text: str, *, allow_numbers: bool = False) -> bool:
    words = PROSE.findall(text)
    remaining = PROSE.sub('', text)
    allowed_punct = '.,;:!?()«»"\'’-/' + ('0123456789' if allow_numbers else '')
    return sum(len(word) >= 2 for word in words) >= 3 and all(
        char.isspace() or char in allowed_punct for char in remaining
    )


def recover_handwriting(lines, image: Image.Image, equations, model: HandwrittenLine):
    if not lines:
        return lines
    gutter = gutters([(*box, None) for box, _, _ in lines], *image.size)
    rows = []
    for line in sorted(lines, key=lambda entry: entry[0][1] + entry[0][3] / 2):
        x, y, w, h = line[0]
        if rows:
            _, top, _, height = rows[-1][0][0]
        if rows and abs(y + h / 2 - top - height / 2) <= min(h, height) * 0.55:
            rows[-1].append(line)
        else:
            rows.append([line])
    output = []
    for fragments in rows:
        groups = []
        for line in sorted(fragments, key=lambda item: item[0][0]):
            x, _, _, h = line[0]
            if groups:
                lx, _, lw, lh = groups[-1][-1][0]
            if (
                groups
                and x - lx - lw <= max(h, lh) * 2.2
                and not (gutter and lx + lw < gutter < x)
            ):
                groups[-1].append(line)
            else:
                groups.append([line])
        for group in groups:
            if min(score for _, _, score in group) >= 0.94:
                output.extend(group)
                continue
            xs, ys, widths, heights = zip(*(box for box, _, _ in group))
            x, y = min(xs), min(ys)
            box = (
                x,
                y,
                max(a + b for a, b in zip(xs, widths)) - x,
                max(a + b for a, b in zip(ys, heights)) - y,
            )
            previous = ' '.join(text for _, text, _ in group)
            if (
                not any(c.isalpha() for c in previous)
                or any(c in previous for c in '=+<>∫∑')
                or any(overlap(eq, box) >= 0.2 for eq, _ in equations)
            ):
                output.extend(group)
                continue
            candidate, score = model(crop_region(image, box, max(5, box[3] * 0.12)))
            if score >= 0.72 and is_prose(candidate, allow_numbers=True):
                output.append((box, candidate, score))
            else:
                output.extend(group)
    return output


def repair_formula_regions(equations, predictions, reader, image: Image.Image):
    used, joined = set(), []
    for upper, lower, box in list(limit_region_pairs(equations))[:4]:
        if upper in used or lower in used:
            continue
        prediction = read_formula(reader, crop_region(image, box, max(6, box[3] * 0.04)))
        if (
            prediction.score < 0.93
            or not complete_formula(prediction.text)
            or not re.search(r'\\lim\s*(?:\\limits\s*)?_', prediction.text)
        ):
            continue
        used.update((upper, lower))
        joined.append((box, prediction.text))
        predictions[box] = prediction
    combined = [(box, formula) for box, formula in equations if box not in used] + joined
    enclosing = [
        box
        for box, text in combined
        if box in predictions
        and predictions[box].score >= 0.92
        and complete_formula(text)
        and formula_structures(text)
    ]
    filtered = [
        (box, formula)
        for box, formula in combined
        if not any(
            other[2] * other[3] > 1.18 * box[2] * box[3] and overlap(box, other) >= 0.85
            for other in enclosing
        )
    ]
    # Remove any multi-line outer box that covers >= 2 smaller non-overlapping complete equation lines
    multi_line_redundant = set()
    for outer_box, _ in filtered:
        inner_matches = [
            inner_box
            for inner_box, inner_formula in filtered
            if inner_box != outer_box
            and inner_box[3] <= 0.68 * outer_box[3]
            and overlap(inner_box, outer_box) >= 0.65
            and complete_formula(inner_formula)
        ]
        if len(inner_matches) >= 2:
            multi_line_redundant.add(outer_box)
    return [(box, formula) for box, formula in filtered if box not in multi_line_redundant]


def simple_equation(text: str) -> str | None:
    compact = re.sub(r'\s+', '', text.replace('−', '-'))
    if SIMPLE_EQUATION.fullmatch(compact):
        return compact.replace(',', '{,}')
    return None


def inline_formula_windows(binary, lines):
    for box, text, score in lines:
        prefix = INLINE_MATH_INTRO.match(text)
        if not prefix or score < 0.62:
            continue
        x, y, w, h = map(round, box)
        x, y = max(0, x), max(0, y)
        columns = np.flatnonzero(np.any(binary[y + round(h * 0.13):y + round(h * 0.85), x:x + w], axis=0))
        if columns.size < 2:
            continue
        gaps = np.diff(columns)
        starts = columns[1:]
        intro_word = prefix[1].lower().strip()
        left = 0.05 if intro_word == 'et' else 0.10 if intro_word in {'soit', 'avec'} else 0.12
        eligible = np.flatnonzero((starts >= w * left) & (starts <= w * 0.45) & (gaps >= max(4, h * 0.1)))
        if not eligible.size:
            continue
        gap = eligible[0] if intro_word == 'et' else eligible[np.argmax(gaps[eligible])]
        start = int(starts[gap])
        yield (x + start, y, w - start, h), box, prefix[1], score


def reconcile_formula_lines(boxes, windows, lines, protected):
    spanning = set()
    for box in boxes:
        x, y, w, h = box
        contained = [line for line in windows if overlap(line, box) >= 0.82 and line[3] <= 0.65 * h]
        if len(contained) != 2:
            continue
        a, b = sorted(contained, key=lambda line: line[1])
        span = b[1] + b[3] - a[1]
        if abs(a[0] + a[2] / 2 - b[0] - b[2] / 2) <= 0.24 * w and 0.77 * h <= span <= 1.3 * h:
            spanning.update(contained)
    recovered, replaced = [], set()
    for window in windows:
        if window in spanning or any(overlap(window, other) >= 0.67 for other in protected):
            continue
        x, y, w, h = window
        nearby = [(box, text, score) for box, text, score in lines if overlap(box, window) >= 0.55]
        equality = any('=' in text and score >= 0.7 for _, text, score in nearby)
        matches = [box for box in boxes if overlap(box, window) >= 0.22 and overlap(window, box) >= 0.16]
        horizontal_coverage = sum(max(0, min(x + w, a + c) - max(x, a)) for a, _, c, _ in matches)
        if not equality and (horizontal_coverage < 0.6 * w or all(box[2] < w * 0.32 for box in matches)):
            continue
        if not equality and len(matches) == 1 and matches[0][2] >= w * 0.92 and matches[0][3] <= h * 1.17:
            # Expand slightly clipped detector box to enclose connected ink window when no prose is nearby
            mx, my, mw, mh = matches[0]
            if not any(is_prose(text) for _, text, _ in nearby) and overlap(matches[0], window) >= 0.65 and overlap(window, matches[0]) >= 0.55:
                nx0, ny0 = min(mx, x), min(my, y)
                nx1, ny1 = max(mx + mw, x + w), max(my + mh, y + h)
                if (nx1 - nx0, ny1 - ny0) != (mw, mh):
                    recovered.append((nx0, ny0, nx1 - nx0, ny1 - ny0))
                    replaced.add(matches[0])
            continue
        if any(is_prose(text) for _, text, _ in nearby):
            continue
        recovered.append(window)
        replaced.update(box for box in matches if overlap(box, window) >= 0.31 or box[3] > h * 1.45)
    return recovered + [box for box in boxes if box not in replaced]


def recognize(models: Path, image: Image.Image, *, formula_models: str = 'ensemble', layout_device: str = 'cpu') -> dict:
    models = Path(models)
    inventory = inspect_models_dir(models)
    warnings: list[str] = []

    reader = text_ocr(models, prepare=False)
    lines, text_clipped = read_text(reader, image)
    equations = []

    detector = models / 'formula-detector.onnx'
    mfr = models / 'mfr-1.5'
    use_mfr = inventory.has_mfr_15
    formulanet = models / 'formulanet-onnx'
    use_formulanet = inventory.has_formulanet
    paddle_formula = inventory.paddle_variant
    paddle_checker = None

    handwriting = models / 'htr-joint.onnx'
    use_htr = inventory.has_htr_joint
    htr = HandwrittenLine.cached(handwriting) if use_htr else None
    if htr:
        lines = recover_handwriting(lines, image, equations, htr)

    has_rapid = inventory.has_rapid_latex
    has_detector = detector.is_file()
    has_formulas = use_mfr or use_formulanet or has_rapid

    predictions = {}
    binary = ink(image)
    tables = list(grids(binary))[:6]
    introductions = []
    layout_provider = 'CPUExecutionProvider'

    if has_formulas:
        for box, text, score in lines:
            formula = simple_equation(text) if score >= 0.88 else None
            if formula is not None:
                equations.append((box, formula))

        text_boxes = [
            box
            for box, text, score in lines
            if score >= 0.72 and (is_prose(text) or HEADING.match(text) or CAPITAL_LABEL.fullmatch(text))
        ]
        protected = text_boxes + [box for box, _ in equations]
        gutter = gutters([(*box, None) for box, _, _ in lines], *image.size)
        inline = [
            candidate
            for candidate in inline_formula_windows(binary, lines)
            if not any(overlap(candidate[0], table) >= 0.5 for table, _, _ in tables)
        ]
        whole_lines = list(formula_line_windows(image, binary, tables))
        windows = whole_lines + list(ink_windows(binary, gutter, tables))

        if has_detector:
            boxes, clipped, layout_provider = detect_formulas(detector, image, windows, protected, layout_device)
        else:
            # Fallback window selection when Pix2Text MFD weights are absent
            boxes = []
            for box in whole_lines:
                nearby = [(text, score) for line, text, score in lines if overlap(line, box) >= 0.40]
                words = [word for text, _ in nearby for word in PROSE.findall(text) if len(word) >= 3]
                symbols = any(MATH_MARK.search(text) for text, _ in nearby)
                if len(words) >= 2 and not symbols:
                    continue
                if symbols or not nearby or max((score for _, score in nearby), default=0.0) < 0.82:
                    boxes.append(box)
            clipped = len(boxes) > MAX_FORMULAS
            boxes = boxes[:MAX_FORMULAS]

        if clipped:
            warnings.append('Certaines formules dépassent la limite de traitement par page.')

        boxes = [
            box
            for box in boxes
            if not any(overlap(box, other) >= 0.45 and overlap(other, box) >= 0.70 for other in protected)
            and not any(overlap(box, table) >= 0.5 for table, _, _ in tables)
        ]
        detected = set(boxes)
        if has_detector:
            boxes = reconcile_formula_lines(boxes, whole_lines, lines, protected)

        for crop, line, prefix, score in inline:
            boxes = [
                box
                for box in boxes
                if (overlap(box, line) < 0.45 and overlap(line, box) < 0.52) or overlap(crop, box) < 0.45
            ]
            boxes.append(crop)
            introductions.append((line, crop, prefix, score))

        # Single-crop formula fallback for tight equation crops (e.g. \sqrt{15} crop)
        if not boxes and not tables and max(image.size) <= 720 and len(lines) <= 2 and not any(is_prose(t) for _, t, _ in lines):
            x, y, w, h = cv2.boundingRect(binary)
            if w * h >= 32:
                boxes = [(x, y, w, h)]

        if len(boxes) > MAX_FORMULAS:
            if not clipped:
                warnings.append('Certaines formules dépassent la limite de traitement par page.')
            boxes = boxes[:MAX_FORMULAS]

        if boxes:
            if use_mfr:
                latex_ocr = FormulaRecognition.cached(mfr)
                if use_formulanet and formula_models == 'ensemble':
                    use_paddle = paddle_formula and os.environ.get('NEXORA_USE_PADDLE_REFEREE') == '1'
                    referee = (
                        (lambda: PaddleFormulaNet.cached(models / paddle_formula[0]))
                        if use_paddle
                        else None
                    )
                    paddle_checker = CheckedFormula(
                        latex_ocr,
                        lambda: FormulaNet.cached(formulanet),
                        referee,
                        fast_second=True,
                    )
                    latex_ocr = paddle_checker
            elif use_formulanet:
                latex_ocr = FormulaNet.cached(formulanet)
            else:
                latex_ocr = formula_ocr(models)

            unread = False
            for x, y, w, h in boxes:
                box = (x, y, w, h)
                if box in detected:
                    crop = crop_region(image, box, max(6, h * 0.1))
                else:
                    crop = ImageOps.expand(crop_region(image, box, 0), border=max(5, round(h * 0.065)), fill='white')

                if use_mfr or use_formulanet:
                    prediction = read_formula(latex_ocr, crop)
                    formula = prediction.text
                    predictions[box] = prediction
                else:
                    buffered = io.BytesIO()
                    crop.copy().save(buffered, format='PNG')
                    try:
                        formula, _ = latex_ocr(buffered.getvalue())
                    except ValueError:
                        formula = ''
                    if formula and (MATH_MARK.search(formula) or complete_formula(formula)):
                        compact = re.sub(r'\s+', '', formula)
                        matching = [
                            score
                            for line, text, score in lines
                            if overlap(line, box) >= 0.65 and re.sub(r'\s+', '', text) == compact and score >= 0.88
                        ]
                        from cv_models import FormulaPrediction

                        predictions[box] = FormulaPrediction(
                            formula.strip(),
                            max(matching, default=0.85 if complete_formula(formula) else 0.79),
                        )

                if w * h > image.width * image.height * 0.006 and re.fullmatch(
                    r'\\(?:[ns][ew]|up|down|left|right)arrow', formula or ''
                ):
                    continue
                if not formula or not formula.strip():
                    unread = True
                equations.append((box, formula or ''))

            if use_mfr or use_formulanet:
                equations = repair_formula_regions(equations, predictions, latex_ocr, image)
                equations = harmonize_document_equations(equations, predictions)
            if unread:
                warnings.append('Certaines formules détectées restent à vérifier.')
    else:
        warnings.append('Le modèle de formules est indisponible. Le texte seul a été transcrit.')

    # Mask equation pixels on mixed lines so surrounding prose is transcribed once without formula noise.
    if any(0.10 < overlap(line, box) < 0.70 for line, _, _ in lines for box, _ in equations):
        text_image = image.copy()
        edit = ImageDraw.Draw(text_image)
        for (x, y, w, h), _ in equations:
            edit.rectangle((x, y, x + w, y + h), fill='white')
        lines, masked_clipped = read_text(reader, text_image)
        text_clipped = text_clipped or masked_clipped
        if htr:
            lines = recover_handwriting(lines, text_image, equations, htr)

    if text_clipped:
        warnings.append('Certaines lignes dépassent la limite de traitement par page.')

    line_height = median([box[3] for box, _, _ in lines]) if lines else image.height
    regions = [
        (*box, equation_block(formula, predictions.get(box)))
        for box, formula in equations
        if not any(overlap(box, table) >= 0.5 for table, _, _ in tables)
    ]
    for box, text, score in lines:
        if any(overlap(box, line) >= 0.65 for line, _, _, _ in introductions):
            continue
        if any(overlap(box, eq) >= 0.70 for eq, _ in equations) or any(overlap(box, table) >= 0.70 for table, _, _ in tables):
            continue
        regions.append((*box, block(text_kind(text, box[1], box[3], image.height, line_height), text, score)))

    for (x, y, _, h), crop, prefix, score in introductions:
        prefix_width = crop[0] - x
        if prefix_width > 4:
            calibrated_intro_score = max(float(score), 0.88) if any(eq_box == crop for eq_box, _ in equations) else score
            regions.append((x, y, prefix_width, h, block('TEXT', prefix, calibrated_intro_score)))

    for box, rows, cols in tables:
        data = []
        scores = []
        for y0, y1 in zip(rows, rows[1:]):
            cells = []
            for x0, x1 in zip(cols, cols[1:]):
                cell = (x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6)
                recognized = [(text, score) for rect, text, score in lines if overlap(rect, cell) > 0.75]
                words = [text for text, _ in recognized]
                scores.extend(score for _, score in recognized)
                if not words and min(cell[2:]) > 7:
                    cell_crop = crop_region(image, cell, 0)
                    txts, cell_scores = read_text(reader, cell_crop, use_det=False)
                    words = txts
                    scores.extend(cell_scores)
                cells.append(' '.join(words).replace('|', '¦'))
            data.append(' | '.join(cells))
        regions.append((*box, block('TABLE', '\n'.join(data), min(scores) if scores else None)))

    column_rule = detect_column_rule(binary)
    detected_figures = detect_scientific_figures(
        binary,
        regions,
        tables=[table_box for table_box, _, _ in tables],
        column_rule=column_rule,
    )
    absorbed_indices = {idx for fig in detected_figures for idx in fig.absorbed_indices}
    if absorbed_indices:
        regions = [region for idx, region in enumerate(regions) if idx not in absorbed_indices]
    for fig in detected_figures:
        regions.append((*fig.box, block('FIGURE', fig.label)))

    engines = ['PP-OCRv5 Latin' if inventory.has_ppocr_v5 else 'RapidOCR ONNX Runtime']
    if use_htr:
        engines.append('HTR joint (RIMES)')
    if has_formulas:
        device_name = {'CUDAExecutionProvider': 'CUDA', 'DmlExecutionProvider': 'DirectML'}.get(layout_provider)
        if has_detector:
            engines.append(f'Pix2Text MFD 1.5 ({device_name})' if device_name else 'Pix2Text MFD 1.5')
        if use_mfr:
            engines.append('Pix2Text MFR 1.5')
        if use_formulanet and (not use_mfr or formula_models == 'ensemble'):
            engines.append('OnnxTR FormulaNet')
        if paddle_formula and paddle_checker and paddle_checker.referee and paddle_checker.make_referee:
            engines.append(paddle_formula[1])
        if not use_mfr and not use_formulanet:
            engines.append('RapidLaTeXOCR (CPU)')
    if detected_figures:
        engines.append('CV Curves & Diagrams')

    return {
        'blocks': layout_blocks(
            regions,
            image.size,
            lambda gutter: has_column_rule(binary, gutter),
            column_rule=column_rule,
        ),
        'warnings': warnings,
        'engine': ' / '.join(engines),
    }


def reference_page(image: Image.Image) -> dict:
    def encode(source: Image.Image, quality: int) -> str:
        output = io.BytesIO()
        source.save(output, format='JPEG', quality=quality, optimize=True)
        return base64.b64encode(output.getvalue()).decode('ascii')

    small = image.copy()
    small.thumbnail((400, 400), Image.Resampling.LANCZOS)
    return {
        'number': 1,
        'width': image.width,
        'height': image.height,
        'preview': encode(image, 87),
        'thumbnail': encode(small, 72),
    }


def process_image_bytes(
    source: bytes,
    models: Path,
    *,
    max_side: int = MAX_SIDE,
    preprocess: str = 'standard',
    formula_models: str = 'ensemble',
    layout_device: str = 'cpu',
    vision_image: bool = False,
    profile: bool = False,
) -> dict:
    if not source or len(source) > MAX_BYTES:
        raise ValueError('Invalid image size')
    with Image.open(io.BytesIO(source), formats=('JPEG', 'PNG', 'WEBP')) as image:
        if image.width * image.height > MAX_PIXELS or getattr(image, 'is_animated', False):
            raise ValueError('Unsupported image dimensions or format')
        image = ImageOps.exif_transpose(image)
        image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        rgba = image.convert('RGBA')
        white = Image.new('RGBA', rgba.size, 'white')
        white.alpha_composite(rgba)
        source_page = white.convert('RGB')
        page, transform = source_page, np.eye(3)
        if preprocess == 'standard':
            page, boundary = straighten_page_boundary(page, with_transform=True)
            page, rotation = deskew(page, with_transform=True)
            transform = rotation @ boundary
        prepared = normalize_photo(page) if preprocess == 'standard' else page
        output = recognize(
            models,
            prepared,
            formula_models=formula_models,
            layout_device=layout_device,
        )
        output['pages'] = [reference_page(page)]
        if vision_image:
            vision = prepared.copy()
            side = max(vision.size)
            if side < 1200:
                vision = vision.resize(tuple(max(1, round(value * 1200 / side)) for value in vision.size), Image.Resampling.LANCZOS)
            vision = Image.blend(vision, ImageOps.autocontrast(vision, cutoff=0.3), 0.35)
            pixels = io.BytesIO()
            vision.save(pixels, format='JPEG', quality=96, subsampling=0, optimize=True)
            output['visionImage'] = base64.b64encode(pixels.getvalue()).decode('ascii')
    if profile:
        output['peak_rss_bytes'] = peak_rss_bytes()
        output['processed_to_source'] = (
            np.diag([1 / source_page.width, 1 / source_page.height, 1])
            @ np.linalg.inv(transform)
            @ np.diag([page.width, page.height, 1])
        ).tolist()
    return output


def warmup_models(models: Path, *, formula_models: str = 'ensemble', layout_device: str = 'cpu') -> None:
    """Pre-load ONNX sessions into ModelRegistry so the first page pays zero cold-start latency."""
    models = Path(models)
    inventory = inspect_models_dir(models)
    try:
        text_ocr(models, prepare=False)
    except Exception:
        pass
    if inventory.has_htr_joint:
        try:
            HandwrittenLine.cached(models / 'htr-joint.onnx')
        except Exception:
            pass
    if inventory.has_mfd_15:
        try:
            load_onnx(models / 'formula-detector.onnx', device=layout_device)
        except Exception:
            pass
    if inventory.has_formulanet:
        try:
            FormulaNet.cached(models / 'formulanet-onnx')
        except Exception:
            pass
    if inventory.has_mfr_15 and formula_models in ('ensemble', 'primary'):
        try:
            FormulaRecognition.cached(models / 'mfr-1.5')
        except Exception:
            pass


def serve_loop(args) -> None:
    """Persistent NDJSON worker loop keeping all ONNX models warm in ModelRegistry."""
    if args.warmup:
        warmup_models(args.models, formula_models=args.formula_models, layout_device=args.layout_device)
    sys.stdout.buffer.write(b'{"ready":true}\n')
    sys.stdout.buffer.flush()
    for raw_line in sys.stdin.buffer:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line.decode('utf-8'))
            source = base64.b64decode(req['image_b64'])
            output = process_image_bytes(
                source,
                args.models,
                max_side=int(req.get('max_side', args.max_side)),
                preprocess=str(req.get('preprocess', args.preprocess)),
                formula_models=str(req.get('formula_models', args.formula_models)),
                layout_device=str(req.get('layout_device', args.layout_device)),
                vision_image=bool(req.get('vision_image', args.vision_image)),
                profile=bool(req.get('profile', args.profile)),
            )
            payload = json.dumps({'ok': True, 'result': output}, ensure_ascii=False, allow_nan=False).encode('utf-8')
        except Exception as exc:
            payload = json.dumps({'ok': False, 'error': str(exc)}, ensure_ascii=False).encode('utf-8')
        sys.stdout.buffer.write(payload + b'\n')
        sys.stdout.buffer.flush()


def main():
    cv2.setNumThreads(min(4, max(2, (os.cpu_count() or 4) // 4)))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--models', required=True, type=Path)
    parser.add_argument('--max-side', type=int, default=MAX_SIDE)
    parser.add_argument('--preprocess', choices=('standard', 'raw'), default='standard')
    parser.add_argument('--formula-models', choices=('ensemble', 'primary'), default='ensemble')
    parser.add_argument('--layout-device', choices=('cpu', 'auto'), default='cpu')
    parser.add_argument('--serve', action='store_true')
    parser.add_argument('--warmup', action='store_true')
    parser.add_argument('--profile', action='store_true')
    parser.add_argument('--vision-image', action='store_true')
    parser.add_argument('--prepare-text', action='store_true')
    parser.add_argument('--prepare-formulas', action='store_true')
    parser.add_argument('--prepare-formulanet', action='store_true')
    parser.add_argument('--prepare-paddle-formula', choices=PADDLE_MODEL_NAMES)
    args = parser.parse_args()

    # Automatically upgrade legacy cv-light-models / cv-light environment when sibling cv-models / cv-run exists.
    if args.models.name == 'cv-light-models':
        sibling_models = args.models.parent / 'cv-models'
        if (sibling_models / 'mfr-1.5' / 'model.ready').is_file():
            args.models = sibling_models
    sibling_site = args.models.parent / 'cv-run' / 'Lib' / 'site-packages'
    if sibling_site.is_dir() and str(sibling_site) not in sys.path:
        sys.path.insert(0, str(sibling_site))

    if args.prepare_paddle_formula:
        directory = args.models / args.prepare_paddle_formula
        image = Image.new('RGB', (300, 100), 'white')
        ImageDraw.Draw(image).text((15, 15), '2 + 3 = 5', font_size=54, fill='black')
        formula = PaddleFormulaNet(directory)(image)
        if formula_tokens(formula) != formula_tokens('2+3=5'):
            raise RuntimeError('PP-FormulaNet+ did not pass the inference check')
        (directory / 'model.ready').touch()
        print(formula)
        return

    if args.prepare_formulanet:
        directory = args.models / 'formulanet-onnx'
        image = Image.new('RGB', (300, 100), 'white')
        ImageDraw.Draw(image).text((15, 15), '2 + 3 = 5', font_size=54, fill='black')
        formula, _ = FormulaNet(directory)(image)
        if re.sub(r'\s', '', formula) != '2+3=5':
            raise RuntimeError('FormulaNet did not pass the inference check')
        (directory / 'model.ready').touch()
        print(formula)
        return

    if args.prepare_text:
        image = Image.new('RGB', (660, 150), 'white')
        ImageDraw.Draw(image).text((20, 35), 'Exercice de calcul', font_size=38, fill='black')
        txts, _ = read_text(text_ocr(args.models, prepare=True), image)
        if not txts:
            raise RuntimeError('Text model smoke test failed')
        print(' '.join(txts))
        return

    if args.prepare_formulas:
        image = Image.new('RGB', (400, 140), 'white')
        ImageDraw.Draw(image).text((30, 30), '2 + 3 = 5', font_size=52, fill='black')
        buffered = io.BytesIO()
        image.save(buffered, format='PNG')
        formula, _ = formula_ocr(args.models)(buffered.getvalue())
        if not formula or not formula.strip():
            raise RuntimeError('Formula model smoke test failed')
        print(formula)
        (args.models / 'formulas.ready').touch()
        return

    if not 640 <= args.max_side <= MAX_SIDE:
        parser.error('max side must be between 640 and 2300 pixels')

    if args.serve:
        serve_loop(args)
        return

    source = sys.stdin.buffer.read(MAX_BYTES + 1)
    output = process_image_bytes(
        source,
        args.models,
        max_side=args.max_side,
        preprocess=args.preprocess,
        formula_models=args.formula_models,
        layout_device=args.layout_device,
        vision_image=args.vision_image,
        profile=args.profile,
    )
    sys.stdout.buffer.write(json.dumps(output, ensure_ascii=False, allow_nan=False).encode('utf-8'))


if __name__ == '__main__':
    main()
