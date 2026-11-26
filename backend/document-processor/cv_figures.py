"""Scientific figure, curve/graph, and predefined physics-diagram detector & classifier.

Detects curves, Cartesian graphs, electrical circuits, optical diagrams, mechanical
force diagrams, SII control block diagrams, and geometric figures from binarized
document ink masks without requiring heavy external VLMs.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from typing import Iterable

import cv2
import numpy as np


@dataclass(frozen=True)
class DetectedFigure:
    box: tuple[int, int, int, int]
    kind: str
    label: str
    absorbed_indices: tuple[int, ...] = ()
    confidence: float = 0.90


_AXIS_HINT_RE = re.compile(
    r'^(?:[xyztfguvwi]|0|O|f\(x\)|y\(x\)|u\(t\)|i\(t\)|s\(t\)|e\(t\)|dB|Hz|rad|ms|s|t\s*\(.*\)|\\omega|ω|φ|ϕ|G_\{?dB\}?)$',
    re.IGNORECASE,
)
_ELECTRIC_RE = re.compile(
    r'\b(?:RLC|RC|RL|LC|AOP|Vcc|GND|k\\Omega|\\Omega|Ω|mA|mV|µF|uF|mH|u_[cCrRlL]|i_[0-9a-zA-Z]|U_[0-9a-zA-Z]|R_[0-9]|C_[0-9]|L_[0-9]|E_?[0-9]?)\b'
    r'|^[RLCEGiIuU][0-9\'_]?$',
)
_OPTICS_RE = re.compile(
    r'\b(?:lentille|miroir|foyer|objet|image|prisme|rayon|dioptre|F\'|A\'|B\'|O_?[12]?|n_?[12]|i_?[12])\b'
    r'|^(?:F|F\'|O|A|B|A\'|B\'|L_?[12]?|S)$',
)
_MECHANICS_RE = re.compile(
    r'(?:\\vec\s*\{?[PRTFvgaun]\}?|\\overrightarrow|poulie|ressort|pendule|plan\s+inclin|frottement|m\s*g|k\s*\(|l_0|u_r|u_\\theta)'
    r'|^(?:m|g|k|P|R|T|F|N|G|α|θ|\\alpha|\\theta)$',
    re.IGNORECASE,
)
_SII_BLOCK_RE = re.compile(
    r'(?:H\s*\(p\)|G\s*\(p\)|C\s*\(p\)|K\s*/|E\s*\(p\)|S\s*\(p\)|F\s*\(p\)|\\varepsilon\s*\(p\)|ε\s*\(p\)|FTBO|FTBF|asservissement|correcteur|capteur)',
    re.IGNORECASE,
)
_GEOMETRY_RE = re.compile(
    r'\b(?:triangle|cercle|angle|rayon|diam[èe]tre|droite|segment|vecteur|plan|rep[èe]re)\b',
    re.IGNORECASE,
)
_CAPTION_RE = re.compile(
    r'^(?:fig(?:ure)?\.?|sch[ée]ma|graphe|graphique|courbe|circuit|diagramme)\b',
    re.IGNORECASE,
)
_PROSE_WORD_RE = re.compile(r"[^\W\d_]{3,}")


def _box_overlap(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    ix = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
    iy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
    area = max(1.0, aw * ah)
    return (ix * iy) / area


def _is_short_diagram_label(kind: str, text: str, box: tuple[float, float, float, float], page_w: int, page_h: int) -> bool:
    """True when a detected text/equation region is likely an inline axis/diagram label rather than prose."""
    clean = (text or '').strip()
    if not clean:
        return True
    _, _, w, h = box
    if w > page_w * 0.28 or h > page_h * 0.10:
        return False
    words = _PROSE_WORD_RE.findall(clean)
    if len(words) >= 3:
        return False
    if len(clean) <= 18:
        return True
    if kind == 'EQUATION' and len(clean) <= 28 and '=' not in clean:
        return True
    return False


def _line_mask(binary: np.ndarray, horizontal: bool, length: int) -> np.ndarray:
    size = (max(3, length), 1) if horizontal else (1, max(3, length))
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, size)
    return cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)


def _analyze_geometry(crop_bin: np.ndarray) -> dict[str, float | int | bool]:
    """Extract structural geometry cues from a candidate binary figure crop."""
    h, w = crop_bin.shape
    if h < 16 or w < 16:
        return {
            'has_axes': False,
            'has_curve': False,
            'closed_loops': 0,
            'rectangles': 0,
            'circles': 0,
            'oblique_lines': 0,
            'long_h_lines': 0,
            'long_v_lines': 0,
            'max_arc_ratio': 0.0,
            'ink_density': 0.0,
        }

    ink_density = float(np.count_nonzero(crop_bin)) / float(h * w)
    h_mask = _line_mask(crop_bin, True, max(18, int(w * 0.22)))
    v_mask = _line_mask(crop_bin, False, max(18, int(h * 0.22)))

    # Count distinct long horizontal and vertical segments
    h_contours, _ = cv2.findContours(cv2.dilate(h_mask, np.ones((3, 5), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    v_contours, _ = cv2.findContours(cv2.dilate(v_mask, np.ones((5, 3), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    long_h = [cv2.boundingRect(c) for c in h_contours if cv2.boundingRect(c)[2] >= w * 0.30]
    long_v = [cv2.boundingRect(c) for c in v_contours if cv2.boundingRect(c)[3] >= h * 0.30]

    # Check whether any long horizontal & vertical lines intersect or form an L/T/+ axis frame
    has_axes = False
    axis_intersections = 0
    for hx, hy, hw, hh in long_h:
        hy_mid = hy + hh / 2.0
        for vx, vy, vw, vh in long_v:
            vx_mid = vx + vw / 2.0
            near_x = (hx - w * 0.08) <= vx_mid <= (hx + hw + w * 0.08)
            near_y = (vy - h * 0.08) <= hy_mid <= (vy + vh + h * 0.08)
            if near_x and near_y:
                axis_intersections += 1
                has_axes = True

    # Non-axis residual ink for detecting curves, circles, diagonals
    axes_combined = cv2.dilate(cv2.bitwise_or(h_mask, v_mask), np.ones((5, 5), np.uint8))
    non_axis = cv2.bitwise_and(crop_bin, cv2.bitwise_not(axes_combined))
    non_axis_contours, _ = cv2.findContours(
        cv2.dilate(non_axis, np.ones((3, 3), np.uint8)),
        cv2.RETR_EXTERNAL,
        cv2.CHAIN_APPROX_NONE,
    )

    max_arc_ratio = 0.0
    curved_strokes = 0
    for cnt in non_axis_contours:
        arc = cv2.arcLength(cnt, False)
        bx, by, bw, bh = cv2.boundingRect(cnt)
        diag = math.hypot(bw, bh)
        ratio = arc / max(1.0, float(max(w, h)))
        if ratio > max_arc_ratio:
            max_arc_ratio = ratio
        if diag >= max(w, h) * 0.22 and bw >= w * 0.14 and bh >= h * 0.12:
            # Poly-approximation with moderate epsilon: curves require >= 4 vertices
            approx = cv2.approxPolyDP(cnt, 0.025 * arc, False)
            if len(approx) >= 4:
                curved_strokes += 1

    # Detect closed loops, rectangles, circles using contour hierarchy on slightly closed mask
    closed_bin = cv2.morphologyEx(crop_bin, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    contours, hierarchy = cv2.findContours(closed_bin, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    closed_loops = 0
    rectangles = 0
    circles = 0
    if hierarchy is not None:
        hier = hierarchy[0]
        for idx, cnt in enumerate(contours):
            area = cv2.contourArea(cnt)
            if area < (w * h) * 0.012 or area > (w * h) * 0.92:
                continue
            perim = cv2.arcLength(cnt, True)
            if perim <= 0:
                continue
            # Interior hole or closed outline
            is_hole = hier[idx][3] != -1
            circularity = (4.0 * math.pi * area) / (perim * perim)
            approx = cv2.approxPolyDP(cnt, 0.03 * perim, True)
            if is_hole:
                closed_loops += 1
            if len(approx) == 4 and cv2.isContourConvex(approx):
                bx, by, bw, bh = cv2.boundingRect(approx)
                fill = area / max(1.0, float(bw * bh))
                if fill >= 0.72 and bw >= 12 and bh >= 10:
                    rectangles += 1
            elif circularity >= 0.72 and len(approx) >= 6:
                circles += 1

    # Detect oblique line segments (rays in optics, force vectors in mechanics)
    oblique_lines = 0
    edges = cv2.Canny(crop_bin, 50, 150)
    raw_lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=np.pi / 180.0,
        threshold=max(18, int(min(w, h) * 0.14)),
        minLineLength=max(16, int(min(w, h) * 0.18)),
        maxLineGap=8,
    )
    if raw_lines is not None:
        for seg in raw_lines[:, 0]:
            x1, y1, x2, y2 = int(seg[0]), int(seg[1]), int(seg[2]), int(seg[3])
            angle = abs(math.degrees(math.atan2(y2 - y1, x2 - x1)))
            if 12.0 <= angle <= 78.0 or 102.0 <= angle <= 168.0:
                oblique_lines += 1

    has_curve = curved_strokes >= 1 or (has_axes and max_arc_ratio >= 0.45)
    return {
        'has_axes': has_axes,
        'axis_intersections': axis_intersections,
        'has_curve': has_curve,
        'curved_strokes': curved_strokes,
        'closed_loops': closed_loops,
        'rectangles': rectangles,
        'circles': circles,
        'oblique_lines': oblique_lines,
        'long_h_lines': len(long_h),
        'long_v_lines': len(long_v),
        'max_arc_ratio': max_arc_ratio,
        'ink_density': ink_density,
    }


def classify_scientific_figure(crop_bin: np.ndarray, labels: Iterable[str], caption: str = '') -> tuple[str, str]:
    """Classify a detected figure crop into a scientific type and human-readable caption."""
    geom = _analyze_geometry(crop_bin)
    clean_labels = [lbl.strip() for lbl in labels if lbl and lbl.strip()]
    joined = ' '.join(clean_labels + ([caption] if caption else []))

    scores: dict[str, float] = {
        'GRAPH': 0.0,
        'ELECTRIC': 0.0,
        'OPTICS': 0.0,
        'MECHANICS': 0.0,
        'SII_BLOCK': 0.0,
        'GEOMETRY': 0.0,
    }

    # 1. Curves & Cartesian Graphs
    if geom['has_axes'] and geom['has_curve']:
        scores['GRAPH'] += 4.5
    elif geom['has_axes'] and geom['long_h_lines'] <= 2 and geom['long_v_lines'] <= 2 and geom['rectangles'] == 0:
        scores['GRAPH'] += 2.6
    elif geom['has_curve'] and geom['max_arc_ratio'] >= 0.85 and geom['closed_loops'] == 0:
        scores['GRAPH'] += 2.2
    axis_tokens = [tok for tok in clean_labels if _AXIS_HINT_RE.match(tok)]
    if axis_tokens:
        scores['GRAPH'] += min(2.4, 0.8 * len(axis_tokens))
    if re.search(r'\b(?:graphe|courbe|bode|spectre|rep[èe]re|asymptote|fonction)\b', joined, re.IGNORECASE):
        scores['GRAPH'] += 3.0

    # 2. Predefined Physics — Electrical Circuits
    elec_hits = sum(1 for tok in clean_labels if _ELECTRIC_RE.search(tok))
    if geom['closed_loops'] >= 1 and geom['long_h_lines'] >= 2 and geom['long_v_lines'] >= 2:
        scores['ELECTRIC'] += 2.4
    if geom['rectangles'] >= 1 and geom['closed_loops'] >= 1:
        scores['ELECTRIC'] += 1.4
    if geom['circles'] >= 1 and geom['closed_loops'] >= 1:
        scores['ELECTRIC'] += 1.2
    if elec_hits >= 2:
        scores['ELECTRIC'] += min(4.2, 1.3 * elec_hits)
    elif elec_hits == 1:
        scores['ELECTRIC'] += 1.0
    if re.search(r'\b(?:circuit|dip[ôo]le|maille|g[ée]n[ée]rateur|condensateur|bobine|r[ée]sistance|rlc)\b', joined, re.IGNORECASE):
        scores['ELECTRIC'] += 3.5

    # 3. Predefined Physics — Geometric Optics
    opt_hits = sum(1 for tok in clean_labels if _OPTICS_RE.search(tok))
    if geom['long_h_lines'] >= 1 and geom['long_v_lines'] >= 1 and geom['oblique_lines'] >= 2:
        scores['OPTICS'] += 2.6
    if opt_hits >= 2:
        scores['OPTICS'] += min(4.2, 1.3 * opt_hits)
    if re.search(r'\b(?:lentille|optique|miroir|foyer|rayon|prisme|dioptre)\b', joined, re.IGNORECASE):
        scores['OPTICS'] += 3.5

    # 4. Predefined Physics — Mechanics / Forces
    mech_hits = sum(1 for tok in clean_labels if _MECHANICS_RE.search(tok))
    if geom['oblique_lines'] >= 1 and (geom['rectangles'] >= 1 or geom['circles'] >= 1):
        scores['MECHANICS'] += 1.8
    if mech_hits >= 2:
        scores['MECHANICS'] += min(4.2, 1.3 * mech_hits)
    if re.search(r'\b(?:m[ée]canique|force|poids|ressort|pendule|poulie|plan\s+inclin[ée]|bilan)\b', joined, re.IGNORECASE):
        scores['MECHANICS'] += 3.5

    # 5. Predefined Engineering — SII Block Diagrams
    sii_hits = sum(1 for tok in clean_labels if _SII_BLOCK_RE.search(tok))
    if geom['rectangles'] >= 1 and (geom['long_h_lines'] >= 2 or geom['closed_loops'] >= 1):
        scores['SII_BLOCK'] += 1.6
    if sii_hits >= 1:
        scores['SII_BLOCK'] += min(4.5, 2.2 * sii_hits)
    if re.search(r'\b(?:sch[ée]ma[- ]?bloc|asservissement|boucle\s+ferm[ée]e|transfert|ftbo|ftbf)\b', joined, re.IGNORECASE):
        scores['SII_BLOCK'] += 3.5

    # 6. Geometric Figures
    if (geom['circles'] >= 1 or geom['oblique_lines'] >= 2) and not geom['has_axes'] and geom['closed_loops'] >= 1:
        scores['GEOMETRY'] += 1.8
    if _GEOMETRY_RE.search(joined):
        scores['GEOMETRY'] += 3.0

    best_kind, best_score = max(scores.items(), key=lambda item: item[1])
    if best_score < 2.1:
        best_kind = 'FIGURE'

    titles = {
        'GRAPH': 'Courbe / Graphe',
        'ELECTRIC': 'Schéma physique — Circuit électrique',
        'OPTICS': 'Schéma physique — Optique géométrique',
        'MECHANICS': 'Schéma physique — Mécanique',
        'SII_BLOCK': 'Schéma-bloc — Sciences industrielles',
        'GEOMETRY': 'Figure géométrique',
        'FIGURE': 'Schéma / Figure',
    }
    base_title = titles[best_kind]

    if caption and caption.strip():
        clean_cap = caption.strip()
        if best_kind == 'FIGURE' or any(word in clean_cap.lower() for word in ('courbe', 'graphe', 'circuit', 'optique', 'mécanique', 'bloc')):
            return best_kind, clean_cap
        return best_kind, f'{clean_cap} ({base_title})'

    # Summarize up to 4 concise detected symbols/axes when no explicit caption exists
    unique_hints: list[str] = []
    for tok in clean_labels:
        t = re.sub(r'\s+', ' ', tok).strip(' .,:;')
        if 1 <= len(t) <= 12 and t not in unique_hints:
            unique_hints.append(t)
        if len(unique_hints) >= 4:
            break
    if unique_hints and best_kind in ('GRAPH', 'ELECTRIC', 'OPTICS', 'MECHANICS', 'SII_BLOCK'):
        return best_kind, f'{base_title} ({", ".join(unique_hints)})'
    return best_kind, base_title


def detect_scientific_figures(
    binary: np.ndarray,
    regions: list[tuple[float, float, float, float, dict]],
    tables: list[tuple[int, int, int, int]] | None = None,
    column_rule: tuple[float, float, float] | None = None,
) -> list[DetectedFigure]:
    """Detect curves, graphs, physics schemas, and figures while preserving short internal labels."""
    height, width = binary.shape
    if height < 40 or width < 40:
        return []

    residual = binary.copy()

    # Mask out already-detected tables and the vertical column separator rule
    for tx, ty, tw, th in tables or ():
        cv2.rectangle(residual, (max(0, int(tx) - 8), max(0, int(ty) - 8)), (int(tx + tw) + 8, int(ty + th) + 8), 0, -1)
    if column_rule is not None:
        cx, y0, y1 = column_rule
        cv2.rectangle(residual, (max(0, int(cx) - 8), max(0, int(y0) - 4)), (min(width, int(cx) + 8), min(height, int(y1) + 4)), 0, -1)

    # Erase ONLY multi-word prose sentences and full display equations, keeping short diagram labels intact!
    short_label_indices: list[int] = []
    protected_boxes: list[tuple[float, float, float, float]] = []
    for idx, (rx, ry, rw, rh, payload) in enumerate(regions):
        kind = str(payload.get('kind', ''))
        text = str(payload.get('text', ''))
        if kind == 'TABLE':
            cv2.rectangle(residual, (max(0, int(rx) - 8), max(0, int(ry) - 8)), (int(rx + rw) + 8, int(ry + rh) + 8), 0, -1)
            protected_boxes.append((rx, ry, rw, rh))
            continue
        if _is_short_diagram_label(kind, text, (rx, ry, rw, rh), width, height):
            short_label_indices.append(idx)
        else:
            cv2.rectangle(residual, (max(0, int(rx) - 6), max(0, int(ry) - 6)), (int(rx + rw) + 6, int(ry + rh) + 6), 0, -1)
            protected_boxes.append((rx, ry, rw, rh))

    # Extract connected graphical primitives (strokes larger than typical text characters)
    num_labels, cc_labels, stats, _ = cv2.connectedComponentsWithStats(residual, connectivity=8)
    graphic_mask = np.zeros_like(residual)
    min_stroke_span = max(24, int(min(width, height) * 0.032))
    for label_id in range(1, num_labels):
        cx, cy, cw, ch, area = stats[label_id]
        # Ignore full-page scanner frames/borders
        if cw >= width * 0.96 and ch >= height * 0.96:
            continue
        if area < 18:
            continue
        if max(cw, ch) >= min_stroke_span or area >= max(180, int(width * height * 0.00045)):
            graphic_mask[cc_labels == label_id] = 255

    if not np.any(graphic_mask):
        return []

    # Group nearby graphical strokes into coherent diagram bounding boxes
    dilate_k = max(11, min(25, int(min(width, height) * 0.018) | 1))
    grouped = cv2.dilate(graphic_mask, np.ones((dilate_k, dilate_k), np.uint8))
    contours, _ = cv2.findContours(grouped, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    results: list[DetectedFigure] = []
    for cnt in contours:
        x, y, w, h = cv2.boundingRect(cnt)
        # Accept figures from 10% to 92% width and 6% to 70% height (wide graphs & Bode plots included!)
        if not (width * 0.10 <= w <= width * 0.92 and height * 0.06 <= h <= height * 0.72):
            continue
        # Reject thin horizontal decorative rules / underlines
        if h < max(26, int(height * 0.04)) or (w / max(1, h) > 10.0) or (h / max(1, w) > 10.0):
            continue

        crop_bin = residual[y:y + h, x:x + w]
        density = float(np.count_nonzero(crop_bin)) / float(max(1, w * h))
        # Graphs with thin axes/curves can have density as low as 0.006
        if not (0.005 <= density <= 0.62):
            continue

        # Must not significantly overlap protected prose/table blocks
        if any(_box_overlap((x, y, w, h), pbox) >= 0.45 for pbox in protected_boxes):
            continue

        # Expand box slightly to absorb short labels sitting right next to axes/components
        pad_x = max(8, int(w * 0.06))
        pad_y = max(8, int(h * 0.08))
        ex0, ey0 = max(0, x - pad_x), max(0, y - pad_y)
        ex1, ey1 = min(width, x + w + pad_x), min(height, y + h + pad_y)
        expanded = (ex0, ey0, ex1 - ex0, ey1 - ey0)

        absorbed: list[int] = []
        absorbed_texts: list[str] = []
        bx0, by0, bx1, by1 = x, y, x + w, y + h
        for idx in short_label_indices:
            rx, ry, rw, rh, payload = regions[idx]
            if _box_overlap((rx, ry, rw, rh), expanded) >= 0.65:
                absorbed.append(idx)
                absorbed_texts.append(str(payload.get('text', '')))
                bx0 = min(bx0, max(0, int(rx) - 4))
                by0 = min(by0, max(0, int(ry) - 4))
                bx1 = max(bx1, min(width, int(rx + rw) + 4))
                by1 = max(by1, min(height, int(ry + rh) + 4))

        final_box = (bx0, by0, bx1 - bx0, by1 - by0)
        final_crop = binary[by0:by1, bx0:bx1]
        geom = _analyze_geometry(final_crop)

        # Require genuine graphical structure (axes, curve, closed loop, rectangles/circles, or strong oblique rays)
        has_structure = bool(
            geom['has_axes']
            or geom['has_curve']
            or geom['closed_loops'] >= 1
            or geom['rectangles'] >= 1
            or geom['circles'] >= 1
            or geom['oblique_lines'] >= 2
            or (geom['long_h_lines'] >= 1 and geom['long_v_lines'] >= 1)
            or (0.016 <= density <= 0.55 and max(final_box[2], final_box[3]) >= min(width, height) * 0.16)
        )
        if not has_structure:
            continue

        # Check for an explicit caption block immediately below the figure
        caption_text = ''
        for idx, (rx, ry, rw, rh, payload) in enumerate(regions):
            if idx in absorbed:
                continue
            txt = str(payload.get('text', '')).strip()
            if (
                _CAPTION_RE.match(txt)
                and 0 <= ry - by1 < height * 0.085
                and bx0 < rx + rw
                and rx < bx1
            ):
                caption_text = txt
                absorbed.append(idx)
                break

        fig_kind, fig_label = classify_scientific_figure(final_crop, absorbed_texts, caption=caption_text)
        results.append(
            DetectedFigure(
                box=final_box,
                kind=fig_kind,
                label=fig_label,
                absorbed_indices=tuple(sorted(set(absorbed))),
                confidence=0.92 if fig_kind != 'FIGURE' else 0.85,
            )
        )

    results.sort(key=lambda item: (item.box[1], item.box[0]))
    return results[:16]
