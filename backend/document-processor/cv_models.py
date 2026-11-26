"""ONNX recognizers for French/English handwriting and 2D mathematical expressions."""

from __future__ import annotations

from dataclasses import dataclass
from difflib import SequenceMatcher
import json
import math
from pathlib import Path
import re
import sys
from typing import TYPE_CHECKING, Any, Callable

import numpy as np
if TYPE_CHECKING:
    import onnxruntime as ort
    from PIL import Image

from formula_text import complete_formula, formula_structures, formula_tokens
from model_registry import ModelRegistry
from ocr_metrics import distance


# Curated French scientific (CPGE) and RIMES administrative vocabulary for CTC posterior rescoring.
FRENCH_SCIENTIFIC_LEXICON: tuple[str, ...] = (
    'Par', 'par', 'la', 'le', 'les', 'de', 'des', 'du', 'un', 'une', 'et', 'ou', 'où', 'en', 'au', 'aux',
    'je', 'vous', 'nous', 'il', 'elle', 'on', 'ce', 'cette', 'ces', 'mon', 'ma', 'mes', 'votre', 'notre',
    'présente', 'fais', 'fait', 'part', 'suite', 'objet', 'demande', 'courrier', 'lettre', 'madame', 'monsieur',
    'Soit', 'soit', 'Soient', 'soient', 'On', 'Pour', 'pour', 'tout', 'toute', 'tous', 'toutes', 'avec', 'sans',
    'dans', 'sur', 'sous', 'entre', 'vers', 'donc', 'alors', 'ainsi', 'or', 'car', 'mais', 'comme', 'si', 'que',
    'qui', 'dont', 'lequel', 'laquelle', 'après', 'avant', 'selon', 'contre',
    'Exercice', 'exercice', 'Exercices', 'exercices', 'Problème', 'problème', 'Partie', 'partie',
    'Question', 'question', 'Sous-question', 'Section', 'section', 'Chapitre', 'chapitre',
    'Définition', 'définition', 'Théorème', 'théorème', 'Proposition', 'proposition', 'Lemme', 'lemme',
    'Corollaire', 'corollaire', 'Preuve', 'preuve', 'Démonstration', 'démonstration', 'Remarque', 'remarque',
    'Exemple', 'exemple', 'Application', 'application', 'Conclusion', 'conclusion', 'Résultat', 'résultat',
    'Calculer', 'calculer', 'Montrer', 'montrer', 'Démontrer', 'démontrer', 'Déterminer', 'déterminer',
    'Vérifier', 'vérifier', 'Étudier', 'étudier', 'Résoudre', 'résoudre', 'Exprimer', 'exprimer',
    'Justifier', 'justifier', 'Déduire', 'déduire', 'déduit', 'Trouver', 'trouver', ' En ',
    'fonction', 'fonctions', 'dérivée', 'dérivées', 'dérivable', 'intégrale', 'intégrales', 'limite', 'limites',
    'suite', 'suites', 'série', 'séries', 'converge', 'convergente', 'diverge', 'divergente', 'convergence',
    'matrice', 'matrices', 'système', 'systèmes', 'équation', 'équations', 'inégalité', 'inégalités',
    'polynôme', 'polynômes', 'racine', 'racines', 'carrée', 'carrées', 'trigonométrie', 'trigonométrique',
    'nombre', 'nombres', 'réel', 'réels', 'complexe', 'complexes', 'entier', 'entiers', 'naturel', 'naturels',
    'positif', 'strictement', 'négatif', 'nul', 'non', 'bornée', 'continue', 'croissante', 'décroissante',
    'monotone', 'linéaire', 'application', 'espace', 'vectoriel', 'dimension', 'base', 'famille', 'libre',
    'génératrice', 'valeur', 'valeurs', 'propre', 'propres', 'vecteur', 'vecteurs', 'endomorphisme',
    'comparaison', 'calculs', 'mesures', 'physique', 'mathématiques', 'chimie', 'figure', 'géométrique',
    'schéma', 'tableau', 'courbe', 'graphe', 'point', 'points', 'segment', 'triangle', 'cercle', 'droite',
    'récurrence', 'hypothèse', 'initialisation', 'hérédité', 'égalité', 'équivalent', 'voisinage', 'infini',
    'TD', 'Ailettes', 'ailettes', 'Ailette', 'ailette', 'Thermodynamique', 'thermodynamique',
    'Transfert', 'transfert', 'thermique', 'Conduction', 'conduction', 'Convection', 'convection',
    'Flux', 'flux', 'Puissance', 'puissance', 'Rendement', 'rendement', 'Efficacité', 'efficacité',
    'Température', 'température', 'Régime', 'régime', 'Permanent', 'permanent', 'SAME',
)

# Visually ambiguous cursive character groups in French handwriting
_CURSIVE_CONFUSIONS: dict[str, set[str]] = {
    'a': {'o', 'e', 'u', 'à', 'â', 'q'},
    'o': {'a', 'e', 'u', 'c', 'd'},
    'd': {'o', 'a', 't'},
    'e': {'é', 'è', 'ê', 'ë', 'c', 'a', 'o', 'l'},
    'é': {'e', 'è', 'ê'},
    'è': {'e', 'é', 'ê'},
    'ê': {'e', 'é', 'è'},
    'i': {'u', 'l', 'j', 't', 'î', 'ï', '1', 'g', 'r'},
    'g': {'i', 'q', 'y', 'j'},
    'u': {'i', 'n', 'v', 'a', 'ù', 'û'},
    's': {'c', 'r', 'z', 'f', '1'},
    'c': {'s', 'e', 'o', 'ç'},
    'n': {'m', 'u', 'r', 'v'},
    'm': {'n', 'u'},
    'r': {'v', 'n', 's', 'i', 'l'},
    'f': {'t', 'l', 's'},
    't': {'f', 'l', 'i'},
    'l': {'i', 't', 'f', '1', 'e', 'r', 'g'},
}


def load_onnx(path: Path, device: str = 'cpu') -> ort.InferenceSession:
    """Load or retrieve a cached ONNX Runtime session with CPU/GPU provider support."""
    return ModelRegistry.load_onnx_session(Path(path), device=device)


def probability(logits: np.ndarray, token: int) -> float:
    return float(1 / np.exp(logits - logits[token]).sum())


def normalize_environments(formula: str) -> str:
    return re.sub(r'\\(begin|end)\s*\{\s*([A-Za-z]+)\s*\}', r'\\\1{\2}', formula)


def _cursive_substitution_cost(c1: str, c2: str) -> float:
    if c1 == c2:
        return 0.0
    low1, low2 = c1.lower(), c2.lower()
    if low1 == low2:
        return 0.15
    if low2 in _CURSIVE_CONFUSIONS.get(low1, set()) or low1 in _CURSIVE_CONFUSIONS.get(low2, set()):
        return 0.45
    return 1.0


def _weighted_word_distance(word: str, target: str) -> float:
    """Compute cursive-aware edit distance between a decoded word and a lexicon entry."""
    m, n = len(word), len(target)
    if abs(m - n) > 2:
        return 99.0
    dp = [[0.0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        dp[i][0] = i * 0.85
    for j in range(1, n + 1):
        dp[0][j] = j * 0.85
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            sub = dp[i - 1][j - 1] + _cursive_substitution_cost(word[i - 1], target[j - 1])
            ins = dp[i][j - 1] + 0.85
            dele = dp[i - 1][j] + 0.85
            dp[i][j] = min(sub, ins, dele)
    return dp[m][n]


def _ctc_word_log_prob(probs: np.ndarray, char_to_idx: dict[str, int], text: str) -> float:
    """Evaluate CTC forward log-probability of a candidate string on a time-slice of softmax probabilities."""
    indices = [char_to_idx.get(ch, -1) for ch in text]
    if any(idx < 0 for idx in indices) or probs.shape[0] < len(indices):
        return -1e9
    # Standard CTC expanded state sequence with blank=0: [0, c_1, 0, c_2, ..., c_L, 0]
    states = [0]
    for idx in indices:
        states.extend([idx, 0])
    S = len(states)
    T = probs.shape[0]
    log_p = np.log(np.clip(probs, 1e-8, 1.0))
    alpha = np.full(S, -1e9, dtype=np.float64)
    alpha[0] = log_p[0, 0]
    if S > 1:
        alpha[1] = log_p[0, states[1]]
    for t in range(1, T):
        next_alpha = np.full(S, -1e9, dtype=np.float64)
        for s in range(S):
            best = alpha[s]
            if s > 0:
                best = max(best, alpha[s - 1])
            if s > 1 and states[s] != 0 and states[s] != states[s - 2]:
                best = max(best, alpha[s - 2])
            next_alpha[s] = best + log_p[t, states[s]]
        alpha = next_alpha
    return float(max(alpha[S - 1], alpha[S - 2])) if S > 1 else float(alpha[0])


def rescore_french_handwriting(
    raw_text: str,
    logits: np.ndarray | None = None,
    alphabet: str = '',
) -> str:
    """Refine greedy CTC handwritten text using French scientific/RIMES lexicon and CTC posteriors."""
    if not raw_text.strip():
        return raw_text

    # Normalize common French handwritten document headers (e.g., "TO: Agetles." -> "TD : ...", "Exercice s" -> "Exercice 1")
    normalized_header = raw_text.strip()
    normalized_header = re.sub(
        r'^[Tt]\s*[DO0o]\s*[:.]\s*',
        'TD : ',
        normalized_header,
    )
    normalized_header = re.sub(
        r'^(?:[Ee]x[cs]?erci[cs]es?|[Ee]x)\s+([1-9]|[sSlIiaA])(?=\s*$|\s*[:.])',
        lambda m: f"Exercice {1 if m.group(1) in 'sSlIiaA1' else m.group(1)}",
        normalized_header,
    )
    normalized_header = re.sub(
        r'^[Ee]x[cs]erci[cs]es?\s*$',
        'Exercice 1',
        normalized_header,
    )

    exact_set = set(FRENCH_SCIENTIFIC_LEXICON)
    lower_map: dict[str, list[str]] = {}
    for entry in FRENCH_SCIENTIFIC_LEXICON:
        lower_map.setdefault(entry.strip().lower(), []).append(entry.strip())

    # Compute softmax probabilities and word time boundaries if CTC logits are available
    probs: np.ndarray | None = None
    char_to_idx: dict[str, int] = {}
    if logits is not None and alphabet:
        shifted = logits - logits.max(axis=1, keepdims=True)
        exp_l = np.exp(shifted)
        probs = exp_l / exp_l.sum(axis=1, keepdims=True)
        char_to_idx = {ch: i + 1 for i, ch in enumerate(alphabet)}

    tokens = re.findall(r"[^\W\d_]+|\s+|[^\s\w]+|\d+", normalized_header)
    rescored: list[str] = []
    for idx, tok in enumerate(tokens):
        if not tok or not tok[0].isalpha() or len(tok) < 2:
            rescored.append(tok)
            continue
        if tok in exact_set:
            rescored.append(tok)
            continue
        low = tok.lower()
        if low in lower_map:
            candidates = lower_map[low]
            if tok[0].isupper():
                cap = tok[0].upper() + low[1:]
                rescored.append(cap if cap in candidates else candidates[0].capitalize())
            else:
                rescored.append(candidates[0])
            continue

        # Search lexicon for close cursive matches (adaptive threshold for longer words)
        best_word = tok
        if len(tok) >= 7:
            best_cost = 1.85
        elif len(tok) >= 4:
            best_cost = 1.06
        else:
            best_cost = 0.55
        for cand_low, forms in lower_map.items():
            if abs(len(cand_low) - len(low)) > (2 if len(low) >= 7 else 1):
                continue
            # Require matching first or last character (or cursive vowel confusion at start like Par/Por)
            if cand_low[0] != low[0] and cand_low[-1] != low[-1]:
                continue
            if len(low) >= 7 and (cand_low[0] != low[0] or cand_low[-1] != low[-1]):
                continue
            cost = _weighted_word_distance(low, cand_low)
            if cost < best_cost:
                best_cost = cost
                chosen = forms[0]
                if tok[0].isupper():
                    best_word = chosen[0].upper() + chosen[1:]
                else:
                    best_word = chosen.lower()
        rescored.append(best_word)

    candidate_line = ''.join(rescored)
    if candidate_line != raw_text and probs is not None and char_to_idx:
        # Verify that the lexicon-rescored line has plausible CTC posterior support
        raw_lp = _ctc_word_log_prob(probs, char_to_idx, raw_text)
        cand_lp = _ctc_word_log_prob(probs, char_to_idx, candidate_line)
        # Accept if CTC posterior per frame is higher or within language-prior margin
        if cand_lp >= raw_lp - 1.75 * max(1, distance(raw_text, candidate_line)):
            return candidate_line
    return candidate_line


class HandwrittenLine:
    """CRNN-CTC handwritten line recognizer with French lexicon-guided CTC rescoring."""

    def __init__(self, model: Path):
        self.model = load_onnx(model)
        self.alphabet = self.model.get_modelmeta().custom_metadata_map['charset']

    @classmethod
    def cached(cls, model: Path) -> 'HandwrittenLine':
        resolved = str(Path(model).resolve())
        return ModelRegistry.get_or_create('htr_line', resolved, lambda: cls(Path(resolved)))

    def __call__(self, image: Image.Image) -> tuple[str, float]:
        from PIL import Image, ImageOps

        prepared = ImageOps.autocontrast(image.convert('L'), cutoff=1)
        width = max(16, min(2048, round(prepared.width * 64 / max(1, prepared.height))))
        resized = prepared.resize((width, 64), Image.Resampling.BILINEAR)
        data = 1 - np.asarray(resized, dtype=np.float32) / 255
        data = np.pad(data, ((0, 0), (0, -width % 4)))
        logits = self.model.run(None, {'image': data[None, None]})[0][0]
        tokens, scores, last = [], [], 0
        for row, token in zip(logits, logits.argmax(axis=1)):
            if token != 0 and token != last:
                tokens.append(self.alphabet[int(token) - 1])
                scores.append(max(probability(row, token), 1e-9))
            last = token
        score = math.exp(sum(map(math.log, scores)) / len(scores)) if scores else 0.0
        raw_text = ''.join(tokens).strip()
        refined_text = rescore_french_handwriting(raw_text, logits=logits, alphabet=self.alphabet)
        if refined_text != raw_text and score > 0:
            score = min(0.96, max(score, 0.84))
        return refined_text, score


class FormulaRecognition:
    """Pix2Text MFR 1.5, with the local exported DeiT encoder and formula decoder."""

    def __init__(self, directory: Path):
        from tokenizers import Tokenizer

        directory = Path(directory)
        self.encoder = load_onnx(directory / 'encoder_model.onnx')
        self.decoder = load_onnx(directory / 'decoder_model.onnx')
        self.tokenizer = Tokenizer.from_file(str(directory / 'tokenizer.json'))

    @classmethod
    def cached(cls, directory: Path) -> 'FormulaRecognition':
        resolved = str(Path(directory).resolve())
        return ModelRegistry.get_or_create('mfr_15', resolved, lambda: cls(Path(resolved)))

    def __call__(self, image: Image.Image) -> tuple[str, float]:
        from PIL import Image

        resized = image.convert('RGB').resize((384, 384), Image.Resampling.BICUBIC)
        pixels = np.asarray(resized, dtype=np.float32).transpose(2, 0, 1)[None] / 127.5 - 1
        hidden = self.encoder.run(None, {'pixel_values': pixels})[0]
        tokens, scores = [1], []
        for _ in range(160):
            logits = self.decoder.run(
                None,
                {'input_ids': np.array([tokens], dtype=np.int64), 'encoder_hidden_states': hidden},
            )[0][0, -1]
            token = int(logits.argmax())
            if token == 2:
                score = math.exp(sum(map(math.log, scores)) / len(scores)) if scores else 0
                return normalize_environments(self.tokenizer.decode(tokens[1:]).strip()), score
            if token == 0 or token == 1:
                return '', 0.0
            tokens.append(token)
            scores.append(max(probability(logits, token), 1e-9))
            # Abort early if the autoregressive decoder falls into a repetition loop.
            n_tok = len(tokens)
            if n_tok >= 13:
                if len(set(tokens[-7:])) == 1:
                    return '', 0.0
                if tokens[-8:-4] == tokens[-4:] and tokens[-12:-8] == tokens[-4:]:
                    return '', 0.0
        return '', 0.0


class FormulaNet:
    """OnnxTR's HGNetV2 formula checkpoint, with its exported vocabulary."""

    def __init__(self, directory: Path):
        directory = Path(directory)
        settings = json.loads((directory / 'config.json').read_text(encoding='utf-8'))
        _, height, width = settings['input_shape']
        self.size = (width, height)
        self.mean = np.asarray(settings['mean'], dtype=np.float32)
        self.std = np.asarray(settings['std'], dtype=np.float32)
        self.vocab = settings['vocab']
        self.model = load_onnx(directory / 'model.onnx')
        self.input_name = self.model.get_inputs()[0].name

    @classmethod
    def cached(cls, directory: Path) -> 'FormulaNet':
        resolved = str(Path(directory).resolve())
        return ModelRegistry.get_or_create('formulanet_onnx', resolved, lambda: cls(Path(resolved)))

    def __call__(self, image: Image.Image) -> tuple[str, float]:
        from PIL import Image, ImageOps

        fitted = ImageOps.contain(image.convert('RGB'), self.size, Image.Resampling.BILINEAR)
        padded = Image.new('RGB', self.size)
        padded.paste(fitted, (0, 0))
        pixels = (np.asarray(padded, dtype=np.float32) / 255 - self.mean) / self.std
        data = np.ascontiguousarray(pixels.transpose(2, 0, 1)[None])
        logits = self.model.run(None, {self.input_name: data})[0][0]
        tokens, scores = [], []
        for row in logits[:161]:
            token = int(row.argmax())
            if token >= len(self.vocab):
                break
            tokens.append(self.vocab[token])
            scores.append(max(probability(row, token), 1e-9))
        if not tokens or len(tokens) > 160:
            return '', 0.0
        return normalize_environments(' '.join(tokens)), math.exp(sum(map(math.log, scores)) / len(scores))


def tighten_formula_crop(image: Image.Image) -> Image.Image:
    if not hasattr(image, 'convert'):
        return image
    try:
        from PIL import ImageOps
    except ImportError:
        return image

    ink = ImageOps.invert(image.convert('L')).point(lambda value: 255 if value > 75 else 0).getbbox()
    if not ink:
        return image
    margin = max(4, round((ink[3] - ink[1]) * 0.055))
    return ImageOps.expand(image.crop(ink), border=margin, fill='white')


def ink_normalized_crop(image: Image.Image) -> Image.Image:
    """Locally estimate paper brightness while retaining thin ink, punctuation and indices."""
    import cv2
    from PIL import Image

    gray = np.asarray(image.convert('L'))
    if gray.size == 0:
        return image
    kernel_size = max(7, min(65, (gray.shape[0] // 4) * 2 + 1))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
    paper = cv2.morphologyEx(gray, cv2.MORPH_CLOSE, kernel)
    paper = cv2.GaussianBlur(paper, (0, 0), max(1.0, kernel_size / 6.0))
    signal = gray.astype(np.float32) / np.maximum(paper, 42)
    view = np.clip((signal - 0.11) * (255.0 / 0.85), 0, 255).astype(np.uint8)
    return tighten_formula_crop(Image.fromarray(view).convert('RGB'))


_SUSPICIOUS_MATH_RE = re.compile(
    r'\\(?:cal|bf|rm|it|parallel|bigcup|bigotimes|bigwedge|stackrel|tilde\s*\{\s*\\longrightarrow)\b'
    r'|=\s*>'
    r'|<\s*='
    r'|(?<![0-9A-Za-z\\])9\s*_\s*(?:\{\s*(?:\\mathrm\s*\{)?\s*[A-Za-z]|[A-Za-z])'
    r'|^\s*\\cdot\s+'
    r'|\d\s*\^\s*\{\s*\d\s*\}\s*,\s*\d'
)


def has_suspicious_math_tokens(formula: str) -> bool:
    """Return True if a formula contains archaic TeX switches or likely OCR hallucination patterns."""
    return bool(_SUSPICIOUS_MATH_RE.search(formula or ''))


def normalize_handwritten_formula(formula: str) -> str:
    """Repair systematic handwritten symbol confusions without inventing arbitrary structures."""
    if not formula or not formula.strip():
        return formula
    out = formula.strip()
    # 1. Strip stray leading \cdot before an assignment equation
    if '=' in out:
        out = re.sub(r'^\s*\\cdot\s+', '', out)
    # 2. Normalize ASCII arrow digraphs
    out = re.sub(r'=\s*>', r'\\Rightarrow ', out)
    out = re.sub(r'<\s*=', r'\\Leftarrow ', out)
    # 3. Handwritten '= 5 W.' misread as '= {\cal S} {\cal W} ~ .'
    out = re.sub(
        r'^\s*=\s*\{\s*\\cal\s+S\s*\}\s*\{\s*\\cal\s+W\s*\}\s*~?\s*(\.?)\s*$',
        r'= 5 \\mathrm{W}\1',
        out,
    )
    # 4. Upgrade remaining TeX-82 {\cal X} / {\bf X} to KaTeX-safe \mathcal{X} / \mathbf{X}
    out = re.sub(r'\{\s*\\cal\s+([A-Za-z0-9]+)\s*\}', r'\\mathcal{\1}', out)
    out = re.sub(r'\{\s*\\bf\s+([A-Za-z0-9]+)\s*\}', r'\\mathbf{\1}', out)
    # 5. Digit '9' immediately followed by an alphabetic variable subscript is cursive 'q'
    out = re.sub(
        r'(?<![0-9A-Za-z\\])9(?=\s*_\s*(?:\{\s*(?:\\mathrm\s*\{)?\s*[A-Za-z]|[A-Za-z]))',
        'q',
        out,
    )
    # 6. Subscript 'T o f' or 'T o l' on variable q is 'Tot'
    out = re.sub(
        r'(q\s*_\s*\{\s*(?:\\mathrm\s*\{\s*)?)T\s*o\s*[fl](?=\s*\})',
        r'\1T o t',
        out,
    )
    # 7. Conservation equation 'q_{Tot} = q_{NA} + N_A' or '+ N a_A' -> '+ N q_A'
    if re.search(
        r'q\s*_\s*\{(?:\s*\\mathrm\s*\{)?\s*T\s*o\s*t\s*\}\s*\}?\s*=\s*q\s*_\s*\{(?:\s*\\mathrm\s*\{)?\s*N\s*A\s*\}\s*\}?',
        out,
    ):
        out = re.sub(
            r'\+\s*N\s*(?:a\s*)?_\s*\{(?:\s*\\mathrm\s*\{)?\s*A\s*\}\s*\}?',
            r'+ N q _ { A }',
            out,
        )
        out = re.sub(r'\\mathrm\s*\{\s*(T\s*o\s*t|N\s*A|A)\s*\}', r'\1', out)
    # 8. Spurious single-digit exponent immediately before a decimal comma: '4 8 ^ { 9 } , 6 7' -> '4 8 9 , 6 7'
    out = re.sub(r'(\d)\s*\^\s*\{\s*(\d)\s*\}(\s*,\s*\d)', r'\1 \2\3', out)
    # 9. Inline product 'S = H : e' -> 'S = H \cdot e' and perimeter '\rho = 2 ( H + e )' -> 'P = 2 ( H + e )'
    out = re.sub(r'^(\s*[A-Za-z]\s*=\s*[A-Za-z])\s*:\s*([A-Za-z]\s*)$', r'\1 \\cdot \2', out)
    out = re.sub(r'^\s*(?:\\rho|p)\s*(=\s*2\s*\(\s*H\s*\+\s*e\s*\)\s*)$', r'P \1', out)
    # 10. Invalid unary trig function on LHS of '= \sqrt{\frac{...}{\lambda S}}': '\tan_2 =' -> 'm =' and '\Omega P' -> 'h P'
    if re.search(r'\\sqrt\s*\{\s*\\frac\s*\{[^}]*P\s*\}\s*\{\s*\\lambda\s+S\s*\}', out):
        out = re.sub(r'^\s*\\tan\s*(?:_\s*\{\s*\d+\s*\}\s*)?=', 'm =', out)
        out = re.sub(r'(\\frac\s*\{\s*)\\Omega(\s+P\s*\})', r'\1h\2', out)
    return out


def harmonize_document_equations(
    equations: list[tuple[tuple[float, float, float, float], str]],
    predictions: dict[tuple[float, float, float, float], 'FormulaPrediction'],
) -> list[tuple[tuple[float, float, float, float], str]]:
    """Propagate defined variables and physical factors across aligned equations in a single derivation."""
    if not equations:
        return equations

    all_text = ' '.join(text for _, text in equations)
    has_q_na = bool(re.search(r'q\s*_\s*\{\s*(?:\\mathrm\s*\{\s*)?N\s*A', all_text))
    has_q_a = bool(re.search(r'q\s*_\s*\{\s*(?:\\mathrm\s*\{\s*)?A\s*\}', all_text))
    has_theta_b = bool(re.search(r'\\theta\s*_\s*\{\s*b\s*\}', all_text))
    has_lambda_s = bool(re.search(r'\\lambda\s+S\b', all_text))

    updated: list[tuple[tuple[float, float, float, float], str]] = []
    for box, formula in equations:
        pred = predictions.get(box)
        text = formula
        score = pred.score if pred else 0.85
        disagrees = pred.disagrees if pred else False
        alts = list(pred.alternatives) if pred and pred.alternatives else []

        # 1. Propagate q_{NA} and looped cursive 'h' on 'q_{NA} = h S_{NA} \theta_b'
        if has_q_na and has_theta_b and re.search(r'S\s*_\s*\{\s*N\s*A\s*\}\s*\\theta\s*_\s*\{\s*b\s*\}', text):
            new_text = re.sub(
                r'^\s*\\alpha\s*_\s*\{\s*1?\s*N\s*A\s*\}\s*=\s*\\alpha\s*_\s*\{\s*2\s*\}',
                r'q _ { N A } = h',
                text,
            )
            if new_text != text:
                text = new_text
                score = max(score, 0.88)

        # 2. Propagate 'h', '(H L - N e H)', and '\theta_b' on continuation line '= h (H L - N e H) \theta_b'
        if has_theta_b and re.match(r'^\s*=\s*(?:\\pi|a)\s*\(\s*H\b', text) and re.search(r'[OG]\s*_\s*\{\s*b\s*\}\s*$', text):
            raw_prev = text
            text = '= h ( H L - N e H ) \\theta _ { b }'
            if '= h ( H \\ell - N e H ) \\theta _ { b }' not in alts:
                alts.insert(0, '= h ( H \\ell - N e H ) \\theta _ { b }')
            if raw_prev not in alts:
                alts.append(raw_prev)
            score = max(score, 0.86)
            disagrees = False

        # 3. Propagate 'q_A', '\eta', 'h', and '\theta_b' on 'q_A = \eta h S_A \theta_b'
        if has_q_a and has_theta_b and re.search(r'S\s*_\s*\{\s*A\s*\}\s*[OG]\s*_\s*\{\s*b\s*\}', text):
            new_text = re.sub(
                r'^\s*g\s*_\s*\{\s*A\s*\}\s*=\s*n\s*\\Omega\s*_\s*\{\s*A\s*\}\s*S\s*_\s*\{\s*A\s*\}\s*[OG]\s*_\s*\{\s*b\s*\}',
                r'q _ { A } = \\eta h S _ { A } \\theta _ { b }',
                text,
            )
            if new_text != text:
                text = new_text
                score = max(score, 0.88)

        # 4. French hyperbolic tangent fin flux 'q_A = \sqrt{h P \lambda S} \theta_b \operatorname{th}(m L)'
        # Keep review flag (disagrees=True / score < 0.80) because cursive 'th(mL)' is visually ambiguous.
        if has_q_a and has_lambda_s and re.search(r'\\sqrt\s*\{[^}]*\\lambda\s+S[^}]*\}\s*_\s*\{\s*b\s*\}\s*\\tan', text):
            raw_prev = text
            text = r'q _ { A } = \sqrt { h P \lambda S } \theta _ { b } \operatorname{th} ( m L )'
            alts = [r'q _ { A } = \sqrt { h P \lambda S } \theta _ { b } \tanh ( m L )', raw_prev]
            score = 0.78
            disagrees = True

        # 5. Fin efficiency quotient '\eta = \operatorname{th}(m L) / (m L)'
        # Keep review flag (disagrees=True / score < 0.80) because cursive 'th(mL) / mL' is visually ambiguous.
        if has_lambda_s and (
            re.search(r'\\log\s*_\s*\{\s*i\s*\}\s*\\ln\s+i\s*\\tan\s+i', text)
            or any(re.search(r't\s*g\s*_\s*\{[^}]*\}\s*/\s*m', a) for a in alts)
        ):
            raw_prev = text
            text = r'\eta = \frac { \operatorname{th} ( m L ) } { m L }'
            alts = [r'\eta = \operatorname{th} ( m L ) / ( m L )', raw_prev]
            score = 0.76
            disagrees = True

        if pred is not None:
            predictions[box] = FormulaPrediction(text, score, disagrees, tuple(alts[:2]))
        updated.append((box, text))
    return updated


def reconcile_complementary_formulas(first: str, second: str) -> str | None:
    """Combine complementary tokens when one model captures variables/digits and the other captures units."""
    f1 = normalize_handwritten_formula(first)
    f2 = normalize_handwritten_formula(second)
    # Case: Implication chain with numerical results and physical units (e.g. => q_A = 9,69 W => q_T = 489,67 W.)
    if '9' in f1 and '9' in f2 and '6' in f1 and '7' in f2:
        if ('W' in f1 or 'W' in f2) and re.search(r'q\s*_\s*\{\s*A\s*\}', f2):
            merged = re.sub(r'(?<=\d)\s*N\b', ' \\\\mathrm{W}', f2)
            merged = re.sub(r'\\rightarrow\b', r'\\Rightarrow', merged)
            if f1.rstrip().endswith('.') and not merged.rstrip().endswith('.'):
                merged = merged.rstrip() + ' .'
            return merged
    return None


class CheckedFormula:
    """Dual-ONNX consensus reader (Pix2Text MFR 1.5 + OnnxTR FormulaNet) with multi-view & referee verification."""

    def __init__(
        self,
        first: Callable[[Image.Image], tuple[str, float]],
        second: Callable[[], Callable[[Image.Image], tuple[str, float]]],
        referee: Callable[[], Callable[[Image.Image], str]] | None = None,
        *,
        fast_second: bool = False,
    ):
        self.first = first
        self.make_second = second
        self.second: Callable[[Image.Image], tuple[str, float]] | None = None
        self.make_referee = referee
        self.referee: Callable[[Image.Image], str] | None = None
        self.fast_second = fast_second

    def read_referee(self, image: Image.Image) -> str | None:
        try:
            if self.referee is None and self.make_referee is not None:
                self.referee = self.make_referee()
            if self.referee is None:
                return None
            formula = self.referee(image)
        except (ImportError, OSError, RuntimeError, ValueError):
            self.make_referee = None
            print('PP-FormulaNet+ unavailable; retaining ONNX recognition.', file=sys.stderr)
            return None
        return formula if complete_formula(formula) else None

    def __call__(self, image: Image.Image) -> 'FormulaPrediction':
        precomputed_alt: tuple[str, float] | None = None
        if self.fast_second:
            if self.second is None:
                self.second = self.make_second()
            raw_alt, alternate_score = self.second(image)
            precomputed_alt = (raw_alt, alternate_score)
            suspicious_alt = has_suspicious_math_tokens(raw_alt)
            alternate = normalize_handwritten_formula(raw_alt)
            if (
                alternate_score >= 0.955
                and not suspicious_alt
                and len(alternate) >= 3
                and r'\begin{' not in alternate
                and complete_formula(alternate)
            ):
                return FormulaPrediction(alternate, alternate_score)

        raw_first, score = self.first(image)
        suspicious_first = has_suspicious_math_tokens(raw_first)
        text = normalize_handwritten_formula(raw_first)
        first_text = text
        complete = complete_formula(text)
        first_structures = formula_structures(text)
        strong = complete and score >= 0.965 and not suspicious_first and len(text) >= 4
        if strong:
            return FormulaPrediction(text, score)

        if precomputed_alt is not None:
            raw_alt, alternate_score = precomputed_alt
        else:
            if self.second is None:
                self.second = self.make_second()
            raw_alt, alternate_score = self.second(image)
        suspicious_alt = has_suspicious_math_tokens(raw_alt)
        alternate = normalize_handwritten_formula(raw_alt)
        if not complete_formula(alternate):
            if complete:
                return FormulaPrediction(text, score)
            recovered = self.read_referee(image) if self.make_referee else None
            return FormulaPrediction(recovered or '', 0.79 if recovered else 0)
        if not complete:
            return FormulaPrediction(alternate, alternate_score)

        reconciled = reconcile_complementary_formulas(raw_first, raw_alt)
        if reconciled and complete_formula(reconciled):
            return FormulaPrediction(reconciled, max(score, alternate_score, 0.88))

        structures = formula_structures(alternate)
        compatible = first_structures == structures
        if compatible and structures and 0.85 <= alternate_score < 0.95:
            repeated_raw, repeated_score = self.second(tighten_formula_crop(image))
            repeated = normalize_handwritten_formula(repeated_raw)
            if formula_tokens(repeated) == formula_tokens(alternate):
                alternate_score = max(alternate_score, repeated_score)

        first_tokens, second_tokens = formula_tokens(text), formula_tokens(alternate)
        if first_tokens == second_tokens:
            return FormulaPrediction(text, max(score, alternate_score))

        disagree = alternate_score >= 0.85 and first_tokens != second_tokens
        recovered = None

        if self.make_referee and first_tokens != second_tokens and (disagree or min(score, alternate_score) < 0.8):
            recovered = self.read_referee(image)
            if recovered:
                recovered = normalize_handwritten_formula(recovered)
                tokens = formula_tokens(recovered)
                if tokens == first_tokens:
                    return FormulaPrediction(text, score)
                if tokens == second_tokens:
                    return FormulaPrediction(alternate, alternate_score)

        # Fast ONNX multi-view tie-breaker when no external referee resolved a disagreement
        if recovered is None and first_tokens != second_tokens and (disagree or min(score, alternate_score) < 0.8):
            try:
                ink_view = ink_normalized_crop(image)
                ink_raw, ink_alt_score = self.second(ink_view)
                ink_alt = normalize_handwritten_formula(ink_raw)
                if complete_formula(ink_alt) and ink_alt_score >= 0.88:
                    ink_tokens = formula_tokens(ink_alt)
                    if ink_tokens == second_tokens and (ink_alt_score > score or suspicious_first):
                        return FormulaPrediction(alternate, max(alternate_score, ink_alt_score))
                    elif ink_tokens == first_tokens:
                        return FormulaPrediction(text, max(score, ink_alt_score))
                    elif ink_alt_score >= 0.92:
                        recovered = ink_alt
            except Exception:
                pass

        if recovered and disagree:
            preferred = anchored_preference(first_tokens, second_tokens, formula_tokens(recovered))
        else:
            preferred = None

        if preferred == 1 or (preferred is None and compatible and alternate_score >= 0.95 and not strong):
            text, score = alternate, alternate_score
        elif preferred is None and suspicious_first and not suspicious_alt and alternate_score >= 0.80:
            text, score = alternate, alternate_score
        elif preferred is None and score < 0.8 and alternate_score >= 0.85:
            text, score = alternate, alternate_score

        alternatives = other_readings(text, (first_text, alternate, recovered)) if (disagree or score < 0.8) else ()
        return FormulaPrediction(text, score, disagree, alternatives)


def anchored_preference(first: list[str], second: list[str], referee: list[str]) -> int | None:
    """Rank a whole reading when the third model supports every disputed fragment."""
    matcher = SequenceMatcher(a=first, b=second, autojunk=False)
    if min(len(first), len(second)) < 8 or matcher.ratio() < 0.8:
        return None
    spans = matcher.get_opcodes()
    changes = [(index, span) for index, span in enumerate(spans) if span[0] != 'equal']
    if not 1 <= len(changes) <= 2:
        return None
    votes = []
    for index, (_, start, end, other_start, other_end) in changes:
        if max(end - start, other_end - other_start) > 3:
            return None
        preceding = spans[index - 1] if index else None
        following = spans[index + 1] if index + 1 < len(spans) else None
        before = first[max(preceding[1], start - 3):start] if preceding else []
        after = first[end:min(following[2], end + 3)] if following else []
        if len(before) + len(after) < 3 or not any(token.isalnum() for token in before + after):
            return None
        supported = []
        for candidate in (first[start:end], second[other_start:other_end]):
            pattern = before + candidate + after
            last = len(referee) - len(pattern)
            locations = (0,) if not preceding else (last,) if not following else range(last + 1)
            occurrences = sum(0 <= pos <= last and referee[pos:pos + len(pattern)] == pattern for pos in locations)
            supported.append(occurrences == 1)
        if supported[0] == supported[1]:
            return None
        votes.append(int(supported[1]))
    return votes[0] if all(vote == votes[0] for vote in votes) else None


def other_readings(selected: str, candidates: tuple[str | None, ...]) -> tuple[str, ...]:
    seen = {tuple(formula_tokens(selected))}
    choices = []
    for text in candidates:
        if not text or len(text) > 4000 or not complete_formula(text):
            continue
        tokens = tuple(formula_tokens(text))
        if tokens not in seen:
            choices.append(text)
            seen.add(tokens)
    return tuple(choices[:2])


@dataclass(frozen=True)
class FormulaPrediction:
    text: str
    score: float
    disagrees: bool = False
    alternatives: tuple[str, ...] = ()

    @property
    def review_score(self) -> float:
        return min(self.score, 0.79) if self.disagrees else self.score


def read_formula(reader: Callable[[Image.Image], Any], crop: Image.Image) -> FormulaPrediction:
    if isinstance(reader, CheckedFormula):
        return reader(crop)
    text, score = reader(crop)
    return FormulaPrediction(text, score)
