"""Conservative comparison of formula transcriptions."""

import re


_MATH_STRUCTURES = re.compile(r'\\(?:frac|dfrac|tfrac|sqrt|int|iint|oint|lim|sum|prod|begin)(?![A-Za-z])')
_FORMATTING = {r'\left', r'\right', r'\limits', r'\displaystyle', r'\,', r'\!', r'\;', r'\:', r'\quad', r'\qquad'}
_ALIASES = {r'\rightarrow': r'\to', r'\dots': r'\ldots', r'\dfrac': r'\frac', r'\tfrac': r'\frac'}
_NAMED_OPERATORS = {'sin', 'cos', 'tan', 'cot', 'sinh', 'cosh', 'tanh', 'coth', 'log', 'ln', 'lim', 'exp', 'min', 'max'}


def complete_formula(text):
    if not text.strip() or text.endswith('\\'):
        return False
    if re.search(r'(?<!\\)[_^]\s*(?:$|[}&])|\\(?:dfrac|tfrac|frac)\s*(?:\{\s*\}|\{[^{}]*\}\s*\{\s*\})', text):
        return False
    level = 0
    for character in re.sub(r'\\[{}]', '', text):
        if character == '{':
            level += 1
        elif character == '}':
            level -= 1
            if level < 0:
                return False
    return level == 0


def formula_structures(text):
    return {_ALIASES.get(token, token) for token in _MATH_STRUCTURES.findall(text)}


def formula_tokens(text):
    """Compare math tokens without removing numbers, operators or bounds."""
    def named_operator(match):
        name = ''.join(match[1].split())
        return '\\' + name if name in _NAMED_OPERATORS else match[0]

    text = re.sub(r'\\operatorname\s*\{([A-Za-z\s]+)\}', named_operator, text)
    text = re.sub(r'\.\s*\.\s*\.', r'\\ldots', text)
    text = re.sub(r'([_^])\s*\{\s*([A-Za-z0-9])\s*\}', r'\1\2', text)
    tokens = re.findall(r'\\text\s*\{(?:[^{}\\]|\\.)*\}|\\[A-Za-z]+|\\.|[^\s]', text)
    tokens = [r'\text{' + ' '.join(token.split('{', 1)[1][:-1].split()) + '}'
              if token.startswith(r'\text') and '{' in token else token for token in tokens]
    return [_ALIASES.get(token, token) for token in tokens if token not in _FORMATTING]
