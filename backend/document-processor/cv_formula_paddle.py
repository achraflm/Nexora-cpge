"""Offline reader for official PP-FormulaNet+ inference weights."""

from contextlib import redirect_stdout
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps
from tokenizers import Tokenizer

from model_registry import ModelRegistry


class PaddleFormulaNet:
    """Wrapper for official PP-FormulaNet_plus-S / plus-M Paddle inference graphs."""

    def __init__(self, directory: Path):
        directory = Path(directory)
        metadata = json.loads((directory / 'config.json').read_text(encoding='utf-8'))
        tokenizer_cfg = metadata['PostProcess']['character_dict']['fast_tokenizer_file']
        self.tokenizer = Tokenizer.from_str(json.dumps(tokenizer_cfg))
        self.eos = self.tokenizer.token_to_id('</s>')
        if self.eos is None:
            raise ValueError('PP-FormulaNet+ end token is missing')

        with redirect_stdout(sys.stderr):
            from paddle.inference import Config, create_predictor

            config = Config(str(directory / 'inference.json'), str(directory / 'inference.pdiparams'))
            config.disable_gpu()
            config.disable_mkldnn()
            config.switch_ir_optim(False)
            config.set_cpu_math_library_num_threads(2)
            config.disable_glog_info()
            self.predictor = create_predictor(config)
        self.input = self.predictor.get_input_handle(self.predictor.get_input_names()[0])
        self.output = self.predictor.get_output_handle(self.predictor.get_output_names()[0])

    @classmethod
    def cached(cls, directory: Path) -> 'PaddleFormulaNet':
        resolved = str(Path(directory).resolve())
        return ModelRegistry.get_or_create('paddle_formula', resolved, lambda: cls(Path(resolved)))

    def __call__(self, image: Image.Image) -> str:
        gray = image.convert('L')
        minimum, maximum = gray.getextrema()
        if minimum == maximum:
            return ''
        contrast = ImageOps.autocontrast(gray)
        ink = contrast.point(lambda value: 255 if value < 200 else 0).getbbox()
        if not ink:
            return ''
        stroke_image = ImageOps.contain(gray.crop(ink), (384, 384), Image.Resampling.BILINEAR)
        canvas = Image.new('L', (384, 384), 255)
        canvas.paste(stroke_image, ((384 - stroke_image.width) // 2, (384 - stroke_image.height) // 2))
        image_data = ((np.asarray(canvas, dtype=np.float32) / 255.0 - 0.7931) / 0.1738)[None, None]
        with redirect_stdout(sys.stderr):
            self.input.copy_from_cpu(image_data)
            self.predictor.run()
            tokens = self.output.copy_to_cpu().reshape(-1).tolist()
        if -1 in tokens:
            tokens = tokens[:tokens.index(-1)]
        if self.eos in tokens:
            tokens = tokens[:tokens.index(self.eos)]
        return self.tokenizer.decode(tokens).strip()
