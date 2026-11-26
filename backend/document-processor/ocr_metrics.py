"""Text normalization and edit distance shared by the benchmarks."""

from unicodedata import normalize


def normalized(text):
    return " ".join(normalize("NFC", text).split())


def distance(reference, prediction):
    row = list(range(len(prediction) + 1))
    for index, expected in enumerate(reference, start=1):
        next_row = [index]
        for column, actual in enumerate(prediction, start=1):
            next_row.append(min(row[column] + 1, next_row[-1] + 1,
                                row[column - 1] + (expected != actual)))
        row = next_row
    return row[-1]


def ratio(numerator, denominator):
    return numerator / denominator if denominator else None
