"""Generate the 2026-11-30 Korean driving test bank from the official public PDF.

Use Python 3.11+, pypdfium2==5.13.0 and Pillow. See docs/LICENSE_GUIDE.md.
This is an offline editorial tool, never part of the Next.js build.
"""
import hashlib
import io
import json
import re
import sys
from pathlib import Path

import pypdfium2 as pdf
from PIL import Image

SHA256 = '1bfb6ce0c96539645833a2a426c23e10508da28eef8c071d62524b7c5c13ec0e'
OUT = Path(__file__).resolve().parents[2] / 'public' / 'bank' / '20261130'
VIDEOS = json.loads(Path(__file__).with_name('videos.json').read_text(encoding='utf-8'))
EXTRAS = {125: [434], 132: [461], 320: [964], 326: [982, 982]}
# At these soft wraps PDFium drops a space present in the PDF content stream.
WORD_BREAKS = {
    11: ['최고정격출력\n11킬로와트', '「자전거\n이용 활성화'],
    115: ['전동기가\n작동하지'], 128: ['자동차등의\n운전자는'],
    184: ['각 목에\n따른 위반'], 232: ['직전’에\n정지하여야'],
    270: ['차로를\n양보하여야'], 414: ['위치를\n파악할'],
    569: ['있도록\n설치된'], 920: ['구간\n또는 장소'],
}


def ensure(ok, hint):
    if not ok:
        raise ValueError(hint)


def clean(text):
    # Hancom wraps a word without a space and a sentence with a trailing space.
    return re.sub(r'\s+', ' ', text.replace('\n', '').replace('\uf000', '"')).strip()


def page_text(text):
    # PDFium sometimes turns a paragraph break into a single space. Restore
    # short lines and lists using the original glyph positions (right edge ~782).
    raw = text.get_text_range()
    ensure(len(raw) == text.count_chars(), 'Unexpected character offsets')

    def boundary(m):
        left = text.get_charbox(m.start() - 1)
        right = text.get_charbox(m.end())
        if left[3] - right[3] > 10 and (left[2] < 770 or
                re.match(r'[①-⑳※○-]|[1-9]\.\s', raw[m.end():]) or
                raw[:m.start()].endswith(('다.', ').'))):
            return '\u2029' + m[0].replace('\r', '')
        return m[0].replace('\r', '')

    return re.sub(r'(?<=\S)\s+(?=\S)', boundary, raw).replace('\r', '')


def comparison(text, data):
    # The 18 cells on p.306 form two columns of rules with opposing meanings.
    # Use the cell bounds instead of splitting on spaces or bullet counts.
    x = [209, 269, 448, 628]
    y = [790, 769, 724, 702, 669, 648, 602]
    rows = [[clean(text.get_text_bounded(a, bottom, b, top).replace('\r', ''))
             for a, b in zip(x, x[1:])] for top, bottom in zip(y, y[1:])]
    caption = clean(text.get_text_bounded(206, 790, 631, 811))
    intro, rest = data['explanation'].split('구분 회전교차로(')
    flat = ''.join(''.join(row) for row in rows) + caption
    ensure(re.sub(r'\s', '', flat) == re.sub(r'\s', '', '구분 회전교차로(' + rest), 'Table on p.306')
    rows[5][1] = rows[5][1].replace('이내•', '이내\n•')
    data['explanation'] = intro.strip()
    data['table'] = dict(caption=caption, headers=rows[0], rows=rows[1:])


def parse_question(number, page, block):
    for wrap in WORD_BREAKS.get(number, []):
        ensure(block.count(wrap) == 1, f'Word boundary {number}')
        block = block.replace(wrap, wrap.replace('\n', ' '))
    question, solution = block.split('■ 정답')
    question = question.replace('\u2029', '')
    match = re.fullmatch(r'\s*[：:]\s*([1-5])(?:\s*[.,]\s*([1-5]))?\s*■\s*(.*)', solution, re.S)
    ensure(match, f'Answer {number}')
    answers = [int(digit) for digit in match.groups()[:2] if digit]
    explanation = match[3]
    if number != 418:  # This item credits the disaster portal instead of using the usual heading.
        ensure(explanation.startswith('해설'), f'Missing explanation label {number}')
        explanation = re.sub(r'^해설\s*[:：]?\s*', '', explanation)
    prompt, *context = question.split('■')
    prompt = re.sub(r'^ *\d+ *\.', '', prompt)
    if number in (39, 466):
        prompt = prompt.replace('ⓛ', '①', 1)
    if number == 931:
        # The source's two image labels are text outside the JPEG on page 309.
        ensure(prompt.rstrip().endswith(' A B'), 'Sign figure labels')
        prompt = prompt.rstrip()[:-4]
        context = ['왼쪽 표지는 A, 오른쪽 표시는 B입니다.']
    labels = '①②③④⑤' if 681 <= number <= 865 else '①②③④'
    ensure(''.join(re.findall('[①②③④⑤]', prompt)) == labels, f'Choice labels {number}')
    question, *choices = [clean(part) for part in re.split('[①②③④⑤]', prompt)]
    ensure(question and all(choices) and max(answers) <= len(choices), f'Incomplete {number}')
    ensure(answers == sorted(set(answers)), f'Duplicate answers {number}')
    # Separate run-in enumerations without changing their wording or numbering.
    explanation = re.sub(r'(?<=다\.)(?=2\. |[②③] |18세 )', '\u2029', explanation)
    paragraphs = (clean(p) for p in explanation.split('\u2029'))
    data = dict(id=number, page=page, prompt=question, choices=choices,
                answers=answers, explanation='\n'.join(filter(None, paragraphs)))
    if context:
        data['context'] = [clean(c) for c in context if clean(c)]
    if 966 <= number <= 1000:
        ensure('홈페이지 참조' in question, f'Video {number}')
        data['video'] = VIDEOS[str(number)]
    return data


def figures(page, pn, items):
    # There is one stimulus per illustrated item. Additional explanation-only
    # figures on four specific pages must never appear before grading.
    owners = [(q, 'figure') for q in items if 681 <= q['id'] <= 965]
    for qid in EXTRAS.get(pn, []):
        owners.append((next(q for q in items if q['id'] == qid), 'notes'))
    images = sorted(page.get_objects(filter=[3]), key=lambda obj: (-round(obj.get_bounds()[3]), obj.get_bounds()[0]))
    if pn == 320:
        owners[2], owners[3] = owners[3], owners[2]
    ensure(len(images) == len(owners), f'Figure count on page {pn}')
    for obj, (q, field) in zip(images, owners):
        if obj.get_filters() == ['DCTDecode']:
            data = bytes(obj.get_data(decode_simple=True))
            suffix = 'jpg'
        else:
            ensure(pn == 125, f'Unknown image encoding {pn}')
            stream = io.BytesIO()
            obj.get_bitmap().to_pil().save(stream, format='PNG')
            data, suffix = stream.getvalue(), 'png'
        with Image.open(io.BytesIO(data)) as img:
            img.load()
            width, height = img.size
        stem = str(q['id'])
        if field == 'notes':
            stem += '-note-' + str(len(q.setdefault(field, [])) + 1)
        name = stem + '.' + suffix
        meta = dict(file=name, width=width, height=height)
        if field == 'notes':
            q[field].append(meta)
        else:
            q[field] = meta
        yield name, data


def extract(file):
    ensure(hashlib.sha256(file.read_bytes()).hexdigest() == SHA256, 'Unexpected edition. Review the new PDF before importing.')
    result, media = [], {}
    with pdf.PdfDocument(file) as doc:
        ensure(len(doc) == 382, 'Page count')
        for pn, page in enumerate(doc, 1):
            text = page.get_textpage()
            source = page_text(text)
            start = len(result) + 1
            parts, pos = [], 0
            for n in range(start, start + source.count('■ 정답')):
                m = re.search(rf'(?m)^ *{n} *\.', source[pos:])
                ensure(m, f'Missing number {n}')
                parts.append(pos + m.start())
                pos = source.index('■ 정답', pos + m.end()) + len('■ 정답')
            ensure(parts and parts[0] == 0, f'Unexpected content on page {pn}')
            items = [parse_question(start + j, pn, source[a:b])
                     for j, (a, b) in enumerate(zip(parts, parts[1:] + [len(source)]))]
            if pn == 306:
                comparison(text, next(q for q in items if q['id'] == 921))
            text.close()
            media.update(figures(page, pn, items))
            result.extend(items)
            page.close()
    ensure(len(result) == 1136 and len(media) == 290, 'Check edition and image mappings')
    ensure(sum(len(q['answers']) == 2 for q in result) == 302, 'Multiple answers')
    ensure(all(q['explanation'] or q.get('notes') for q in result), 'Missing explanation')
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in media.items():
        (OUT / name).write_bytes(data)
    lines = [json.dumps(q, ensure_ascii=False, separators=(',', ':')) for q in result]
    (OUT / 'questions.json').write_bytes(('[\n' + ',\n'.join(lines) + '\n]\n').encode('utf-8'))
    print(len(result), 'questions,', len(media), 'images,', sum(map(len, media.values())), 'image bytes')


if __name__ == '__main__':
    extract(Path(sys.argv[1]))
