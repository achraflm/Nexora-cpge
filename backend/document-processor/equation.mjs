import { createRequire } from 'node:module'

const require = createRequire(process.env.DOCUMENT_WORKER_MODULES || import.meta.url)
const katex = require('katex')

const commands = new Set((
  'frac dfrac tfrac nicefrac sqrt sum prod int iint oint lim liminf limsup log ln exp sin cos tan arcsin arccos arctan ' +
  'sinh cosh tanh coth cot sec csc arg Pr lvert rvert lVert rVert big Big bigg Bigg ' +
  'min max sup inf mod pmod gcd det ker dim left right langle rangle vert Vert ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho ' +
  'sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega ' +
  'infty partial nabla prime times cdot div pm mp le leq ge geq ne neq approx equiv sim propto ' +
  'in notin subset subseteq supset supseteq cup cap bigcup bigcap setminus to mapsto rightarrow leftarrow ' +
  'Rightarrow Leftarrow Leftrightarrow forall exists neg land lor mathbb mathbf mathcal mathrm ' +
  'overline underline hat widehat bar vec dot ddot ldots cdots dots quad qquad text cases ' +
  'limits nolimits operatorname boxed binom overset underset substack ell boldsymbol mathsf mathit ' +
  'enspace thinspace medspace thickspace doteq simeq hbar colon middle angle triangle perp parallel'
).split(' '))

export function equationIssue(equation) {
  if (!equation.trim() || equation.length > 4000 || /[%#$\u0000-\u0008\u007f]|\^\^/.test(equation)) return 'Formule vide ou caractères incompatibles.'
  if (/\\(?:[dt]?frac|sqrt)\s*(?:\[[^\]]*\]\s*)?\{\s*\}/.test(equation) ||
    /\\[dt]?frac\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*\{\s*\}/.test(equation)) return 'Fraction ou racine avec un argument vide.'
  const environments = /\\(?:begin|end)\{(?:array|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|smallmatrix|cases|aligned|gathered|split)\}/g
  const body = equation.replace(environments, '')
  const hasLayout = body !== equation
  if (!hasLayout && equation.includes('&')) return 'Alignement hors environnement mathématique.'
  const tokens = body.matchAll(/\\([A-Za-z]+|[^A-Za-z])/g)
  for (const [_, token] of tokens) {
    if (!commands.has(token) && !(token === '\\' && hasLayout) &&
      ![' ', ',', ';', ':', '!', '{', '}', '|', '_'].includes(token)) return 'Commande LaTeX incompatible avec l’export : \\' + token
  }
  if (equation.endsWith('\\')) return 'Commande LaTeX incomplète.'
  try {
    katex.renderToString(equation, { throwOnError: true, trust: false, maxExpand: 200, maxSize: 20 })
    return null
  } catch (error) {
    return error instanceof Error ? error.message.slice(0, 500) : 'Erreur KaTeX.'
  }
}

export function safeEquation(equation) {
  return equationIssue(equation) === null
}

export function repairEquationSyntax(source) {
  let text = source.trim().replace(/^\\\(([\s\S]*)\\\)$|^\\\[([\s\S]*)\\\]$/, (_, inline, display) => inline ?? display)
  text = text.replace(/\\(begin|end)\s*\{\s*align\*?\s*\}/g, '\\$1{aligned}')
  if (text !== source && safeEquation(text)) return text
  let level = 0
  for (const char of text.replace(/\\[{}]/g, '')) {
    if (char === '{') level++
    if (char === '}' && --level < 0) return null
  }
  if (level > 0 && level <= 3 && /[A-Za-z0-9)}]$/.test(text)) {
    const closed = text + '}'.repeat(level)
    if (safeEquation(closed)) return closed
  }
  return null
}
