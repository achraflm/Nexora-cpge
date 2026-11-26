"""Run native inference or score saved predictions against annotated pages."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from time import perf_counter

from corpus import image_path, load_manifest
from evaluate_regions import evaluate_regions

HERE = Path(__file__).resolve().parent


def check_rendering(jobs):
    equations = [block for job in jobs for block in job['blocks'] if block['kind'] == 'EQUATION']
    if not equations:
        return
    env = os.environ.copy()
    env.setdefault('DOCUMENT_WORKER_MODULES', str(HERE.parent.parent / 'frontend/package.json'))
    script = """
import { readFileSync } from 'node:fs';
import { safeEquation } from './equation.mjs';
console.log(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map(safeEquation)));
"""
    result = subprocess.run(['node', '--input-type=module', '-e', script], cwd=HERE, env=env,
                            input=json.dumps([block['text'] for block in equations]).encode(),
                            capture_output=True, check=True, timeout=45)
    for block, rendered in zip(equations, json.loads(result.stdout), strict=True):
        block['rendered'] = rendered


def run_page(page, args):
    path = image_path(args.images, page['image'])
    command = [
        sys.executable, '-I', str(HERE / 'cv_scan.py'),
        '--models', str(args.models),
        '--max-side', str(args.max_side),
        '--preprocess', args.preprocess,
        '--formula-models', args.formula_models,
        '--layout-device', args.layout_device,
        '--profile',
    ]
    start = perf_counter()
    with path.open('rb') as source:
        proc = subprocess.run(command, stdin=source, capture_output=True, timeout=180)
    if proc.returncode:
        raise RuntimeError(f"Recognition failed for {page['document_id']}/{page['page']} with code {proc.returncode}")
    job = json.loads(proc.stdout)
    job.pop('pages')  # Keep evaluations free of image and preview bytes.
    return {**job, 'document_id': page['document_id'], 'page': page['page'], 'seconds': perf_counter() - start}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--split', choices=('train', 'validation', 'test'), default='test')
    parser.add_argument('--images', type=Path)
    parser.add_argument('--models', type=Path)
    parser.add_argument('--predictions', type=Path, required=True)
    parser.add_argument('--score-only', action='store_true')
    parser.add_argument('--preprocess', choices=('standard', 'raw'), default='standard')
    parser.add_argument('--formula-models', choices=('ensemble', 'primary'), default='ensemble')
    parser.add_argument('--layout-device', choices=('cpu', 'auto'), default='cpu')
    parser.add_argument('--max-side', type=int, default=1800)
    args = parser.parse_args()
    if not args.score_only and not (args.images and args.models):
        parser.error('--images and --models are required for inference')
    pages = [page for page in load_manifest(args.manifest, args.images) if page['split'] == args.split]
    if not pages:
        parser.error('the requested split has no pages')
    if args.score_only:
        jobs = json.loads(args.predictions.read_text(encoding='utf-8'))['pages']
    else:
        jobs = []
        for page in pages:
            jobs.append(run_page(page, args))
            print(f"Processed {page['document_id']}/{page['page']}", file=sys.stderr, flush=True)
    check_rendering(jobs)
    if not args.score_only:
        values = {
            'split': args.split,
            'preprocess': args.preprocess,
            'formula_models': args.formula_models,
            'layout_device': args.layout_device,
            'max_side': args.max_side,
            'pages': jobs,
        }
        with args.predictions.open('x', encoding='utf-8') as output:
            json.dump(values, output, ensure_ascii=False, indent=2)
    keyed = {(job['document_id'], job['page']): job for job in jobs}
    if len(keyed) != len(jobs):
        raise ValueError('duplicate prediction page')
    print(json.dumps(evaluate_regions(pages, keyed), indent=2))


if __name__ == '__main__':
    main()
