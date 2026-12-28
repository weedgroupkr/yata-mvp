"""Independently check the published web bank against the Korean PDF using pypdf.

Run: python scripts/license-bank/verify.py official.pdf [export directory]
Does not import the generator or modify the assets. See docs/LICENSE_GUIDE.md.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

import pdfplumber
from PIL import Image
from pypdf import PdfReader

EDITION = '1bfb6ce0c96539645833a2a426c23e10508da28eef8c071d62524b7c5c13ec0e'
BANK = Path(__file__).resolve().parents[2] / 'public/bank/20261130'
NOTES = {434: 1, 461: 1, 964: 1, 982: 2}


def require(condition, location):
    if not condition:
        raise ValueError(f'PDF mismatch: {location}')


def compact(text):
    # Ignore layout whitespace and Hancom's private quotation glyph only.
    return re.sub(r'\s+', '', text.replace('\uf000', '"'))


def source_items(text, first, page):
    # Paragraphs may also start with numbered laws. This edition has at most
    # five questions per page. Require one whole answer block per question.
    numbers = [m for m in re.finditer(r'(?m)^[ \t]*(\d+) *\.', text)
               if first <= int(m[1]) < first + 5]
    require(numbers and len(numbers) == compact(text).count('■정답'), f'page {page} numbering')
    for i, m in enumerate(numbers):
        n = int(m[1])
        require(n == first + i, f'page {page} item {n}')
        end = numbers[i+1].start() if i+1 < len(numbers) else len(text)
        block = compact(text[m.end():end])
        key = re.fullmatch(r'(.+?)■정답[：:]([1-5](?:[.,][1-5])?)■(.*)', block)
        require(key, f'{n} key')
        prompt, *context = key[1].split('■')
        if n in (39, 466):
            prompt = prompt.replace('ⓛ', '①', 1)
        if n == 931:
            require(prompt.endswith('AB') and not context, '931 sign labels')
            prompt, context = prompt[:-2], ['왼쪽표지는A,오른쪽표시는B입니다.']
        labels = '①②③④⑤' if 681 <= n <= 865 else '①②③④'
        require(''.join(re.findall('[①-⑤]', prompt)) == labels, f'{n} choice order')
        stem, *options = re.split('[①-⑤]', prompt)
        explanation = key[3]
        if n != 418:
            require(explanation.startswith('해설'), f'{n} heading')
            explanation = re.sub('^해설[:：]?', '', explanation)
        yield n, stem, options, context, [int(a) for a in re.findall('[1-5]', key[2])], explanation


def verify(file, folder):
    require(hashlib.sha256(file.read_bytes()).hexdigest() == EDITION, 'unexpected edition')
    doc = PdfReader(file)
    items = json.loads((folder / 'questions.json').read_text(encoding='utf-8'))
    require(len(doc.pages) == 382 and len(items) == 1136, 'counts')
    digest = hashlib.sha256(json.dumps(items, ensure_ascii=False, separators=(',', ':')).encode())
    seen, count = 0, 0
    for pn, page in enumerate(doc.pages, 1):
        pictures = []
        for n, stem, options, context, answers, explanation in source_items(page.extract_text(), seen+1, pn):
            q = items[n-1]
            require((n, pn) == (q['id'], q['page']), f'{n} page')
            require(answers == q['answers'], f'{n} answers')
            require(stem == compact(q['prompt']), f'{n} prompt')
            require(options == list(map(compact, q['choices'])), f'{n} choices')
            require(context == list(map(compact, q.get('context', []))), f'{n} context')
            web = q['explanation']
            require(('table' in q) == (n == 921), f'{n} table')
            if n == 921:
                table = q['table']
                rows = [table['headers'], *table['rows']]
                require(len(rows) == 6 and all(len(row) == 3 and all(row) for row in rows), '921 cells')
                # Detect the grid by its ruling lines independently of PDFium's crop boxes.
                with pdfplumber.open(file, pages=[pn]) as pdf:
                    grids = [g for g in pdf.pages[0].extract_tables() if len(g) == 6]
                require(len(grids) == 1 and [[compact(v) for v in row] for row in grids[0]] ==
                        [[compact(v) for v in row] for row in rows], '921 cell positions')
                web += ''.join(cell for row in rows for cell in row) + table['caption']
            require(compact(web) == explanation and (explanation or n == 964), f'{n} explanation')
            require(('figure' in q) == (681 <= n <= 965), f'{n} figure')
            require(len(q.get('notes', [])) == NOTES.get(n, 0), f'{n} notes')
            if 'figure' in q:
                pictures.append((f'{n}.jpg', q['figure']))
            for index, note in enumerate(q.get('notes', []), 1):
                ext = 'png' if n == 434 else 'jpg'
                pictures.append((f'{n}-note-{index}.{ext}', note))
            seen += 1

        # Read paint operations, not the importer's image position sorting.
        if pictures or page['/Resources'].get('/XObject'):
            keys = [args[0] for args, op in page.get_contents().operations if op == b'Do']
            require(len(keys) == len(pictures), f'page {pn} image count')
            for ref, (name, meta) in zip(keys, pictures):
                obj = page['/Resources']['/XObject'][ref]
                require(meta['file'] == name, name)
                path = folder / name
                with Image.open(path) as img:
                    require(img.size == (meta['width'], meta['height']) == (obj['/Width'], obj['/Height']), name)
                    data = path.read_bytes()
                    require(obj.get_data() == (data if name.endswith('.jpg') else img.convert('RGB').tobytes()), name)
                digest.update(hashlib.sha256(data).digest())
                count += 1
    require(seen == 1136 and count == 290, 'coverage')
    print(f'{seen} answers and explanations, {count} images verified')
    print('Verified bank SHA-256:', digest.hexdigest())


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('pdf', type=Path)
    cli.add_argument('bank', type=Path, nargs='?', default=BANK)
    args = cli.parse_args()
    verify(args.pdf, args.bank)
