# -*- coding: utf-8 -*-
"""
Chuyển nội dung "ENW493c Tổng hợp ôn thi Writing.docx" (đã trích sang source.txt
bằng docx2txt.py) thành dữ liệu JSON có cấu trúc cho web app.

Chạy:  python -I tools/parse.py tools/source.txt tools/out/source_data.json
Nội dung tiếng Anh / tiếng Việt được giữ nguyên văn từ file nguồn.
"""
import sys, re, json

SRC = sys.argv[1]
OUT = sys.argv[2]
L = open(SRC, encoding='utf-8').read().split('\n')


# ----------------------------------------------------------------- helpers
def idx(prefix, start=0, exact=False):
    """Vị trí dòng đầu tiên (từ start) bắt đầu bằng prefix."""
    for i in range(start, len(L)):
        if (L[i] == prefix) if exact else L[i].startswith(prefix):
            return i
    raise KeyError(prefix)


def table(i):
    """i = vị trí dòng '<<TABLE>>' (hoặc dòng trước nó). Trả về (rows, end)."""
    while L[i] != '<<TABLE>>':
        i += 1
    rows = []
    j = i + 1
    while L[j] != '<</TABLE>>':
        rows.append([c.strip() for c in L[j].split(' || ')])
        j += 1
    return rows, j + 1


def next_table(i):
    return table(i)


def strip_style(s):
    return re.sub(r'^\[(Heading\d|ListParagraph)\] ', '', s)


def is_heading(s):
    return s.startswith('[Heading')


def list_items(i):
    """ListParagraph liên tiếp bắt đầu từ i."""
    out = []
    while i < len(L) and L[i].startswith('[ListParagraph]'):
        out.append(strip_style(L[i]))
        i += 1
    return out, i


def split_sentences(text):
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z\[“"])', text.strip())
    return [p.strip() for p in parts if p.strip()]


VI_CHARS = re.compile(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]', re.I)


def is_vi(s):
    return bool(VI_CHARS.search(s))


def split_en_vi(text):
    """'English sentence. Câu tiếng Việt.' -> (en, vi)"""
    sents = split_sentences(text)
    en = [s for s in sents if not is_vi(s)]
    vi = [s for s in sents if is_vi(s)]
    return ' '.join(en), ' '.join(vi)


def pair(cell):
    """'Save money – Tiết kiệm tiền' -> {en, vi}"""
    if ' – ' in cell:
        a, b = cell.split(' – ', 1)
        return {'en': a.strip(), 'vi': b.strip()}
    return {'en': cell.strip(), 'vi': ''}


def section_range(h_start, stop_prefixes=('[Heading1]', '[Heading2]')):
    j = h_start + 1
    while j < len(L) and not any(L[j].startswith(p) for p in stop_prefixes):
        j += 1
    return h_start, j


def generic_nodes(a, b):
    """Chuyển đoạn [a,b) thành danh sách node hiển thị (dùng cho phần tham khảo)."""
    nodes = []
    i = a
    while i < b:
        s = L[i]
        if s == '<<TABLE>>':
            rows, i = table(i)
            if len(rows) == 1 and len(rows[0]) == 1:
                parts = rows[0][0].split(' / ')
                nodes.append({'t': 'box', 'title': parts[0], 'items': parts[1:]})
            else:
                nodes.append({'t': 'table', 'rows': rows})
            continue
        m = re.match(r'^\[Heading(\d)\] (.*)$', s)
        if m:
            nodes.append({'t': 'h' + m.group(1), 'x': m.group(2)})
        elif s.startswith('[ListParagraph]'):
            nodes.append({'t': 'li', 'x': strip_style(s)})
        else:
            nodes.append({'t': 'p', 'x': s})
        i += 1
    return nodes


# ----------------------------------------------------------------- PEER roles
P_RE = re.compile(r'^(The first reason is that|A second reason is that|To start with|In addition|Firstly|Secondly|To begin with|Furthermore|Moreover|First and foremost)\b')
E_RE = re.compile(r'^(The reasoning is simple|Put another way|This matters because|What this means is that|This is because|In other words|This means|This can be explained)')
X_RE = re.compile(r'^(This can be seen when|A typical case is that|One illustration is that|Another illustration is that|For example|For instance|A clear example|A good example)')
R_RE = re.compile(r'^(The outcome is that|In the end|Because of this|Therefore|Over time|As a result|Consequently)')


def role_of(sent):
    if P_RE.match(sent): return 'P'
    if E_RE.match(sent): return 'E'
    if X_RE.match(sent): return 'X'
    if R_RE.match(sent): return 'R'
    return None


# ================================================================ PART A
def parse_part_a():
    a0 = idx('[Heading1] PHẦN A')
    a1 = idx('[Heading1] PHẦN B')
    out = {}
    rows, _ = table(idx('[Heading2] A1'))
    out['typeSigns'] = [dict(zip(['sign', 'type', 'body1', 'body2', 'opinion'], r)) for r in rows[1:]]
    out['typeSignsNote'] = L[idx('Nếu đề chỉ ghi "advantages and disadvantages"')]
    i = idx('[Heading2] A2')
    out['readExample'] = L[i + 1]
    rows, e = table(i)
    out['readSteps'] = [dict(zip(['step', 'what', 'q4'], r)) for r in rows[1:]]
    rows, e = table(idx('[Heading3] Từ lệnh thường gặp'))
    out['commandWords'] = [dict(zip(['phrase', 'vi', 'todo'], r)) for r in rows[1:]]
    rows, e = table(idx('[Heading3] Những chỗ dễ nhầm'))
    out['confusions'] = [dict(zip(['pair', 'how'], r)) for r in rows[1:]]
    rows, e = table(idx('[Heading3] Từ khó thường gặp'))
    out['hardWords'] = [dict(zip(['en', 'vi'], r)) for r in rows[1:]]
    rows, e = table(idx('[Heading2] A3'))
    out['plan60'] = [dict(zip(['time', 'task', 'detail'], r)) for r in rows[1:]]
    rows, e = table(idx('[Heading3] Phân bổ số từ'))
    out['wordAlloc'] = [dict(zip(['part', 'long', 'short'], r)) for r in rows[1:]]
    rows, e = table(e)
    out['shortenTip'] = rows[0][0].split(' / ')
    i = idx('[Heading2] A4')
    rows, e = table(i)
    out['peer'] = [dict(zip(['k', 'name', 'what', 'linkers'], r)) for r in rows[1:]]
    rules, e2 = list_items(e)
    out['rules'] = rules
    rows, e = table(idx('[Heading3] Hai ví dụ PEER'))
    hdr = rows[0]
    out['peerExamples'] = [
        {'title': hdr[1], 'steps': [{'k': r[0], 'en': r[1]} for r in rows[1:]]},
        {'title': hdr[2], 'steps': [{'k': r[0], 'en': r[2]} for r in rows[1:]]},
    ]
    out['nodes'] = generic_nodes(a0, a1)
    return out


# ================================================================ PART B
SEC_RE = re.compile(r'^(INTRODUCTION|BODY 1|BODY 2|CONCLUSION)\s+(\d+–\d+) từ(?:\s+\|\s+(.*))?$')


def parse_template_block(a, b):
    """Dòng a..b là template (sau '[Heading3] Template đầy đủ')."""
    parts = []
    cur = None
    label = None
    for i in range(a, b):
        s = L[i]
        m = SEC_RE.match(s)
        if m:
            key = {'INTRODUCTION': 'intro', 'BODY 1': 'body1', 'BODY 2': 'body2', 'CONCLUSION': 'conclusion'}[m.group(1)]
            cur = {'id': key, 'name': m.group(1), 'words': m.group(2), 'purpose': (m.group(3) or '').strip(), 'paras': []}
            parts.append(cur)
            continue
        if s.startswith('Background statement') or s.startswith('Thesis statement') or re.match(r'^Câu \d', s):
            label = s
            continue
        sents = split_sentences(s)
        if cur['id'] == 'intro':
            kind = 'background' if label and (label.startswith('Background') or label.startswith('Câu 1')) else 'thesis'
            cur['paras'].append({'kind': kind, 'label': label, 'sents': [{'en': x, 'role': kind} for x in sents]})
            label = None
        elif cur['id'] == 'conclusion':
            cur['paras'].append({'kind': 'conclusion', 'sents': [{'en': x, 'role': 'conclusion'} for x in sents]})
        else:
            first = sents[0]
            pos = len(cur['paras'])
            if P_RE.match(first) and pos in (1, 2):
                kind = 'point'
                ss = [{'en': x, 'role': role_of(x) or 'P'} for x in sents]
            elif pos >= 3 or first.startswith('Therefore'):
                kind = 'key'
                ss = [{'en': x, 'role': 'key'} for x in sents]
            else:
                kind = 'lead'
                ss = [{'en': x, 'role': 'lead'} for x in sents]
            cur['paras'].append({'kind': kind, 'sents': ss})
    return parts


def parse_part_b():
    b0 = idx('[Heading1] PHẦN B')
    c0 = idx('[Heading1] PHẦN C')
    intro_rows, e = table(b0)
    general = []
    for piece in intro_rows[0][0].split(' / '):
        if general and general[-1].count('(') > general[-1].count(')'):
            general[-1] += ' / ' + piece
        else:
            general.append(piece)
    rows, e = table(e)
    qmap = [dict(zip(['q', 'topic', 'template'], r)) for r in rows[1:]]
    types = []
    heads = [i for i in range(b0, c0) if L[i].startswith('[Heading2] B')]
    heads.append(c0)
    for k in range(len(heads) - 1):
        a, b = heads[k], heads[k + 1]
        title = strip_style(L[a])
        code = title.split('.')[0]
        t = {'code': code, 'title': title, 'meta': L[a + 1]}
        i = idx('[Heading3] Khi nào dùng', a)
        t['when'], _ = list_items(i + 1)
        rows, _ = table(idx('[Heading3] Thay gì vào mẫu', a))
        t['fill'] = [dict(zip(['slot', 'what', 'example'], r + [''] * (3 - len(r)))) for r in rows[1:]]
        ts = idx('[Heading3] Template đầy đủ', a) + 1
        te = idx('Đoạn nền tím', ts)
        t['parts'] = parse_template_block(ts, te)
        rows, _ = table(idx('[Heading3] Bản rút gọn', a))
        t['short'] = {'body1': rows[0][1], 'body2': rows[1][1]}
        t['notes'], _ = list_items(idx('[Heading3] Lưu ý', a) + 1)
        types.append(t)
    return {'general': general, 'questionMap': qmap, 'types': types}


# ================================================================ PART C
def parse_part_c():
    c0 = idx('[Heading1] PHẦN C')
    d0 = idx('[Heading1] PHẦN D')
    out = {'intro': L[c0 + 1]}
    rows, _ = table(idx('[Heading3] C1.'))
    out['summary'] = [{'name': r[0], 'pos': pair(r[1]), 'neg': pair(r[2])} for r in rows[1:]]
    rows, _ = table(idx('[Heading3] C2.'))
    out['bodyByType'] = [dict(zip(['type', 'body1', 'body2'], r)) for r in rows[1:]]
    rows, _ = table(idx('[Heading3] C3.'))
    out['vertical'] = [dict(zip(['aspect', 'explain', 'example', 'result'], r)) for r in rows[1:]]
    i = idx('[Heading3] C4.')
    out['causeSolutionIntro'] = L[i + 1]
    rows, _ = table(i)
    out['causeSolution'] = [{'aspect': r[0], 'cause': pair(r[1]), 'solution': pair(r[2])} for r in rows[1:]]
    rows, _ = table(idx('[Heading3] C5.'))
    out['explainStructures'] = [{'en': r[0], 'vi': r[1]} for r in rows[1:]]
    i = idx('[Heading3] C6.')
    out['resultIntro'] = L[i + 1]
    rows, _ = table(i)
    out['resultMap'] = [{'main': r[0], 'result': r[1]} for r in rows[1:]]
    i = idx('[Heading3] C7.')
    out['conclusionIntro'] = L[i + 1]
    rows, e = table(i)
    out['conclusionTable'] = rows
    out['conclusionExample'] = L[e]
    rows, e = table(e)
    out['studyNote'] = rows[0][0].split(' / ')
    # C8: 12 khía cạnh chi tiết
    aspects = []
    heads = [i for i in range(idx('[Heading2] C8.'), d0) if re.match(r'^\[Heading3\] \d\d  ', L[i])]
    for h in heads:
        name = strip_style(L[h])
        m = re.match(r'^(\d\d)\s+(\S+) – (.*)$', name)
        a = {'no': m.group(1), 'id': m.group(2).lower(), 'en': m.group(2).title(), 'vi': m.group(3).capitalize(), 'title': name}
        rows, e = table(h)
        sec = None
        groups = {'idea': [], 'main': [], 'result': []}
        for r in rows[1:]:
            if len(r) == 1:
                sec = {'CHIỀU NGANG': 'idea', 'MAIN IDEA': 'main', 'RESULT': 'result'}[r[0].split(':')[0]]
                continue
            groups[sec].append({'pos': pair(r[0]), 'neg': pair(r[1])})
        a.update(groups)
        rows, e = table(e)
        sec = None
        g2 = {'explain': [], 'example': []}
        for r in rows[1:]:
            if len(r) == 1:
                sec = 'explain' if r[0].startswith('EXPLANATION') else 'example'
                continue
            g2[sec].append({'en': r[0], 'vi': r[1]})
        a.update(g2)
        rows, e = table(e)
        hdr = rows[0]
        a['peer'] = []
        for col, pol in ((1, 'pos'), (2, 'neg')):
            a['peer'].append({'polarity': pol, 'title': hdr[col],
                              'steps': {r[0]: r[col] for r in rows[1:]}})
        aspects.append(a)
    out['aspects'] = aspects
    return out


# ================================================================ PART D
def parse_part_d():
    d0 = idx('[Heading1] PHẦN D')
    e0 = idx('[Heading1] PHẦN E')
    out = {'intro': L[d0 + 1]}
    rows, _ = table(idx('[Heading2] D1.'))
    out['methods'] = [dict(zip(['method', 'how', 'src', 'para'], r)) for r in rows[1:]]
    rows, _ = table(idx('[Heading2] D2.'))
    out['structures'] = [dict(zip(['group', 'src', 'para', 'note'], r)) for r in rows[1:]]
    i = idx('[Heading2] D3.')
    out['synonymNote'] = L[i + 1]
    rows, _ = table(i)
    syn = []
    for r in rows[1:]:
        syn.append({'en': r[0], 'alt': r[1], 'vi': r[2]})
        syn.append({'en': r[3], 'alt': r[4], 'vi': r[5]})
    out['synonyms'] = syn
    rows, _ = table(idx('[Heading2] D4.'))
    out['phrases'] = [{'en': r[0], 'alt': r[1]} for r in rows[1:]]
    rows, _ = table(idx('[Heading2] D5.'))
    d5 = []
    for r in rows[1:]:
        para, how = r[2].split(' / ', 1)
        d5.append({'type': r[0], 'src': r[1], 'para': para, 'how': how})
    out['byType'] = d5
    i = idx('[Heading2] D6.')
    rows, e = table(i)
    out['dontConfuse'] = [{'a': r[0], 'b': r[1]} for r in rows[1:]]
    j = idx('5 câu hỏi tự kiểm tra', e)
    out['selfCheck'], k = list_items(j + 1)
    out['wordFormTip'] = L[k]
    out['nodes'] = generic_nodes(d0, e0)
    return out


# ================================================================ PART E
def parse_part_e():
    e0 = idx('[Heading1] PHẦN E')
    f0 = idx('[Heading1] PHẦN F')
    rows, _ = table(idx('[Heading3] Lỗi thường gặp'))
    errors = [{'wrong': r[0], 'right': r[1]} for r in rows[1:]]
    return {'nodes': generic_nodes(e0, f0), 'errors': errors}


# ================================================================ PART F
def parse_part_f():
    f0 = idx('[Heading1] PHẦN F')
    g0 = idx('[Heading1] PHẦN G')
    out = {'intro': L[f0 + 1]}
    groups = []
    heads = [i for i in range(f0, g0) if re.match(r'^\[Heading3\] \d+\. ', L[i])]
    for h in heads:
        name = strip_style(L[h])
        m = re.match(r'^(\d+)\. (.*?) – (.*)$', name)
        rows, e = table(h)
        items = [{'no': int(r[0]), 'en': r[1], 'vi': r[2]} for r in rows[1:]]
        ex = []
        if L[e].startswith('Ví dụ:'):
            body = L[e][len('Ví dụ:'):].strip()
            if ' / ' in body:
                for part in body.split(' / '):
                    ex.append({'en': part.strip(), 'vi': ''})
            else:
                en, vi = split_en_vi(body)
                ex.append({'en': en, 'vi': vi})
        groups.append({'no': int(m.group(1)), 'en': m.group(2), 'vi': m.group(3), 'items': items, 'examples': ex})
    out['groups'] = groups
    rows, _ = table(idx('[Heading3] Ghép cụm từ'))
    out['combine'] = [dict(zip(['s', 'struct', 'phrase'], r)) for r in rows[1:]]
    rows, _ = table(idx('[Heading2] F2.'))
    out['linkers'] = [{'func': r[0], 'items': [x.strip() for x in re.split(r',\s(?![^()]*\))', r[1]) if x.strip()]} for r in rows[1:]]
    i = idx('[Heading2] F3.')
    out['formalNote'] = L[i + 1]
    rows, _ = table(i)
    out['formal'] = [{'informal': r[0], 'formal': r[1], 'vi': r[2]} for r in rows[1:]]
    rows, _ = table(idx('[Heading2] F4.'))
    out['academic'] = [{'en': r[0], 'vi': r[1], 'use': r[2]} for r in rows[1:]]
    return out


# ================================================================ PART G
def parse_part_g():
    g0 = idx('[Heading1] PHẦN G')
    h0 = idx('[Heading1] PHẦN H')
    out = {}
    rows, _ = table(g0)
    out['when'] = rows[0][0].split(' / ')

    def banks(h2):
        a = idx(h2)
        b = idx('[Heading2]', a + 1)
        res = []
        i = a
        while True:
            try:
                k = idx('<<TABLE>>', i)
            except KeyError:
                break
            if k >= b:
                break
            rows, i = table(k)
            cat = rows[0][0]
            items = []
            for r in rows[1:]:
                it = {'en': r[0], 'vi': r[1]}
                if len(r) > 2:
                    it['ex'] = r[2]
                items.append(it)
            res.append({'cat': cat, 'items': items})
        return res
    out['causes'] = banks('[Heading2] G1.')
    out['benefits'] = banks('[Heading2] G2.')
    out['drawbacks'] = banks('[Heading2] G3.')
    out['solutions'] = banks('[Heading2] G4.')
    # G5 mẫu nâng cao
    adv = []
    a = idx('[Heading2] G5.')
    heads = [i for i in range(a, h0) if L[i].startswith('[Heading3]')]
    try:
        end_tbl = idx('<<TABLE>>', heads[-1])
        if end_tbl > h0: end_tbl = None
    except Exception:
        end_tbl = None
    heads.append(end_tbl if end_tbl is not None else h0)
    for k in range(len(heads) - 1):
        s, e = heads[k], heads[k + 1]
        name = strip_style(L[s])
        parts = []
        i = s + 1
        while i < e:
            hdr = L[i]
            body = L[i + 1]
            m = re.match(r'^(INTRODUCTION|BODY 1|BODY 2|CONCLUSION)(?: \((.*)\))?$', hdr)
            parts.append({'name': m.group(1), 'focus': m.group(2) or '', 'sents': [{'en': x} for x in split_sentences(body)]})
            i += 2
        adv.append({'name': name, 'parts': parts})
    out['advanced'] = adv
    if end_tbl is not None:
        rows, _ = table(end_tbl)
        out['plan'] = rows[0][0].split(' / ')
    else:
        out['plan'] = []
    return out


# ================================================================ PART H
def parse_part_h():
    h0 = idx('[Heading1] PHẦN H')
    i0 = idx('[Heading1] PHẦN I')
    rows, _ = table(h0)
    overview = {r[0]: dict(zip(['q', 'topic', 'type', 'words', 'source'], r)) for r in rows[1:]}
    qs = []
    heads = [i for i in range(h0, i0) if re.match(r'^\[Heading2\] Q\d+\.', L[i])]
    heads.append(i0)
    for k in range(len(heads) - 1):
        a, b = heads[k], heads[k + 1]
        title = strip_style(L[a])
        qid = title.split('.')[0]
        q = {'id': qid, 'title': title.split('. ', 1)[1]}
        rows, e = table(a)
        info = {r[0]: r[1] for r in rows}
        q['prompt'] = [p.strip() for p in info['Đề gốc'].split(' / ')]
        q['promptVi'] = info['Dịch']
        q['typeText'] = info['Dạng bài và mẫu dùng']
        q['stance'] = [p.strip() for p in info['Quan điểm chọn'].split(' / ')]
        q['paraphrase'] = info['Câu mở bài paraphrase']
        q['words'] = overview[qid]['words']
        q['source'] = overview[qid].get('source', 'Mới')
        q['template'] = overview[qid]['type'].split(' ')[0]
        # hướng dẫn
        q['guide'] = []
        try:
            g = idx('[Heading3] Hướng dẫn làm bài', a)
            if g < b:
                q['guide'], _ = list_items(g + 1)
        except KeyError:
            pass
        # dàn ý
        o = idx('[Heading3] Dàn ý đã điền mẫu', a)
        bodies = []
        rows, e = table(o)
        for tbl in range(2):
            if tbl == 1:
                rows, e = table(e)
            body = {'title': rows[1][0], 'points': []}
            for r in rows[2:]:
                body['points'].append(dict(zip(['aspect', 'main', 'explain', 'example', 'result'], r)))
            bodies.append(body)
        q['outline'] = bodies
        # bài mẫu
        s = idx('[Heading3] Bài mẫu', a)
        q['essayNote'] = L[s + 1]
        paras = []
        j = s + 2
        while not L[j].startswith('Số từ:'):
            paras.append(L[j])
            j += 1
        q['essay'] = paras
        q['essayWordsText'] = L[j]
        # từ vựng
        rows, e = table(idx('[Heading3] Từ vựng gợi ý', a))
        voc = []
        for r in rows[1:]:
            for c in (0, 2):
                if r[c]:
                    voc.append({'en': r[c], 'vi': r[c + 1]})
        q['vocab'] = voc
        q['hardWords'] = []
        if e < b and L[e].startswith('Từ khó trong đề:'):
            for part in L[e][len('Từ khó trong đề:'):].split(';'):
                if '=' in part:
                    en, vi = part.split('=', 1)
                    q['hardWords'].append({'en': en.strip(), 'vi': vi.strip()})
        qs.append(q)
    return {'intro': L[h0 + 1], 'questions': qs}


# ================================================================ PART I
def parse_part_i():
    i0 = idx('[Heading1] PHẦN I')
    rows, e = table(idx('[Heading2] I1.'))
    mistakes = [{'err': r[0], 'fix': r[1]} for r in rows[1:]]
    checklist, _ = list_items(idx('[Heading2] I2.') + 1)
    return {'mistakes': mistakes, 'checklist': [c.replace('☐ ', '') for c in checklist],
            'nodes': generic_nodes(i0, len(L))}


data = {
    'meta': {'title': L[1], 'subtitle': L[2]},
    'A': parse_part_a(),
    'B': parse_part_b(),
    'C': parse_part_c(),
    'D': parse_part_d(),
    'E': parse_part_e(),
    'F': parse_part_f(),
    'G': parse_part_g(),
    'H': parse_part_h(),
    'I': parse_part_i(),
}
json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# Báo cáo nhanh để kiểm tra
B = data['B']['types']
print('templates:', [t['code'] for t in B])
for t in B:
    print(' ', t['code'], [(p['id'], len(p['paras'])) for p in t['parts']], 'fill', len(t['fill']))
print('aspects:', len(data['C']['aspects']), [a['id'] for a in data['C']['aspects']])
print('synonyms', len(data['D']['synonyms']), 'phrases', len(data['D']['phrases']))
print('F groups', len(data['F']['groups']), 'items', sum(len(g['items']) for g in data['F']['groups']))
print('questions', [(q['id'], q['template'], q['words'], len(q['essay'])) for q in data['H']['questions']])
print('G advanced', [a['name'] for a in data['G']['advanced']])
