"""Page-relative geometry and reading order for native recognition blocks."""

import re
from statistics import median


def bounds(box, size):
    x, y, w, h = box
    width, height = size
    x0, y0 = max(0, min(x, width)), max(0, min(y, height))
    x1, y1 = min(x + w, width), min(y + h, height)
    if x1 - x0 < width * .001 or y1 - y0 < height * .001:
        return None
    return {"x": x0 / width, "y": y0 / height, "w": (x1 - x0) / width, "h": (y1 - y0) / height}


def center(region):
    return region[1] + region[3] / 2


def overlap(box, other):
    x, y, w, h = box
    a, b, c, d = other
    width = max(0, min(x + w, a + c) - max(x, a))
    height = max(0, min(y + h, b + d) - max(y, b))
    return width * height / (w * h)


def limit_region_pairs(equations):
    for lower, lower_text in equations:
        if not re.search(r'\\(?:to|rightarrow)\b', lower_text) or re.search(r'[=_]', lower_text):
            continue
        lower_x, lower_y, lower_w, lower_h = lower
        candidates = []
        for upper, upper_text in equations:
            x, y, w, h = upper
            gap = lower_y - y - h
            if '=' not in upper_text or lower_w > .53 * w or lower_h > .72 * h:
                continue
            if -.25 * h <= gap <= min(.38 * h, .07 * w) and x - .1 * w <= lower_x <= x + .45 * w:
                candidates.append((abs(gap), upper))
        if candidates:
            upper = min(candidates)[1]
            x, y = min(upper[0], lower_x), upper[1]
            yield upper, lower, (x, y, max(upper[0] + upper[2], lower_x + lower_w) - x, lower_y + lower_h - y)


def _is_centered_label(region, width):
    x, _, w, _, block = region
    if not isinstance(block, dict):
        return False
    cx = x + w / 2
    straddles_center = x < width * .485 and x + w > width * .515
    return (
        block.get("kind") == "TITLE"
        or (straddles_center and width * .42 <= cx <= width * .58 and w <= width * .32 and block.get("kind") != "EQUATION")
    )


def gutters(regions, width, height):
    candidates = []
    pool = [r for r in regions if not _is_centered_label(r, width)]
    for percent in range(28, 73, 2):
        x, margin = width * percent / 100, width * .018
        left = [r for r in pool if r[0] + r[2] <= x - margin]
        right = [r for r in pool if r[0] >= x + margin]
        if min(len(left), len(right)) < 2:
            continue
        left_y, right_y = sorted(map(center, left)), sorted(map(center, right))
        start, end = max(left_y[0], right_y[0]), min(left_y[-1], right_y[-1])
        if end - start < max(height * .025, .25 * min(left_y[-1] - left_y[0], right_y[-1] - right_y[0])):
            continue
        if median(r[0] for r in right) - median(r[0] for r in left) < width * .26:
            continue
        score = (min(len(left), len(right)), len(left) + len(right), -abs(percent - 50))
        candidates.append((score, x))
    return max(candidates)[1] if candidates else None


def _two_column_vertical_band(regions, gutter, width, height, column_rule=None):
    if column_rule is not None:
        _, y0, y1 = column_rule
        return max(0.0, y0 - height * .005), min(float(height), y1 + height * .005)
    margin = width * .012
    pool = [r for r in regions if not _is_centered_label(r, width)]
    left = [r for r in pool if r[0] + r[2] <= gutter + margin]
    right = [r for r in pool if r[0] >= gutter - margin]
    if not left or not right:
        return 0.0, float(height)
    r_min = min(r[1] for r in right) - height * .045
    r_max = max(r[1] + r[3] for r in right) + height * .045
    paired_left = [r for r in left if r_min <= center(r) <= r_max]
    if not paired_left:
        return 0.0, float(height)
    l_min = min(r[1] for r in paired_left) - height * .045
    l_max = max(r[1] + r[3] for r in paired_left) + height * .045
    paired_right = [r for r in right if l_min <= center(r) <= l_max]
    if not paired_right:
        return 0.0, float(height)
    y0 = min(min(r[1] for r in paired_left), min(r[1] for r in paired_right)) - height * .02
    y1 = max(max(r[1] + r[3] for r in paired_left), max(r[1] + r[3] for r in paired_right)) + height * .02
    return max(0.0, y0), min(float(height), y1)


def row_blocks(regions, section, column=None, separator=False):
    rows = []
    for region in sorted(regions, key=lambda item: (center(item), item[0])):
        if rows and abs(center(region) - center(rows[-1][0])) <= min(rows[-1][0][3], region[3]) * .63:
            rows[-1].append(region)
        else:
            rows.append([region])
    for line, row in enumerate(rows, 1):
        row.sort(key=lambda r: r[0])
        mixed = any(r[4]["kind"] == "TEXT" for r in row) and any(r[4]["kind"] == "EQUATION" for r in row)
        for *_, block in row:
            block["layout"] = {"section": section, "line": line}
            if column:
                block["layout"]["column"] = column
            if separator and column == 2:
                block["layout"]["separator"] = True
            if mixed and block["kind"] in {"TEXT", "EQUATION"}:
                block["layout"]["inline"] = True
            yield block


def layout_blocks(regions, size, has_rule=lambda _gutter: False, column_rule=None):
    for *geometry, block in regions:
        box = bounds(geometry, size)
        if box:
            block["bounds"] = box
    width, height = size
    gutter = column_rule[0] if column_rule is not None else gutters(regions, width, height)
    if gutter is None:
        return list(row_blocks(regions, 1))

    separator = True if column_rule is not None else has_rule(gutter)
    col_y0, col_y1 = _two_column_vertical_band(regions, gutter, width, height, column_rule=column_rule)

    output, span, section = [], [], 1
    left, right = [], []
    for region in sorted(regions, key=lambda r: (center(r), r[0])):
        x, _, w, _, block = region
        cy = center(region)
        in_col_band = col_y0 <= cy <= col_y1
        # A title, full-width block crossing the gutter, or block outside the 2-column vertical band ends the column band.
        if not in_col_band or x < gutter < x + w or block['kind'] == 'TITLE':
            if left or right:
                output.extend(row_blocks(left, section, 1 if right else None))
                output.extend(row_blocks(right, section, 2 if left else None, separator))
                section += 1
                left, right = [], []
            span.append(region)
        else:
            if span:
                output.extend(row_blocks(span, section))
                section += 1
                span = []
            (left if x + w / 2 < gutter else right).append(region)
    if span:
        output.extend(row_blocks(span, section))
    if left or right:
        output.extend(row_blocks(left, section, 1 if right else None))
        output.extend(row_blocks(right, section, 2 if left else None, separator))
    return output
