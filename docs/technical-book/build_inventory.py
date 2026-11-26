"""Build source-backed appendices and short, verified listings for the book."""
from hashlib import sha256
from pathlib import Path
import json
import re

BOOK = Path(__file__).resolve().parent
ROOT = BOOK.parents[1]
SERVICES = ROOT / "backend/services"
DOMAINS = {
    "auth-user-service": "auth", "catalog-course-service": "catalog",
    "exam-submission-service": "exam", "analytics-streak-service": "analytics",
    "admin-contact-service": "contact", "adaptive-qcm-service": "qcm",
}
NEST = ("identity", "academic-content", "communication", "student-analytics",
        "document-processing", "adaptive-qcm")


def path(file):
    return file.relative_to(ROOT).as_posix()


def write(name, content):
    target = BOOK / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content.rstrip() + "\n", encoding="utf-8", newline="\n")


def read(file):
    return file.read_text(encoding="utf-8-sig")


def code(value):
    # URL literals allow internal breaks on long source paths and identifiers.
    assert "{" not in value and "}" not in value and "%" not in value, value
    return rf"\code{{{value}}}"


samples = {
    "gateway": ("backend/gateway/src/app.ts", "app.use(cors", 9),
    "redis": ("backend/gateway/src/redis-quota-store.ts", "local count =", 10),
    "auth-register": ("backend/services/auth-user-service/src/auth.service.ts", "export async function register(", 6),
    "auth-refresh": ("backend/services/auth-user-service/src/auth.service.ts", "const consumed = await tx.refreshToken.updateMany", 7),
    "jwt": ("backend/services/auth-user-service/src/tokens.ts", "export function signAccessToken", 8),
    "catalog-attempt": ("backend/services/catalog-course-service/src/published-courses.ts", "const result = await tx.exerciseAttempt.createMany", 11),
    "exam-submit": ("backend/services/exam-submission-service/src/study-work.service.ts", "export async function saveStudyWork", 13),
    "analytics-read": ("backend/services/analytics-streak-service/src/activity-sources.ts", "export async function loadBusinessActivity", 4),
    "contact-reply": ("backend/services/admin-contact-service/src/ticket-service.ts", "export function replyToTicket", 10),
    "qcm": ("backend/services/adaptive-qcm-service/src/adaptive-engine.ts", "export function updateMastery", 9),
    "worker": ("backend/services/exam-submission-service/src/workspace/domain.ts", "export function matchesJob", 3),
    "frontend": ("frontend/app/api/study/route.ts", "export async function POST", 13),
    "health-test": ("backend/gateway/src/health.test.ts", "const ready = await request()", 8),
    "prisma": ("backend/services/exam-submission-service/prisma/schema.prisma", "model DigitalVersion", 13),
    "constraint": ("backend/services/catalog-course-service/prisma/migrations/0_baseline/migration.sql", 'ALTER TABLE "educational_resources"\n', 3),
    "nest-gateway": ("microservices/gateway/src/app.module.ts", "  @Get(':service')", 13),
}
samples.update({
    f"nest-{name}": (f"microservices/services/{name}/src/app.module.ts", "@Controller", 6)
    for name in NEST
})


def snippets():
    manifest = {}
    for name, (relative, anchor, size) in samples.items():
        lines = read(ROOT / relative).splitlines()
        indices = [i for i, row in enumerate(lines) if (row.lstrip() + "\n").startswith(anchor.lstrip())]
        assert len(indices) == 1, (name, indices)
        start = indices[0]
        excerpt = "\n".join(lines[start:start + size]) + "\n"
        assert len(excerpt.splitlines()) == size, name
        assert not re.search(r"(?i)(password|secret)_?\s*(=|:)\s*['\"][^'\"]+", excerpt), name
        write(f"code-examples/{name}.txt", excerpt)
        write(f"code-examples/{name}.tex",
              rf"\src{{{relative}}}" + "\n" +
              rf"\lstinputlisting[firstnumber={start + 1}]{{code-examples/{name}.txt}}")
        manifest[name] = dict(path=relative, first=start + 1, last=start + size,
                              sha256=sha256(excerpt.encode()).hexdigest())
    write("code-examples/manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False))
    return manifest


def api_index():
    document = [r"\chapter{Index des routes Express}",
                r"Les chemins sont ceux des services. Le Gateway préfixe les routes métier avec \code{/api}. "
                r"Les routes \code{/internal} ont un appelant dédié et ne figurent pas dans la table de routage publique. "
                r"Le tableau référence les déclarations statiques et les rôles explicites. Le tiret indique une route sans rôle particulier dans cet index. "
                r"Les chapitres précisent les gardes de session et de propriété."]
    mounts = {"workspaceRouter": "/exams/workspace", "studyWorkRouter": "/exams/study-work",
              "classicalProblems": "/catalog/classical-problems", "educationalResources": "/catalog/educational-resources",
              "chapterMaterials": "/catalog/chapter-materials", "publishedCourses": "/catalog", "router": ""}
    route = re.compile(r"^(\w+)\.(get|post|put|patch|delete)\((.*)")
    count = 0
    for service, domain in DOMAINS.items():
        document.append(rf"\section{{{domain}}}")
        for file in sorted((SERVICES / service / "src").rglob("*.ts")):
            if "generated" in file.parts or file.name.endswith((".test.ts", ".integration.ts")):
                continue
            rows = []
            for number, line in enumerate(read(file).splitlines(), 1):
                match = route.match(line)
                if not match or match[1] not in mounts:
                    continue
                router, method, rest = match.groups()
                raw = rest.partition(", async")[0]
                literal = re.match(r"'([^']+)'", raw)
                if literal:
                    endpoints = [literal[1]]
                elif raw.startswith("["):
                    endpoints = re.findall(r"'(/[^']+)'", raw.split("]", 1)[0])
                elif raw.startswith("paths"):
                    suffix = re.search(r"'+(/[^']+)'", raw)
                    endpoints = [p + (suffix[1] if suffix else "")
                                 for p in ("/contact/tickets/:id", "/contact/admin/tickets/:id")]
                else:
                    raise AssertionError((file, number, raw))
                status = "501" if re.search(r",\s*todo\b", rest) else "Active"
                guard = re.search(r"requireUser\('(STUDENT|ADMIN)'\)", rest)
                role = guard[1] if guard else ""
                for endpoint in endpoints:
                    full = (mounts[router] + endpoint).rstrip("/") or "/"
                    inherited = ("ADMIN" if full.startswith("/contact/admin") else
                                 "STUDENT" if router == "workspaceRouter" else "")
                    rows.append(f"{method.upper()} & {code(full)} & {number} & {status} & {role or inherited or '—'}" + r" \\")
                    count += 1
            if rows:
                document.extend([rf"\src{{{path(file)}}}", r"\begin{longtable}{@{}l L{.48\linewidth}r l l@{}}",
                                 r"\toprule Verbe & Chemin & Ligne & État & Rôle\\\midrule\endhead",
                                 *rows, r"\bottomrule\end{longtable}"])
    write("chapters/15-api-index.tex", "\n".join(document))
    return count


def dictionary():
    output = [r"\chapter{Dictionnaire du modèle physique et logique}",
              r"\code{?} désigne un champ facultatif, \code{[]} une liste et \code{@map} le nom physique. "
              r"Les relations Prisma sans colonne propre figurent pour permettre la navigation dans le client. "
              r"Les annotations de relation, index, défauts et noms sont transcrites depuis les déclarations Prisma. "
              r"Le chapitre sur la base explique où chercher les contraintes SQL supplémentaires.\par"]
    models = enums = 0
    body = re.compile(r"^(model|enum) (\w+) \{\n(.*?)^\}", re.M | re.S)
    for service, domain in DOMAINS.items():
        file = SERVICES / service / "prisma/schema.prisma"
        contents = read(file)
        output.extend([rf"\section{{Schéma {domain}}}", rf"\src{{{path(file)}}}"])
        for match in body.finditer(contents):
            kind, name, block = match.groups()
            models += kind == "model"
            enums += kind == "enum"
            line = contents[:match.start()].count("\n") + 1
            output.append(rf"\subsection*{{{name}}}")
            fields = [s.strip().split("//", 1)[0].rstrip() for s in block.splitlines()]
            fields = [field for field in fields if field]
            if kind == "enum":
                output.append(", ".join(code(field) for field in fields) + ".")
                continue
            output.append(rf"Déclaration à la ligne {line}.")
            output.extend([r"\begin{longtable}{@{}L{.26\linewidth}L{.24\linewidth}L{.43\linewidth}@{}}",
                           r"\toprule Champ & Type & Contraintes ou relation \\\midrule\endhead"])
            annotations = []
            for field in fields:
                if field.startswith("@@"):
                    annotations.append(code(field))
                    continue
                attribute, data_type, *rest = field.split(maxsplit=2)
                output.append(f"{code(attribute)} & {code(data_type)} & {code(rest[0]) if rest else ''}" + r" \\")
            output.extend([r"\bottomrule\end{longtable}", " \\\\ ".join(annotations) + r"\par"])
    write("chapters/16-data-dictionary.tex", "\n".join(output))
    return models, enums


def source_inventory():
    output = [r"\chapter{Inventaire des migrations, tests et réglages}",
              r"\section{Migrations Express en ordre lexical}",
              r"Chaque série est autonome. Les fichiers SQL voisins des schémas sont des références historiques, sauf indication contraire dans les commandes actives."]
    migrations = 0
    for service, domain in DOMAINS.items():
        directory = SERVICES / service / "prisma"
        output.append(rf"\subsection*{{{domain}}}")
        for file in sorted(directory.glob("migrations/*/migration.sql")):
            ddl = read(file)
            # Summarize the migration without copying data statements or credentials.
            operations = [ddl.count("CREATE TABLE "), ddl.count("CREATE INDEX ") + ddl.count("CREATE UNIQUE INDEX "),
                          len(re.findall(r"\bFOREIGN KEY\b", ddl))]
            output.append(rf"\src{{{path(file)}}}" + f"{operations[0]} créations de tables, {operations[1]} créations d’index explicites et {operations[2]} déclarations de clés étrangères.\n")
            migrations += 1
        for file in sorted(directory.glob("*.sql")):
            output.append(rf"\src{{{path(file)}}}")
    output.append(r"\section{Suites repérées dans le dépôt}")
    for area in ("backend/gateway/src", "backend/services", "backend/document-processor/test", "frontend/tests", "microservices/scripts"):
        names = [path(f) for f in sorted((ROOT / area).rglob("*")) if f.is_file()
                 and "generated" not in f.parts and re.search(r"(?:\.test\.|\.integration\.|_test\.py$|check\.mjs$)", f.name)]
        output.extend([rf"\subsection*{{{code(area)}}}", *(rf"\src{{{name}}}" for name in names)])
    output.append(r"\section{Noms déclarés dans les fichiers d’exemple}")
    for entry in ("backend/.env.example", "frontend/.env.example", "microservices/.env.example"):
        output.append(rf"\src{{{entry}}}")
        keys = re.findall(r"^(?:#\s*)?([A-Z][A-Z0-9_]*)=", read(ROOT / entry), re.M)
        output.append(", ".join(code(key) for key in keys) + ".")
    write("chapters/17-source-inventory.tex", "\n".join(output))
    return migrations


if __name__ == "__main__":
    excerpts = snippets()
    routes = api_index()
    models, enums = dictionary()
    migrations = source_inventory()
    (BOOK / "output/chapters").mkdir(parents=True, exist_ok=True)
    (BOOK / "output/microservices").mkdir(exist_ok=True)
    print(f"{len(excerpts)} excerpts, {routes} routes, {models} models, {enums} enums, {migrations} migration files")
