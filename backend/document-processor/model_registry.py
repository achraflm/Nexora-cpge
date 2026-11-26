"""Configurable model registry, execution profiles (CPU / GPU) and session cache for Nexora Next Vision."""

from __future__ import annotations

from dataclasses import dataclass, field
import json
import os
from pathlib import Path
import sys
from typing import Any, Callable, Protocol


@dataclass(frozen=True)
class ExecutionProfile:
    """Hardware execution profile for ONNX Runtime and auxiliary engines."""

    name: str = 'cpu'
    device: str = 'cpu'  # 'cpu', 'cuda', 'dml', or 'auto'
    intra_op_num_threads: int = 4
    inter_op_num_threads: int = 1
    enable_mem_pattern: bool = True
    allow_spinning: bool = True

    @classmethod
    def from_env(cls, device_override: str | None = None) -> 'ExecutionProfile':
        device = (device_override or os.environ.get('NEXORA_VISION_DEVICE') or 'cpu').strip().lower()
        default_intra = min(8, max(2, (os.cpu_count() or 4) // 2))
        intra = int(os.environ.get('NEXORA_ORT_INTRA_THREADS', str(default_intra)))
        inter = int(os.environ.get('NEXORA_ORT_INTER_THREADS', '1'))
        name = 'gpu' if device in {'cuda', 'dml', 'gpu', 'auto'} else 'cpu'
        return cls(
            name=name,
            device=device,
            intra_op_num_threads=max(1, min(16, intra)),
            inter_op_num_threads=max(1, min(4, inter)),
            allow_spinning=os.environ.get('NEXORA_ORT_SPINNING', '1') != '0',
        )


class TextRecognizerProtocol(Protocol):
    """Common interface for printed and handwritten line recognizers."""

    def __call__(self, image: Any) -> tuple[str, float]:
        ...


class FormulaRecognizerProtocol(Protocol):
    """Common interface for mathematical expression recognizers."""

    def __call__(self, image: Any) -> Any:
        ...


@dataclass(frozen=True)
class ModelInventory:
    """Discovered model weights inside a configured model root directory."""

    root: Path
    has_ppocr_v5: bool
    has_ppocr_v3: bool
    has_htr_joint: bool
    has_mfd_15: bool
    has_mfr_15: bool
    has_formulanet: bool
    paddle_variant: tuple[str, str] | None
    has_rapid_latex: bool
    custom_config: dict[str, Any] = field(default_factory=dict)

    @property
    def has_any_formula_recognizer(self) -> bool:
        return self.has_mfr_15 or self.has_formulanet or self.paddle_variant is not None or self.has_rapid_latex

    @property
    def has_any_text_recognizer(self) -> bool:
        return self.has_ppocr_v5 or self.has_ppocr_v3


PADDLE_MODEL_NAMES: dict[str, str] = {
    'plus-m': 'PP-FormulaNet_plus-M',
    'plus-s': 'PP-FormulaNet_plus-S',
}
PADDLE_MODEL_FILES: tuple[str, ...] = ('inference.json', 'inference.pdiparams', 'config.json')
RAPID_FORMULA_WEIGHTS: dict[str, str] = {
    'encoder_path': 'encoder.onnx',
    'decoder_path': 'decoder.onnx',
    'image_resizer_path': 'image_resizer.onnx',
    'tokenizer_json': 'tokenizer.json',
}


def inspect_models_dir(models_dir: Path) -> ModelInventory:
    """Inspect a model directory without hardcoding a single monolithic model set."""
    root = Path(models_dir)
    custom_config: dict[str, Any] = {}
    config_file = root / 'model_config.json'
    if config_file.is_file():
        try:
            custom_config = json.loads(config_file.read_text(encoding='utf-8'))
        except Exception:
            custom_config = {}

    has_ppocr_v5 = (root / 'ch_PP-OCRv4_det_mobile.onnx').is_file() and (root / 'latin_PP-OCRv5_rec_mobile.onnx').is_file()
    has_ppocr_v3 = (root / 'latin_PP-OCRv3_rec_mobile.onnx').is_file()

    htr_path = root / 'htr-joint.onnx'
    has_htr_joint = htr_path.is_file() and htr_path.with_suffix('.ready').is_file()

    has_mfd_15 = (root / 'formula-detector.onnx').is_file()

    mfr_dir = root / 'mfr-1.5'
    has_mfr_15 = all((mfr_dir / name).is_file() for name in ('model.ready', 'encoder_model.onnx', 'decoder_model.onnx', 'tokenizer.json'))

    fnet_dir = root / 'formulanet-onnx'
    has_formulanet = all((fnet_dir / name).is_file() for name in ('model.ready', 'model.onnx', 'config.json'))

    paddle_variant: tuple[str, str] | None = None
    for folder, label in PADDLE_MODEL_NAMES.items():
        pdir = root / folder
        if (pdir / 'model.ready').is_file() and all((pdir / f).is_file() for f in PADDLE_MODEL_FILES):
            paddle_variant = (folder, label)
            break

    has_rapid_latex = all((root / filename).is_file() for filename in RAPID_FORMULA_WEIGHTS.values())

    return ModelInventory(
        root=root,
        has_ppocr_v5=has_ppocr_v5,
        has_ppocr_v3=has_ppocr_v3,
        has_htr_joint=has_htr_joint,
        has_mfd_15=has_mfd_15,
        has_mfr_15=has_mfr_15,
        has_formulanet=has_formulanet,
        paddle_variant=paddle_variant,
        has_rapid_latex=has_rapid_latex,
        custom_config=custom_config,
    )


class ModelRegistry:
    """Process-wide singleton cache for ONNX sessions and recognition engines.

    Prevents re-initializing ONNX Runtime sessions and tokenizers across multi-page jobs.
    """

    _onnx_sessions: dict[tuple[str, str, int, int], Any] = {}
    _components: dict[tuple[str, str], Any] = {}

    inspect_models_dir = staticmethod(inspect_models_dir)

    @classmethod
    def clear_cache(cls) -> None:
        cls._onnx_sessions.clear()
        cls._components.clear()

    @classmethod
    def get_or_create(cls, category: str, key: str, factory: Callable[[], Any]) -> Any:
        cache_key = (category, key)
        if cache_key not in cls._components:
            cls._components[cache_key] = factory()
        return cls._components[cache_key]

    @classmethod
    def load_onnx_session(cls, path: Path, device: str = 'cpu', profile: ExecutionProfile | None = None) -> Any:
        import onnxruntime as ort

        resolved = str(Path(path).resolve())
        prof = profile or ExecutionProfile.from_env(device)
        cache_key = (resolved, prof.device, prof.intra_op_num_threads, prof.inter_op_num_threads)
        if cache_key in cls._onnx_sessions:
            return cls._onnx_sessions[cache_key]

        options = ort.SessionOptions()
        options.intra_op_num_threads = prof.intra_op_num_threads
        options.inter_op_num_threads = prof.inter_op_num_threads
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        if not prof.allow_spinning:
            options.add_session_config_entry('session.intra_op.allow_spinning', '0')
            options.add_session_config_entry('session.inter_op.allow_spinning', '0')

        available = ort.get_available_providers()
        accelerator = next(
            (name for name in ('CUDAExecutionProvider', 'DmlExecutionProvider') if name in available),
            None,
        )

        want_accel = prof.device in {'auto', 'gpu', 'cuda', 'dml'}
        if want_accel and accelerator:
            if accelerator == 'DmlExecutionProvider':
                options.enable_mem_pattern = False
                options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
            try:
                session = ort.InferenceSession(resolved, sess_options=options, providers=[accelerator, 'CPUExecutionProvider'])
                cls._onnx_sessions[cache_key] = session
                return session
            except (RuntimeError, ValueError):
                print('Layout accelerator unavailable. Using CPU.', file=sys.stderr)

        session = ort.InferenceSession(resolved, sess_options=options, providers=['CPUExecutionProvider'])
        cls._onnx_sessions[cache_key] = session
        return session
