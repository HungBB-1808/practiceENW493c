# -*- coding: utf-8 -*-
"""
Tạo js/data.js (window.DATA) từ:
  tools/out/source_data.json   – nội dung trích nguyên văn từ file docx (parse.py)
  tools/translations_tpl.json  – bản dịch bổ sung cho câu template
  tools/glossary.txt           – từ điển tra nhanh (bản dịch bổ sung)
  tools/drills.json            – bài tập ngữ pháp (tạo từ ví dụ trong Phần E, D)
Chạy: python -I -X utf8 tools/build_data.py
"""
import json, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = lambda *p: os.path.join(ROOT, *p)
S = json.load(open(T('tools', 'out', 'source_data.json'), encoding='utf-8'))
TR = json.load(open(T('tools', 'translations_tpl.json'), encoding='utf-8'))
DRILLS = json.load(open(T('tools', 'drills.json'), encoding='utf-8')) if os.path.exists(T('tools', 'drills.json')) else {}

missing_tr = []


def tr(en):
    v = TR.get(en)
    if v is None:
        missing_tr.append(en)
        return ''
    return v


# ------------------------------------------------------------ dạng bài (logic app)
# Tên ngắn, mã dạng; vai trò Body lấy từ bảng C2 / A1 của file.
TYPE_INFO = {
    'B1':  {'short': 'Opinion – Partly agree', 'vi': 'Đồng ý một phần', 'opinion': 'required',
            'body1': 'Phần bạn đồng ý', 'body2': 'Quan điểm chính của bạn'},
    'B1b': {'short': 'Opinion – Agree/Disagree hoàn toàn', 'vi': 'Đồng ý / Không đồng ý hoàn toàn', 'opinion': 'required',
            'body1': 'Lý do 1', 'body2': 'Lý do 2'},
    'B2':  {'short': 'Discussion + opinion', 'vi': 'Thảo luận hai quan điểm', 'opinion': 'required',
            'body1': 'Quan điểm bạn KHÔNG chọn', 'body2': 'Quan điểm bạn chọn + opinion'},
    'B3':  {'short': 'Causes & Solutions', 'vi': 'Nguyên nhân – Giải pháp', 'opinion': 'optional',
            'body1': 'Causes', 'body2': 'Solutions tương ứng'},
    'B4':  {'short': 'Problems & Solutions', 'vi': 'Vấn đề – Giải pháp', 'opinion': 'optional',
            'body1': 'Problems (hậu quả)', 'body2': 'Solutions tương ứng'},
    'B5':  {'short': 'Advantages – Disadvantages (Outweigh)', 'vi': 'Lợi – Hại (lớn hơn?)', 'opinion': 'required',
            'body1': 'Disadvantages', 'body2': 'Advantages'},
    'B6':  {'short': 'Two-part Question', 'vi': 'Hai câu hỏi', 'opinion': 'depends',
            'body1': 'Trả lời câu hỏi 1', 'body2': 'Trả lời câu hỏi 2'},
}


def build_templates():
    out = []
    A1 = S['A']['typeSigns']
    for t in S['B']['types']:
        code = t['code']
        parts = []
        for p in t['parts']:
            paras = []
            for para in p['paras']:
                sents = [{'en': s['en'], 'vi': tr(s['en']), 'role': s['role']} for s in para['sents']]
                paras.append({'kind': para['kind'], 'label': para.get('label'), 'sents': sents})
            parts.append({'id': p['id'], 'name': p['name'], 'words': p['words'], 'purpose': p['purpose'], 'paras': paras})
        short = {}
        for k, v in t['short'].items():
            note = ''
            en = v
            m = re.match(r'^(.*?)\s+\((hoặc:.*)\)$', v)
            if m:
                en, note = m.group(1).strip(), m.group(2)
            m = re.match(r'^(Có thể bỏ .*?dùng:)\s*(.*)$', v)
            if m:
                note, en = m.group(1), m.group(2)
            short[k] = {'en': en, 'vi': tr(en), 'note': note}
        signs = [r for r in A1 if re.search(r'\(' + re.escape(code) + r'\)', r['type'])]
        info = dict(TYPE_INFO[code])
        out.append({'code': code, 'title': t['title'], 'meta': t['meta'], 'when': t['when'], 'fill': t['fill'],
                    'parts': parts, 'short': short, 'notes': t['notes'], 'signs': signs, 'info': info,
                    'tags': {'type': code}})
    return out


def build_advanced():
    out = []
    for a in S['G']['advanced']:
        parts = []
        for p in a['parts']:
            parts.append({'name': p['name'], 'focus': p['focus'],
                          'sents': [{'en': s['en'], 'vi': tr(s['en'])} for s in p['sents']]})
        out.append({'name': a['name'], 'parts': parts})
    return out


def word_range(s):
    a, b = re.findall(r'\d+', s)[:2]
    return [int(a), int(b)]


def build_questions():
    qs, essays = [], []
    for q in S['H']['questions']:
        qq = dict(q)
        qq['wordRange'] = word_range(q['words'])
        qq['typeCode'] = q['template']
        qq['tags'] = {'type': q['template'], 'aspects': sorted({a.strip().lower() for b in q['outline'] for p in b['points'] for a in p['aspect'].split('/')})}
        essay = qq.pop('essay')
        essays.append({'qid': q['id'], 'paras': essay, 'words': q['essayWordsText'], 'note': q['essayNote'],
                       'source': 'Tài liệu' if q['source'] == 'Tài liệu' else 'Mới',
                       'tags': {'type': q['template']}})
        qs.append(qq)
    return qs, essays


# ------------------------------------------------------------ vocab
D4_VI = {
    'A large number of people': 'một số lượng lớn người', 'The majority of people': 'phần lớn mọi người',
    'An increasing number of people': 'ngày càng nhiều người', 'A declining number of people': 'ngày càng ít người',
    'A substantial amount of money': 'một khoản tiền đáng kể', 'Various approaches': 'nhiều cách tiếp cận khác nhau',
    'These days': 'ngày nay', 'In contemporary society': 'trong xã hội đương đại',
    'Across the globe': 'trên khắp thế giới', 'Over recent years': 'trong những năm gần đây',
    'Some people hold the view that': 'một số người cho rằng', 'It is widely believed that': 'nhiều người tin rằng',
    'Different viewpoints': 'những quan điểm khác nhau', 'In my view': 'theo quan điểm của tôi',
    'I agree to a certain extent': 'tôi đồng ý ở một mức độ nhất định', 'Result in': 'dẫn đến',
    'Stem from': 'bắt nguồn từ', 'Due to': 'do, vì', 'Have an impact on people': 'có tác động đến con người',
    'Have a negative impact on': 'có tác động tiêu cực đến', 'Have a positive impact on': 'có tác động tích cực đến',
    'Play a significant role': 'đóng vai trò quan trọng', 'Resolve the issue': 'giải quyết vấn đề',
    'Address the issue': 'xử lý vấn đề', 'Take steps': 'thực hiện các bước, hành động',
    'Worsen the problem': 'làm vấn đề tồi tệ hơn', 'Lessen negative impacts': 'giảm bớt tác động tiêu cực',
    'Cooperate': 'hợp tác', 'In the long term': 'về lâu dài', 'Consequently': 'do đó, vì vậy',
}
LINKER_VI = {
    'Firstly': 'Thứ nhất', 'Secondly': 'Thứ hai', 'To begin with': 'Trước hết', 'Furthermore': 'Hơn nữa',
    'Moreover': 'Hơn nữa, ngoài ra', 'In addition': 'Ngoài ra', 'Another important reason is that…': 'Một lý do quan trọng khác là…',
    'This is because…': 'Điều này là vì…', 'This means that…': 'Điều này có nghĩa là…', 'In other words…': 'Nói cách khác…',
    'This can be explained by the fact that…': 'Điều này có thể được giải thích bởi thực tế là…',
    'For example': 'Ví dụ', 'For instance': 'Chẳng hạn', 'A clear example of this is…': 'Một ví dụ rõ ràng cho điều này là…',
    'A good example of this is…': 'Một ví dụ điển hình cho điều này là…', 'such as…': 'chẳng hạn như…',
    'As a result': 'Kết quả là', 'Consequently': 'Do đó', 'Therefore': 'Vì vậy', 'Thus': 'Như vậy, do đó',
    'This leads to…': 'Điều này dẫn đến…', 'However': 'Tuy nhiên', 'Nevertheless': 'Tuy vậy, dù sao',
    'Despite…': 'Bất chấp… (+ N/V-ing)', 'Although…': 'Mặc dù… (+ S + V)', 'While…': 'Trong khi…, mặc dù…',
    'Admittedly': 'Phải thừa nhận rằng', 'It is true that…': 'Đúng là…',
    'On the one hand… On the other hand…': 'Một mặt… Mặt khác…', 'I firmly believe that…': 'Tôi tin chắc rằng…',
    'I strongly believe that…': 'Tôi tin chắc rằng…', 'In my view': 'Theo quan điểm của tôi',
    'I partly agree with…': 'Tôi đồng ý một phần với…', 'I find the latter more convincing.': 'Tôi thấy quan điểm sau thuyết phục hơn.',
    'provided that…': 'với điều kiện là…', 'as long as…': 'miễn là…', 'if + S + V (hiện tại)': 'nếu + mệnh đề (hiện tại đơn)',
    'S + will/can/may + V': 'mệnh đề kết quả: sẽ / có thể…', 'In conclusion': 'Tóm lại', 'To sum up': 'Tóm lại',
    'Overall': 'Nhìn chung', 'I believe that…': 'Tôi tin rằng…',
}

DECKS = [
    {'id': 'f100', 'name': '100 cụm từ vựng (Phần F)', 'desc': 'Học theo cụm; ưu tiên 1–48 → 79–100 → 49–78'},
    {'id': 'linkers', 'name': 'Từ nối theo chức năng (F2)', 'desc': 'Thêm ý, giải thích, ví dụ, kết quả, tương phản…'},
    {'id': 'synonyms', 'name': '50 từ đồng nghĩa (D3)', 'desc': 'Từ thay thế khi paraphrase'},
    {'id': 'phrases30', 'name': '30 cụm thay thế (D4)', 'desc': 'Cụm thông dụng → cách diễn đạt học thuật hơn'},
    {'id': 'causes', 'name': 'Kho cụm nguyên nhân (G1)', 'desc': 'Dùng cho [Cause], [Reason]'},
    {'id': 'benefits', 'name': 'Kho cụm lợi ích (G2)', 'desc': 'Dùng cho [Advantage]'},
    {'id': 'drawbacks', 'name': 'Kho cụm bất lợi (G3)', 'desc': 'Dùng cho [Disadvantage]'},
    {'id': 'solutions', 'name': 'Kho cụm giải pháp (G4)', 'desc': 'Kèm câu ví dụ'},
    {'id': 'academic', 'name': 'Từ học thuật (F4)', 'desc': 'Động từ, tính từ học thuật thường dùng'},
    {'id': 'formal', 'name': 'Thân mật → Trang trọng (F3)', 'desc': 'Tránh từ khẩu ngữ trong bài viết'},
    {'id': 'explain', 'name': 'Cấu trúc Explanation (C5)', 'desc': 'Khung câu giải thích dùng chung'},
    {'id': 'aspects', 'name': 'Cụm 12 khía cạnh (C8)', 'desc': 'Main idea, Result, Explanation, Example theo khía cạnh'},
    {'id': 'qvocab', 'name': 'Từ vựng 10 đề (Phần H, A2)', 'desc': 'Cụm gợi ý và từ khó trong đề'},
]


def build_vocab():
    cards = []
    seen = set()

    def add(deck, en, vi, ex='', tags=None, src='', sup=False, extra=None):
        key = (deck, en.lower())
        if key in seen:
            return
        seen.add(key)
        c = {'id': '%s:%d' % (deck, len([x for x in cards if x['deck'] == deck]) + 1), 'deck': deck, 'en': en, 'vi': vi,
             'ex': ex, 'tags': tags or {}, 'src': src}
        if sup:
            c['sup'] = 1
        if extra:
            c.update(extra)
        cards.append(c)

    for g in S['F']['groups']:
        n = g['no']
        level = 'cơ bản' if n <= 6 else ('dùng chung' if n >= 13 else 'bổ sung')
        aspect = g['en'].lower() if n <= 12 else ('explanation' if n == 13 else 'cause-solution')
        ex = g['examples'][0] if g['examples'] else {'en': '', 'vi': ''}
        for it in g['items']:
            add('f100', it['en'], it['vi'], '', {'aspect': aspect, 'level': level, 'group': g['en']}, 'F%d #%d' % (n, it['no']),
                extra={'no': it['no'], 'groupEx': ex})
    for l in S['F']['linkers']:
        for it in l['items']:
            add('linkers', it, LINKER_VI.get(it, ''), '', {'func': l['func']}, 'F2', sup=True)
    for s in S['D']['synonyms']:
        add('synonyms', s['alt'], s['vi'] + ' (thay cho “' + s['en'] + '”)', '', {'orig': s['en']}, 'D3', extra={'orig': s['en']})
    for p in S['D']['phrases']:
        add('phrases30', p['alt'], D4_VI.get(p['alt'], '') + ' (thay cho “' + p['en'] + '”)', '', {'orig': p['en']}, 'D4', sup=True,
            extra={'orig': p['en']})
    for key, deck in (('causes', 'causes'), ('benefits', 'benefits'), ('drawbacks', 'drawbacks'), ('solutions', 'solutions')):
        for b in S['G'][key]:
            for it in b['items']:
                add(deck, it['en'], it['vi'], it.get('ex', ''), {'cat': b['cat']}, 'G')
    for a in S['F']['academic']:
        add('academic', a['en'], a['vi'], a['use'], {}, 'F4')
    for f in S['F']['formal']:
        add('formal', f['formal'], f['vi'] + ' (tránh: “' + f['informal'] + '”)', '', {'informal': f['informal']}, 'F3',
            extra={'informal': f['informal']})
    for e in S['C']['explainStructures']:
        add('explain', e['en'], e['vi'], '', {}, 'C5')
    for a in S['C']['aspects']:
        for sec in ('idea', 'main', 'result'):
            for row in a[sec]:
                for pol in ('pos', 'neg'):
                    it = row[pol]
                    add('aspects', it['en'], it['vi'], '', {'aspect': a['id'], 'pol': pol, 'part': sec}, 'C8 ' + a['en'])
        for sec in ('explain', 'example'):
            for it in a[sec]:
                add('aspects', it['en'], it['vi'], '', {'aspect': a['id'], 'part': sec}, 'C8 ' + a['en'])
    for q in S['H']['questions']:
        for v in q['vocab'] + q['hardWords']:
            add('qvocab', v['en'], v['vi'], '', {'q': q['id'], 'type': q['template']}, q['id'])
    for h in S['A']['hardWords']:
        add('qvocab', h['en'], h['vi'], '', {}, 'A2')
    return cards


def build_glossary():
    g = {}
    for line in open(T('tools', 'glossary.txt'), encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        w, pos, vi = [x.strip() for x in line.split('|', 2)]
        g[w.lower()] = [pos, vi]
    return g


templates = build_templates()
advanced = build_advanced()
questions, essays = build_questions()
vocab = build_vocab()

DATA = {
    'meta': S['meta'],
    'typeInfo': TYPE_INFO,
    'partA': S['A'],
    'templatesGeneral': S['B']['general'],
    'questionMap': S['B']['questionMap'],
    'templates': templates,
    'advancedTemplates': advanced,
    'advancedWhen': S['G']['when'],
    'advancedPlan': S['G']['plan'],
    'aspects': S['C'],
    'paraphrase': S['D'],
    'grammar': S['E'],
    'linkers': S['F']['linkers'],
    'formalVsInformal': S['F']['formal'],
    'formalNote': S['F']['formalNote'],
    'academic': S['F']['academic'],
    'vocabGroups': S['F']['groups'],
    'combine': S['F']['combine'],
    'banks': {k: S['G'][k] for k in ('causes', 'benefits', 'drawbacks', 'solutions')},
    'questions': questions,
    'essays': essays,
    'questionsIntro': S['H']['intro'],
    'partI': S['I'],
    'decks': DECKS,
    'vocab': vocab,
    'glossary': build_glossary(),
    'grammarDrills': DRILLS.get('drills', []),
    'paraphraseItems': DRILLS.get('paraphrase', []),
}

os.makedirs(T('js'), exist_ok=True)
with open(T('js', 'data.js'), 'w', encoding='utf-8') as f:
    f.write('/* TỰ SINH bởi tools/build_data.py – không sửa tay. Nguồn: ENW493c Tổng hợp ôn thi Writing.docx */\n')
    f.write('window.DATA = ')
    json.dump(DATA, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')

print('templates', len(templates), 'questions', len(questions), 'vocab', len(vocab),
      'glossary', len(DATA['glossary']), 'drills', len(DATA['grammarDrills']))
print('decks:', {d['id']: len([c for c in vocab if c['deck'] == d['id']]) for d in DECKS})
print('missing translations:', len(missing_tr))
for m in missing_tr:
    print('  -', m)
print('size KB', os.path.getsize(T('js', 'data.js')) // 1024)
