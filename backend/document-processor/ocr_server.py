"""Persistent HTTP OCR microservice for Nexora Next Vision (Docker & Production)."""

from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sys
import threading
import time
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cv2
from cv_scan import MAX_BYTES, MAX_SIDE, process_image_bytes, warmup_models


def create_handler(models: Path, default_max_side: int, default_formula_models: str, default_device: str, state: dict):
    infer_lock = threading.Lock()

    class OcrHandler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, fmt: str, *args) -> None:
            sys.stderr.write(f'[ocr-engine] {fmt % args}\n')
            sys.stderr.flush()

        def _send_json(self, status: int, payload: dict) -> None:
            body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode('utf-8')
            self.send_response(status)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path in ('/healthz', '/readyz'):
                self._send_json(
                    200,
                    {
                        'ok': True,
                        'warmed': state['warmed'],
                        'engine': 'Nexora Next Vision',
                        'modelsDir': str(models),
                    },
                )
                return
            self._send_json(404, {'error': 'Not found'})

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path != '/recognize':
                self._send_json(404, {'error': 'Not found'})
                return
            try:
                length = int(self.headers.get('Content-Length', '0'))
            except ValueError:
                self._send_json(400, {'error': 'Invalid Content-Length'})
                return
            if length <= 0 or length > MAX_BYTES:
                self._send_json(400, {'error': 'Invalid image size'})
                return

            qs = parse_qs(parsed.query)
            max_side = int(qs.get('max_side', [str(default_max_side)])[0])
            formula_models = qs.get('formula_models', [default_formula_models])[0]
            layout_device = qs.get('layout_device', [default_device])[0]
            preprocess = qs.get('preprocess', ['standard'])[0]
            if not 640 <= max_side <= MAX_SIDE:
                max_side = default_max_side

            source = self.rfile.read(length)
            t0 = time.perf_counter()
            try:
                with infer_lock:
                    result = process_image_bytes(
                        source,
                        models,
                        max_side=max_side,
                        preprocess=preprocess,
                        formula_models=formula_models,
                        layout_device=layout_device,
                    )
                elapsed = time.perf_counter() - t0
                sys.stderr.write(
                    f'[ocr-engine] recognized {len(result.get("blocks", []))} blocks in {elapsed:.2f}s ({result.get("engine", "")})\n'
                )
                sys.stderr.flush()
                self._send_json(200, result)
            except Exception as exc:
                sys.stderr.write(f'[ocr-engine] error: {exc}\n')
                sys.stderr.flush()
                self._send_json(422, {'error': str(exc)})

    return OcrHandler


def main() -> None:
    cv2.setNumThreads(min(4, max(2, (os.cpu_count() or 4) // 4)))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--models', required=True, type=Path)
    parser.add_argument('--host', default='0.0.0.0')
    parser.add_argument('--port', type=int, default=4008)
    parser.add_argument('--max-side', type=int, default=1800)
    parser.add_argument('--formula-models', choices=('ensemble', 'primary'), default='ensemble')
    parser.add_argument('--layout-device', choices=('cpu', 'auto'), default='cpu')
    parser.add_argument('--warmup', action='store_true')
    args = parser.parse_args()

    state = {'warmed': False}
    if args.warmup:
        def _warm() -> None:
            t0 = time.perf_counter()
            warmup_models(args.models, formula_models=args.formula_models, layout_device=args.layout_device)
            state['warmed'] = True
            sys.stderr.write(f'[ocr-engine] models warmed in {time.perf_counter() - t0:.2f}s\n')
            sys.stderr.flush()

        threading.Thread(target=_warm, daemon=True).start()

    handler = create_handler(args.models, args.max_side, args.formula_models, args.layout_device, state)
    server = ThreadingHTTPServer((args.host, args.port), handler)
    sys.stderr.write(f'[ocr-engine] listening on http://{args.host}:{args.port} (models={args.models})\n')
    sys.stderr.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
