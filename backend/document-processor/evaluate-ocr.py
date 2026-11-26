"""Score annotated pages against real OCR output exported as text and LaTeX."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
from unicodedata import normalize

from ocr_metrics import distance, normalized, ratio


def math_normalized(text):
    text = re.sub(r"\\(?:left|right|limits|displaystyle)(?![A-Za-z])", "", normalize("NFC", text))
    text = re.sub(r"\\rightarrow(?![A-Za-z])", r"\\to", text)
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"\\operatorname\{(sin|cos|tan|log|lim)\}", r"\\\1", text)
    return text.replace("...", r"\ldots").replace(r"\dots", r"\ldots")


def evaluate(reference, prediction):
    if not reference or reference.keys() != prediction.keys():
        raise ValueError("Reference and predictions must contain the same non-empty set of page IDs.")
    characters = character_errors = words = word_errors = 0
    expected_count = predicted_count = true_positives = exact_pages = 0
    for key, expected in reference.items():
        actual = prediction[key]
        ref_text, pred_text = normalized(expected["text"]), normalized(actual["text"])
        ref_words, pred_words = ref_text.split(), pred_text.split()
        character_errors += distance(ref_text, pred_text)
        word_errors += distance(ref_words, pred_words)
        characters += len(ref_text)
        words += len(ref_words)
        ref_formulas = [math_normalized(formula) for formula in expected["formulas"]]
        pred_formulas = [math_normalized(formula) for formula in actual["formulas"]]
        true_positives += sum((Counter(ref_formulas) & Counter(pred_formulas)).values())
        expected_count += len(ref_formulas)
        predicted_count += len(pred_formulas)
        exact_pages += ref_text == pred_text and ref_formulas == pred_formulas
    return {
        "pages": len(reference),
        "page_exact_match_accuracy": ratio(exact_pages, len(reference)),
        "text_character_error_rate": ratio(character_errors, characters),
        "text_word_error_rate": ratio(word_errors, words),
        "formula_precision": ratio(true_positives, predicted_count),
        "formula_recall": ratio(true_positives, expected_count),
        "formula_f1": ratio(2 * true_positives, expected_count + predicted_count),
        "formula_matches": true_positives,
        "reference_formulas": expected_count,
        "predicted_formulas": predicted_count,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("prediction", type=Path)
    args = parser.parse_args()
    reference = json.loads(args.reference.read_text(encoding="utf-8-sig"))
    prediction = json.loads(args.prediction.read_text(encoding="utf-8-sig"))
    print(json.dumps(evaluate(reference, prediction), indent=2))


if __name__ == "__main__":
    main()
