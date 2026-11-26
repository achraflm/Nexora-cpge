"""Evaluate or adapt an offline vision-encoder-decoder checkpoint on reviewed crops."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import platform

from corpus import image_path, load_manifest
from formula_text import formula_tokens
from ocr_metrics import distance, normalized, ratio


def examples(pages, images, task):
    sets = {'train': [], 'validation': [], 'test': []}
    for page in pages:
        for region in page['regions']:
            label = region.get('latex') if task == 'math' else region.get('text') if region.get('handwritten') else None
            if label and (task == 'math') == (region['kind'] == 'EQUATION') and region['kind'] not in {'TABLE', 'FIGURE'}:
                sets[page['split']].append((image_path(images, page['image']), region['bbox'], label))
    return sets


def text_metrics(labels, predictions, task):
    if task == 'math':
        references = [formula_tokens(label) for label in labels]
        hypotheses = [formula_tokens(value) for value in predictions]
        edit = sum(distance(ref, hyp) for ref, hyp in zip(references, hypotheses, strict=True))
        return {'exact': ratio(sum(ref.strip() == hyp.strip() for ref, hyp in zip(labels, predictions, strict=True)), len(labels)),
                'normalized_exact': ratio(sum(a == b for a, b in zip(references, hypotheses, strict=True)), len(labels)),
                'token_error_rate': ratio(edit, sum(map(len, references)))}
    references = [normalized(label) for label in labels]
    hypotheses = [normalized(value) for value in predictions]
    return {
        'cer': ratio(sum(distance(ref, hyp) for ref, hyp in zip(references, hypotheses, strict=True)), sum(map(len, references))),
        'wer': ratio(sum(distance(ref.split(), hyp.split()) for ref, hyp in zip(references, hypotheses, strict=True)),
                     sum(len(label.split()) for label in references)),
    }


def run(args, config, splits):
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['TRANSFORMERS_OFFLINE'] = '1'
    import numpy as np
    import torch
    import transformers
    from PIL import Image, ImageOps
    from peft import LoraConfig, PeftModel, get_peft_model
    from transformers import Seq2SeqTrainer, Seq2SeqTrainingArguments, TrOCRProcessor, VisionEncoderDecoderModel, set_seed

    checkpoint = Path(config['checkpoint']).resolve(strict=True)
    if not checkpoint.is_dir():
        raise ValueError('checkpoint must be a local directory with safetensors weights')
    set_seed(config['seed'])
    accelerator = torch.cuda.is_available() and not args.cpu
    weights = {}
    for path in sorted(checkpoint.glob('*.safetensors')):
        with path.open('rb') as stream:
            weights[path.name] = hashlib.file_digest(stream, 'sha256').hexdigest()
    runtime = {'python': platform.python_version(), 'torch': torch.__version__, 'transformers': transformers.__version__,
               'device': torch.cuda.get_device_name(0) if accelerator else 'cpu', 'weights_sha256': weights}
    (args.output / 'runtime.json').write_text(json.dumps(runtime, indent=2), encoding='utf-8')
    processor = TrOCRProcessor.from_pretrained(checkpoint, local_files_only=True, use_fast=False)
    model = VisionEncoderDecoderModel.from_pretrained(checkpoint, local_files_only=True, use_safetensors=True)
    if args.adapter:
        model = PeftModel.from_pretrained(model, args.adapter, local_files_only=True)
    elif not args.evaluate:
        model = get_peft_model(model, LoraConfig(
            r=config['lora_rank'], lora_alpha=config['lora_alpha'],
            target_modules=config['lora_targets'], lora_dropout=config['lora_dropout'],
        ))
    max_length = config['max_target_tokens']

    class Crops:
        def __init__(self, entries):
            self.entries = entries
            self.labels = processor.tokenizer([label for _, _, label in entries], truncation=False).input_ids if entries else []
            if any(len(tokens) > max_length for tokens in self.labels):
                raise ValueError('An annotation exceeds max_target_tokens. Increase the limit or correct its region.')

        def __len__(self):
            return len(self.entries)

        def __getitem__(self, index):
            path, (x, y, w, h), _ = self.entries[index]
            with Image.open(path) as source:
                crop = ImageOps.exif_transpose(source).crop((x, y, x+w, y+h)).convert('RGB')
            pixels = processor(images=crop, return_tensors='pt').pixel_values[0]
            return {'pixel_values': pixels, 'input_ids': self.labels[index]}

    def collate(batch):
        labels = processor.tokenizer.pad({'input_ids': [entry['input_ids'] for entry in batch]},
                                         return_attention_mask=True, return_tensors='pt')
        return {'pixel_values': torch.stack([entry['pixel_values'] for entry in batch]),
                'labels': labels.input_ids.masked_fill(labels.attention_mask == 0, -100)}

    chosen = args.evaluate if args.evaluate else 'validation'
    references = [entry[2] for entry in splits[chosen]]

    def metrics(result):
        ids = result.predictions
        pad = processor.tokenizer.pad_token_id
        predictions = processor.batch_decode(np.where(ids < 0, pad, ids), skip_special_tokens=True)
        return text_metrics(references, predictions, config['task'])

    params = Seq2SeqTrainingArguments(
        output_dir=str(args.output), seed=config['seed'], data_seed=config['seed'],
        per_device_train_batch_size=config['batch_size'], per_device_eval_batch_size=1,
        gradient_accumulation_steps=config['accumulate'], num_train_epochs=config['epochs'],
        learning_rate=config['learning_rate'], warmup_ratio=config['warmup_ratio'],
        predict_with_generate=True, generation_max_length=max_length, generation_num_beams=1,
        fp16=accelerator, use_cpu=not accelerator, remove_unused_columns=False, label_names=['labels'],
        eval_strategy='epoch', save_strategy='epoch', save_total_limit=2, logging_steps=10,
        load_best_model_at_end=not args.evaluate, metric_for_best_model='cer' if config['task'] == 'text' else 'token_error_rate',
        greater_is_better=False, report_to=[],
    )
    trainer = Seq2SeqTrainer(model=model, args=params, data_collator=collate,
                            train_dataset=None if args.evaluate else Crops(splits['train']),
                            eval_dataset=Crops(splits[chosen]), compute_metrics=metrics)
    if not args.evaluate:
        trainer.train()
        trainer.save_model(str(args.output / 'adapter'))
        processor.save_pretrained(args.output / 'adapter')
        trainer.save_state()
    trainer.save_metrics(chosen, trainer.evaluate())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', type=Path)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--images', type=Path, required=True)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--prepare-only', action='store_true')
    parser.add_argument('--evaluate', choices=('validation', 'test'))
    parser.add_argument('--adapter', type=Path)
    parser.add_argument('--cpu', action='store_true')
    args = parser.parse_args()
    config = json.loads(args.config.read_text(encoding='utf-8'))
    if config.get('task') not in {'math', 'text'}:
        parser.error('task must be math or text')
    splits = examples(load_manifest(args.manifest, args.images), args.images, config['task'])
    counts = {key: len(value) for key, value in splits.items()}
    if args.prepare_only:
        print(json.dumps(counts))
        return
    if not args.output or (args.adapter and not args.evaluate):
        parser.error('--output is required and --adapter requires --evaluate')
    required = [args.evaluate] if args.evaluate else ['train', 'validation']
    if not all(splits[key] for key in required):
        parser.error('the requested splits need reviewed examples')
    if not config.get('revision'):
        parser.error('record the checkpoint revision in the run configuration')
    args.output.mkdir(parents=True, exist_ok=False)
    provenance = {'config': config, 'counts': counts, 'manifest_sha256': hashlib.sha256(args.manifest.read_bytes()).hexdigest()}
    (args.output / 'run.json').write_text(json.dumps(provenance, ensure_ascii=False, indent=2), encoding='utf-8')
    run(args, config, splits)


if __name__ == '__main__':
    main()
