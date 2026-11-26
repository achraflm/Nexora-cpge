"""Non-destructive geometry, illumination normalization and shape detection for photographed pages."""

import math
from statistics import median

import cv2
import numpy as np
from PIL import Image


def ink(image):
    gray = cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2GRAY)
    return cv2.adaptiveThreshold(
        cv2.medianBlur(gray, 3), 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV, 35, 14,
    )


def normalize_photo(image):
    """Flatten uneven illumination and camera shadows while preserving thin mathematical strokes."""
    gray = cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2GRAY)
    sample = image.convert('L')
    sample.thumbnail((256, 256), Image.Resampling.BOX)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))
    background = cv2.morphologyEx(np.asarray(sample), cv2.MORPH_CLOSE, kernel)
    background = cv2.GaussianBlur(background, (0, 0), 3)
    if np.percentile(background, 90) - np.percentile(background, 10) < 30:
        return image
    illumination = cv2.resize(background, image.size, interpolation=cv2.INTER_LINEAR)
    flattened = cv2.divide(gray, np.maximum(illumination, 48), scale=255)
    return Image.fromarray(flattened).convert('RGB')


def straighten_page_boundary(image, *, with_transform=False):
    """Rectify a bright sheet when a complete quadrilateral contrasts with its surroundings."""
    sample = image.convert('L')
    sample.thumbnail((700, 700), Image.Resampling.BOX)
    gray = np.asarray(sample)
    height, width = gray.shape
    edge = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 45, 120)
    edge = cv2.morphologyEx(edge, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    contours, _ = cv2.findContours(edge, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for contour in sorted(contours, key=cv2.contourArea, reverse=True)[:4]:
        if not .50 * width * height <= cv2.contourArea(contour) <= .97 * width * height:
            continue
        polygon = cv2.approxPolyDP(contour, .02 * cv2.arcLength(contour, True), True)
        if len(polygon) != 4 or not cv2.isContourConvex(polygon):
            continue
        points = polygon.reshape(4, 2)
        if np.any(points < 4) or np.any(points >= [width-4, height-4]):
            continue
        mask = np.zeros_like(gray)
        cv2.fillConvexPoly(mask, points, 1)
        outside = gray[cv2.dilate(mask, np.ones((7, 7), np.uint8)) == 0]
        if not outside.size or np.median(gray[mask != 0]) - float(np.median(outside)) < 30:
            continue
        # Order the corners clockwise from the upper-left corner.
        total = points.sum(axis=1)
        difference = points[:, 1] - points[:, 0]
        order = [total.argmin(), difference.argmin(), total.argmax(), difference.argmax()]
        if len(set(order)) != 4:
            continue
        corners = (points[order] * [image.width/width, image.height/height]).astype(np.float32)
        tl, tr, br, bl = corners
        w = round(max(np.linalg.norm(tr-tl), np.linalg.norm(br-bl)))
        h = round(max(np.linalg.norm(bl-tl), np.linalg.norm(br-tr)))
        if min(w, h) < 50 or max(w, h) > max(image.size):
            continue
        target = np.float32([(0, 0), (w-1, 0), (w-1, h-1), (0, h-1)])
        matrix = cv2.getPerspectiveTransform(corners, target)
        pixels = cv2.warpPerspective(np.asarray(image), matrix, (w, h), borderValue=(255, 255, 255))
        page = Image.fromarray(pixels)
        return (page, matrix) if with_transform else page
    return (image, np.eye(3)) if with_transform else image


def deskew_angle(image):
    sample = image.copy()
    sample.thumbnail((900, 900), Image.Resampling.BOX)
    edges = ink(sample)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, 55, minLineLength=max(35, sample.width // 7), maxLineGap=14)
    if lines is None:
        return 0
    angles = []
    for x, y, end_x, end_y in lines[:, 0]:
        angle = math.degrees(math.atan2(int(end_y) - int(y), int(end_x) - int(x)))
        if abs(angle) <= 10:
            angles.append(angle)
    if len(angles) < 3:
        return 0
    angle = median(angles)
    if abs(angle) < .5 or sum(abs(a - angle) < 1.5 for a in angles) < .7 * len(angles):
        return 0
    return angle


def deskew(image, *, with_transform=False):
    angle = deskew_angle(image)
    page = image.rotate(angle, Image.Resampling.BICUBIC, fillcolor='white') if angle else image
    if not with_transform:
        return page
    rotation = cv2.getRotationMatrix2D((image.width/2, image.height/2), angle, 1)
    return page, np.vstack([rotation, [0, 0, 1]])


def line_mask(binary, horizontal, length):
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (length, 1) if horizontal else (1, length))
    return cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)


def bands(signal, cutoff):
    coords = np.flatnonzero(signal >= cutoff)
    if not coords.size:
        return []
    return [int(np.mean(run)) for run in np.split(coords, np.where(np.diff(coords) > 2)[0] + 1)]


def grids(binary):
    height, width = binary.shape
    horizontal = line_mask(binary, True, max(24, width // 18))
    vertical = line_mask(binary, False, max(24, height // 24))
    grid = cv2.dilate(horizontal | vertical, np.ones((5, 5), np.uint8))
    contours, _ = cv2.findContours(grid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for x, y, w, h in sorted(map(cv2.boundingRect, contours), key=lambda box: box[1]):
        if w < width * .13 or h < height * .04:
            continue
        rows = bands(np.count_nonzero(horizontal[y:y+h, x:x+w], axis=1), w * .64)
        cols = bands(np.count_nonzero(vertical[y:y+h, x:x+w], axis=0), h * .64)
        if 3 <= len(rows) <= 9 and 3 <= len(cols) <= 8 and (len(rows)-1)*(len(cols)-1) <= 36:
            yield (x, y, w, h), [y + r for r in rows], [x + c for c in cols]


def ink_windows(binary, gutter, tables):
    height, width = binary.shape
    signal = binary.copy()
    signal[line_mask(signal, False, max(35, height // 5)) != 0] = 0
    for (x, y, w, h), _, _ in tables:
        signal[y:y+h, x:x+w] = 0
    split = round(gutter) if gutter else None
    strips = [(0, width)] if split is None else [(0, split), (split, width)]
    for left, right in strips:
        strip = signal[:, left:right]
        rows = np.flatnonzero(np.count_nonzero(strip, axis=1) >= 3)
        if not rows.size:
            continue
        for band in np.split(rows, np.where(np.diff(rows) > max(12, height * .014))[0] + 1):
            top, bottom = int(band[0]), int(band[-1]) + 1
            x, y, w, h = cv2.boundingRect(strip[top:bottom].copy())
            if w >= width * .045 and height * .012 <= h <= height * .32:
                yield left + x, top + y, w, h


def formula_line_windows(image, binary, tables):
    """Locate whole lines of ink without a camera border or a handwritten column rule."""
    height, width = binary.shape
    rgb = np.asarray(image, dtype=np.int16)
    # Light highlighter marks can join adjacent rows or extend a formula's crop.
    highlight = (rgb.min(axis=2) > 85) & (rgb.max(axis=2) - rgb.min(axis=2) > 45)
    signal = binary.copy()
    signal[highlight] = 0
    count, labels, stats, _ = cv2.connectedComponentsWithStats(signal)
    keep = np.ones(count, dtype=bool)
    keep[0] = False
    rules = []
    for index, (x, y, w, h, area) in enumerate(stats[1:], 1):
        border = (x <= 2 or x + w >= width - 2 or y <= 2 or y + h >= height - 2) and (
            w >= width * .45 or h >= height * .45
        )
        rule = w <= width * .018 and h >= height * .17 and width * .25 <= x <= width * .75
        keep[index] = not (border or rule or area < max(4, width * height * .000006))
        if rule and not border:
            rules.append((x, y, w, h))
    signal = keep[labels].astype(np.uint8)
    for (x, y, w, h), _, _ in tables:
        signal[y:y+h, x:x+w] = 0

    segments = [(0, width, 0, height)]
    if rules:
        x, y, w, h = max(rules, key=lambda box: box[3])
        start, end = max(0, y - height * .025), min(height, y+h)
        segments = [(0, width, 0, start), (0, x, start, end), (x+w, width, start, end), (0, width, end, height)]
    for left, right, start_y, end_y in segments:
        strip = signal[:, left:right]
        rows = np.flatnonzero(np.count_nonzero(strip, axis=1) >= 3)
        if not rows.size:
            continue
        for band in np.split(rows, np.where(np.diff(rows) > max(4, height * .005))[0] + 1):
            start, end = int(band[0]), int(band[-1]) + 1
            if not start_y <= (start + end) / 2 < end_y:
                continue
            columns = np.flatnonzero(np.any(strip[start:end], axis=0))
            for group in np.split(columns, np.where(np.diff(columns) > max(32, (end-start)*.80))[0] + 1):
                a, b = int(group[0]), int(group[-1]) + 1
                x, y, w, h = cv2.boundingRect(strip[start:end, a:b].copy())
                if w >= width * .045 and height * .012 <= h <= height * .28:
                    yield (left+a+x, start+y, w, h)


def detect_column_rule(binary):
    """Detect a vertical column divider rule and return (gutter_x, y_start, y_end) if present."""
    height, width = binary.shape
    count, _, stats, _ = cv2.connectedComponentsWithStats(binary)
    rules = []
    for x, y, w, h, area in stats[1:]:
        border = (x <= 2 or x + w >= width - 2 or y <= 2 or y + h >= height - 2) and (
            w >= width * .45 or h >= height * .45
        )
        rule = w <= width * .022 and h >= height * .17 and width * .25 <= x <= width * .75
        if rule and not border and area >= max(4, width * height * .000006):
            rules.append((x, y, w, h))
    if not rules:
        return None
    x, y, w, h = max(rules, key=lambda box: box[3])
    return (float(x + w / 2), float(y), float(y + h))


def has_column_rule(binary, gutter):
    height, width = binary.shape
    gap = max(4, round(width * .025))
    lo, hi = max(0, round(gutter)-gap), min(width, round(gutter)+gap)
    vertical = line_mask(binary[:, lo:hi], False, max(28, round(height * .30)))
    return bool(np.count_nonzero(vertical, axis=0).max() >= height * .30)


def figure_boxes(binary, occupied):
    height, width = binary.shape
    residual = binary.copy()
    for x, y, w, h in occupied:
        cv2.rectangle(residual, (max(0, int(x)-8), max(0, int(y)-8)), (int(x+w)+8, int(y+h)+8), 0, -1)
    contours, _ = cv2.findContours(cv2.dilate(residual, np.ones((9, 9), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for x, y, w, h in sorted(map(cv2.boundingRect, contours), key=lambda box: box[1]):
        if width * .12 <= w <= width * .75 and height * .065 <= h <= height * .62:
            density = np.count_nonzero(residual[y:y+h, x:x+w]) / (w*h)
            if .016 <= density <= .60:
                yield x, y, w, h
