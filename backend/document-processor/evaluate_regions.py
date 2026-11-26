"""Score page regions independently from recognition and rendering."""

from collections import Counter
from itertools import combinations
from statistics import median

from corpus import KINDS
from formula_text import formula_tokens
from ocr_metrics import distance, normalized, ratio


def intersection_over_union(a, b):
    x, y, w, h = a
    u, v, s, t = b
    intersection = max(0, min(x+w, u+s)-max(x, u)) * max(0, min(y+h, v+t)-max(y, v))
    union = w*h + s*t - intersection
    return intersection / union if union > 0 else 0


def project_bounds(bounds, transform):
    x, y, w, h = (bounds[key] for key in ('x', 'y', 'w', 'h'))
    if transform is None:
        return x, y, w, h
    corners = []
    for u, v in ((x, y), (x+w, y), (x+w, y+h), (x, y+h)):
        a, b, c = [row[0]*u + row[1]*v + row[2] for row in transform]
        if abs(c) < 1e-10:
            return x, y, w, h
        corners.append((a/c, b/c))
    horizontal, vertical = zip(*corners)
    left, top = min(horizontal), min(vertical)
    return left, top, max(horizontal)-left, max(vertical)-top


def match_regions(reference, predictions, width, height, transform=None, threshold=.5):
    candidates = []
    for i, region in enumerate(reference):
        for j, prediction in enumerate(predictions):
            bounds = prediction.get('bounds')
            if not bounds:
                continue
            box = tuple(value * scale for value, scale in zip(project_bounds(bounds, transform), (width, height, width, height)))
            iou = intersection_over_union(region['bbox'], box)
            if iou >= threshold:
                candidates.append((-iou, i, j))
    matched = {}
    assigned = set()
    for negative_iou, i, j in sorted(candidates):
        if i not in matched and j not in assigned:
            assigned.add(j)
            matched[i] = (j, -negative_iou)
    return matched


def evaluate_regions(pages, outputs):
    ids = {(page['document_id'], page['page']) for page in pages}
    if not ids or ids != outputs.keys():
        raise ValueError('prediction pages must match the selected annotation pages')
    counts = Counter()
    expected_by_type, predicted_by_type, matched_by_type = Counter(), Counter(), Counter()
    handwriting, text = Counter(), Counter()
    times, memory, figure_iou = [], [], []
    for page in pages:
        job = outputs[(page['document_id'], page['page'])]
        if 'seconds' in job:
            times.append(job['seconds'])
        if job.get('peak_rss_bytes') is not None:
            memory.append(job['peak_rss_bytes'])
        reference = sorted(page['regions'], key=lambda region: region['reading_order'])
        predictions = [block for block in job['blocks'] if block['kind'] in page.get('scope', KINDS)]
        matches = match_regions(reference, predictions, page['width'], page['height'], job.get('processed_to_source'))
        expected_by_type.update(region['kind'] for region in reference)
        predicted_by_type.update(block['kind'] for block in predictions)
        counts['localized'] += len(matches)
        counts['rendered'] += sum(block.get('rendered', False) for block in predictions if block['kind'] == 'EQUATION')
        counts['review'] += sum(block.get('confidence', 1) < .8 for block in predictions)
        mapped_order = [matches[i][0] for i in sorted(matches)]
        order_ok = mapped_order == sorted(mapped_order)
        for first, second in combinations(mapped_order, 2):
            counts['pairs'] += 1
            counts['ordered_pairs'] += first < second
        correction_count = 0
        for i, region in enumerate(reference):
            location = matches.get(i)
            block = predictions[location[0]] if location else {}
            kind = region['kind']
            same_type = kind == block.get('kind')
            if same_type:
                matched_by_type[kind] += 1
            prediction = block.get('text', '') if same_type else ''
            correct = same_type
            if kind == 'EQUATION':
                label = region['latex'].strip()
                expected, actual = formula_tokens(label), formula_tokens(prediction)
                counts['math_exact'] += label == prediction.strip()
                correct &= expected == actual
                counts['math_normalized'] += correct
                counts['tokens'] += len(expected)
                counts['token_errors'] += distance(expected, actual)
            elif kind == 'FIGURE':
                if correct:
                    figure_iou.append(location[1])
            elif 'text' in region:
                ref, hyp = normalized(region['text']), normalized(prediction)
                scores = [text] + ([handwriting] if region.get('handwritten') else [])
                for score in scores:
                    score['characters'] += len(ref)
                    score['character_errors'] += distance(ref, hyp)
                    score['words'] += len(ref.split())
                    score['word_errors'] += distance(ref.split(), hyp.split())
                correct &= ref == hyp
            correction_count += not correct
        counts['corrections'] += correction_count
        counts['extra'] += len(predictions) - len(matches)
        counts['exact_pages'] += not correction_count and order_ok and len(matches) == len(predictions)

    def rates(expected, predicted, matched):
        return {'reference': expected, 'predicted': predicted, 'matched': matched,
                'precision': ratio(matched, predicted), 'recall': ratio(matched, expected)}

    def error_rates(score):
        return {**score, 'character_error_rate': ratio(score['character_errors'], score['characters']),
                'word_error_rate': ratio(score['word_errors'], score['words'])}

    reference_count, predicted_count = expected_by_type.total(), predicted_by_type.total()
    return {
        'pages': len(pages),
        'layout': {**rates(reference_count, predicted_count, counts['localized']),
                   'classification_accuracy': ratio(matched_by_type.total(), counts['localized']),
                   'reading_order_accuracy': ratio(counts['ordered_pairs'], counts['pairs']),
                   'by_type': {kind: rates(expected_by_type[kind], predicted_by_type[kind], matched_by_type[kind])
                               for kind in sorted(expected_by_type.keys() | predicted_by_type.keys())}},
        'handwriting': error_rates(handwriting),
        'text': error_rates(text),
        'math': {'reference': expected_by_type['EQUATION'], 'predicted': predicted_by_type['EQUATION'],
                 'exact': counts['math_exact'], 'normalized_exact': counts['math_normalized'],
                 'exact_accuracy': ratio(counts['math_exact'], expected_by_type['EQUATION']),
                 'normalized_accuracy': ratio(counts['math_normalized'], expected_by_type['EQUATION']),
                 'token_error_rate': ratio(counts['token_errors'], counts['tokens']),
                 'render_rate': ratio(counts['rendered'], predicted_by_type['EQUATION'])},
        'figures': {**rates(expected_by_type['FIGURE'], predicted_by_type['FIGURE'], matched_by_type['FIGURE']),
                    'mean_crop_iou': ratio(sum(figure_iou), len(figure_iou))},
        'end_to_end': {'exact_pages': counts['exact_pages'], 'reference_regions_to_correct': counts['corrections'],
                       'reference_region_correction_rate': ratio(counts['corrections'], reference_count),
                       'extra_regions': counts['extra'], 'flagged_regions': counts['review'],
                       'median_page_seconds': median(times) if times else None,
                       'peak_rss_bytes': max(memory) if memory else None},
    }
