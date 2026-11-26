"""Validate a local page manifest and optionally verify the image files."""

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath

SPLITS = {'train', 'validation', 'test'}
KINDS = {'TITLE', 'SECTION', 'DEFINITION', 'THEOREM', 'PROOF', 'PROBLEM', 'PART',
         'QUESTION', 'SUBQUESTION', 'TEXT', 'EQUATION', 'TABLE', 'FIGURE'}
DOCUMENT_TYPES = {'COURSE', 'TD_SUBMISSION', 'CONCOURS', 'PROBLEM', 'OTHER'}


def identifier(value):
    return isinstance(value, str) and bool(value.strip())


def positive_integer(value):
    return type(value) is int and value > 0


def image_path(root, image):
    parts = PurePosixPath(image)
    if not identifier(image) or parts.is_absolute() or '..' in parts.parts or ':' in image or '\\' in image:
        raise ValueError('invalid relative image path')
    root = root.resolve()
    target = (root / image).resolve()
    if not target.is_relative_to(root) or target == root:
        raise ValueError('image path escapes its root')
    return target


def validate_manifest(pages, root=None):
    if not isinstance(pages, list) or not pages:
        raise ValueError('manifest requires at least one annotated page')
    documents, writers, digests, identifiers = {}, {}, {}, set()
    for entry in pages:
        if not isinstance(entry, dict):
            raise ValueError('every page must be an object')
        document, writer = entry.get('document_id'), entry.get('writer_id')
        split, page = entry.get('split'), entry.get('page')
        if not all(identifier(entry.get(key)) for key in ('document_id', 'writer_id', 'source', 'rights', 'image')):
            raise ValueError('each page requires document_id, writer_id, provenance, rights and image')
        if split not in SPLITS or not positive_integer(page) or entry.get('document_type') not in DOCUMENT_TYPES:
            raise ValueError('invalid document type, split or page number')
        if (document, page) in identifiers:
            raise ValueError('duplicate document page')
        identifiers.add((document, page))
        if documents.setdefault(document, (split, writer)) != (split, writer):
            raise ValueError('document split or writer differs across its pages')
        if writers.setdefault(writer, split) != split:
            raise ValueError('writer crosses dataset splits')
        scope = entry.get('scope', list(KINDS))
        if not scope or not set(scope) <= KINDS:
            raise ValueError('invalid annotation scope')
        width, height = entry.get('width'), entry.get('height')
        if not positive_integer(width) or not positive_integer(height):
            raise ValueError('invalid image dimensions')
        path = image_path(root or Path.cwd(), entry['image'])
        if root is not None:
            from PIL import Image, ImageOps
            with Image.open(path) as image:
                if ImageOps.exif_transpose(image).size != (width, height):
                    raise ValueError(f'image dimensions differ from annotation for {document}/{page}')
            with path.open('rb') as image:
                digest = hashlib.file_digest(image, 'sha256').hexdigest()
            if digests.setdefault(digest, split) != split:
                raise ValueError('identical image crosses dataset splits')
        validate_regions(entry.get('regions'), width, height, set(scope))
    return pages


def validate_regions(regions, width, height, scope):
    if not isinstance(regions, list):
        raise ValueError('regions must be an array')
    ids, orders = set(), set()
    for region in regions:
        if not isinstance(region, dict):
            raise ValueError('every region must be an object')
        kind, region_id, order = region.get('kind'), region.get('id'), region.get('reading_order')
        if kind not in scope or not identifier(region_id) or region_id in ids:
            raise ValueError('duplicate ID or invalid region kind')
        if not positive_integer(order) or order in orders:
            raise ValueError('reading_order must be positive and unique per page')
        ids.add(region_id)
        orders.add(order)
        bbox = region.get('bbox')
        if not isinstance(bbox, list) or len(bbox) != 4 or any(type(i) is not int for i in bbox):
            raise ValueError('bbox requires four integer pixel values')
        x, y, w, h = bbox
        if min(x, y) < 0 or min(w, h) < 1 or x+w > width or y+h > height:
            raise ValueError('bbox exceeds its image')
        if kind == 'EQUATION' and not identifier(region.get('latex')):
            raise ValueError('equation requires nonempty latex')
        if kind not in {'EQUATION', 'FIGURE', 'TABLE'} and not identifier(region.get('text')):
            raise ValueError('text region requires a transcription')


def load_manifest(file, root=None):
    data = json.loads(file.read_text(encoding='utf-8-sig'))
    if not isinstance(data, dict) or data.get('schema_version') != 1:
        raise ValueError('unsupported manifest schema')
    return validate_manifest(data.get('pages'), root)


def write_previews(pages, images, output_dir):
    from PIL import Image, ImageDraw, ImageOps

    output_dir.mkdir(parents=True, exist_ok=False)
    rows = []
    for index, page in enumerate(pages, 1):
        with Image.open(image_path(images, page['image'])) as source:
            preview = ImageOps.exif_transpose(source).convert('RGB')
        draw = ImageDraw.Draw(preview)
        for item in page['regions']:
            x, y, w, h = item['bbox']
            color = '#6331d2' if item['kind'] == 'EQUATION' else '#007659'
            label = f"{item['reading_order']} {item['kind']}"
            draw.rectangle((x, y, x+w, y+h), outline=color, width=max(2, preview.width//450))
            left, top = x, max(0, y-18)
            draw.rectangle((left, top, left+draw.textlength(label)+6, top+15), fill=color)
            draw.text((left+2, top), label, fill='white')
        name = f'{index:04}.jpg'
        preview.thumbnail((1600, 1600))
        preview.save(output_dir / name, quality=90)
        rows.append({'preview': name, 'document_id': page['document_id'], 'page': page['page']})
    (output_dir / 'index.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--images', type=Path)
    parser.add_argument('--previews', type=Path, help='write annotated page previews in a new directory')
    args = parser.parse_args()
    pages = load_manifest(args.manifest, args.images)
    if args.previews:
        if not args.images:
            parser.error('--previews requires --images')
        write_previews(pages, args.images, args.previews)
    print(json.dumps({split: sum(page['split'] == split for page in pages) for split in sorted(SPLITS)}))
