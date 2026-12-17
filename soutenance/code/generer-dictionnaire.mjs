import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const repo = resolve(process.argv[2] || '.')
const output = resolve(process.argv[3] || 'soutenance/dictionnaire.tex')
const domains = [
  ['auth', 'auth-user-service'],
  ['catalog', 'catalog-course-service'],
  ['exam', 'exam-submission-service'],
  ['analytics', 'analytics-streak-service'],
  ['contact', 'admin-contact-service'],
  ['qcm', 'adaptive-qcm-service'],
]
const literal = value => '\\texttt{\\detokenize{' + value + '}}'
const chunks = ['% Généré à partir des schémas Prisma de la branche de soutenance.']
let count = 0

for (const [domain, service] of domains) {
  const file = 'backend/services/' + service + '/prisma/schema.prisma'
  const schema = await readFile(resolve(repo, file), 'utf8')
  const models = [...schema.matchAll(/^model (\w+) \{\r?\n([\s\S]*?)^\}/gm)]
  assert.ok(models.length, 'Schéma vide : ' + file)
  const names = new Set(models.map(([, name]) => name))
  count += models.length
  chunks.push('\\subsection{Schéma ' + domain + ' (' + models.length + ' tables)}')
  chunks.push('\\noindent{\\small Schéma source\\enspace\\nolinkurl{' + file + '}}\\par')
  for (const [, name, body] of models) {
    const table = body.match(/@@map\("([^"]+)"\)/)?.[1] ?? name
    const rows = []
    for (const line of body.split(/\r?\n/)) {
      const field = line.trim().match(/^(\w+)\s+([\w]+(?:\[\]|\?)?)(?:\s+(.*))?$/)
      if (!field) continue
      const [, column, type, attrs = ''] = field
      if (names.has(type.replace(/\[\]|\?/g, ''))) continue
      const labels = []
      if (attrs.includes('@id')) labels.push('PK')
      if (attrs.includes('@unique')) labels.push('unique')
      if (attrs.includes('@default')) labels.push('défaut')
      if (attrs.includes('@updatedAt')) labels.push('horodatage automatique')
      const storage = attrs.match(/@db\.(\w+(?:\(\d+(?:,\s*\d+)?\))?)/)?.[1]
      const sqlType = storage ? type + ' / ' + storage : type
      rows.push([literal(column), literal(sqlType), labels.join(', ') || (type.endsWith('?') ? 'nullable' : 'requis')].join(' & ') + ' \\\\')
    }
    const constraints = [...body.matchAll(/^\s*@@(id|unique|index)\((.*)\)\s*$/gm)]
    const references = [...body.matchAll(/^\s*(\w+)\s+([\w?]+)\s+@relation\(fields:\s*\[([^\]]+)\],\s*references:\s*\[([^\]]+)\]/gm)]
    const identifier = { id: 'PK composite', unique: 'Unique', index: 'Index' }
    const wrap = value => '\\nolinkurl{' + value + '}'
    chunks.push('\\par\\medskip\\noindent\\textbf{' + name + '}\\enspace Table SQL ' + literal(table) + '.\\par\\nopagebreak[4]')
    if (constraints.length || references.length) {
      const rules = [
        ...constraints.map(([, kind, value]) => identifier[kind] + ' ' + wrap(value)),
        ...references.map(([, , target, local, foreign]) =>
          'FK ' + wrap(local) + ' vers ' + wrap(target.replace('?', '') + '.' + foreign)),
      ]
      chunks.push('{\\raggedright ' + rules.join('. ') + '.\\par}')
    }
    chunks.push('\\begin{longtable}{@{}p{.34\\linewidth}p{.35\\linewidth}p{.21\\linewidth}@{}}',
      '\\toprule Champ & Type Prisma / type natif & Attributs \\\\ \\midrule \\endhead',
      ...rows, '\\bottomrule\\end{longtable}')
  }
}
await writeFile(output, chunks.join('\n') + '\n')
console.log(count + ' tables documentées.')
