/* =====================================================================
   grader.js – Chấm bài.
   Lớp 1 (offline, luôn có): checklist theo quy tắc của file – số từ,
   4 đoạn, độ dài từng đoạn, mở bài paraphrase + thesis, PEER đủ ở mỗi
   body, ý kiến, đúng cấu trúc dạng bài, kết bài không thêm ý mới, hai ý
   không trùng khía cạnh, lỗi cơ bản, cụm từ trong ngân hàng.
   Lớp 2 (tùy chọn): chấm bằng Claude theo 4 tiêu chí, trả JSON.
   ===================================================================== */
'use strict';
const Grader = {
  /** Khung số từ từng đoạn (A3): bản dài và bản rút gọn. */
  FRAMES: {
    long: { intro: [45, 70], body1: [160, 170], body2: [180, 190], conclusion: [45, 70] },
    short: { intro: [45, 60], body1: [120, 135], body2: [130, 145], conclusion: [45, 55] }
  },
  PART_VI: { intro: 'Mở bài', body1: 'Body 1', body2: 'Body 2', conclusion: 'Kết bài' },
  RE: {
    P: /\b(the first reason is that|a second reason is that|to start with|in addition|firstly|first of all|secondly|to begin with|furthermore|moreover|additionally|another (reason|advantage|benefit|drawback|disadvantage|problem|cause|solution|factor|way|point)|first and foremost|the (first|second) (reason|advantage|disadvantage|cause|problem|solution|factor)|a second (factor|cause|problem|advantage|disadvantage)|one (reason|advantage|benefit|cause|problem|solution|drawback))\b/gi,
    E: /\b(the reasoning is simple|put another way|this matters because|what this means is that|this is because|this means that|this means|in other words|this can be explained|because(?! of)|since this|the reason is)\b/gi,
    X: /\b(this can be seen when|a typical case is that|one illustration is that|another illustration is that|for example|for instance|a clear example|a good example|such as|to illustrate)\b/gi,
    R: /\b(the outcome is that|in the end|because of this|therefore|over time|as a result|consequently|thus|as a consequence|this leads to|this results in|which leads to|hence)\b/gi,
    OPINION: /\b(my own (position|view)|my position|i take a different position|i (strongly |firmly |would |generally )?(believe|think|argue|agree|disagree|feel|maintain|consider|support|prefer|reject)|in my (view|opinion)|from my perspective|personally|more convincing|i am convinced|i am of the opinion|outweigh|outweighs|i (would )?side with|(greater|more significant|more important|stronger) than|a stronger (overall )?case|the latter|the former)\b/i
  },
  /** Từ của các câu kết bài mẫu (Phần B) – coi là từ khung, không tính là ý mới. */
  conclusionWords() {
    if (Grader._cw) return Grader._cw;
    const txt = D.templates.flatMap(t => t.parts.filter(p => p.id === 'conclusion').flatMap(p => p.paras.flatMap(q => q.sents.map(x => x.en)))).join(' ').replace(/\[[^\]]*\]/g, ' ');
    return (Grader._cw = new Set(Text.content(txt)));
  },
  count(re, s) { return (String(s).match(new RegExp(re.source, 'gi')) || []).length; },
  frameKey(target) { return target && target[0] < 450 ? 'short' : 'long'; },

  /** Tách bài thành 4 phần (theo đoạn). */
  split(text) {
    const ps = Text.paragraphs(text);
    if (ps.length >= 4) return { intro: ps[0], body1: ps[1], body2: ps.slice(2, ps.length - 1).join(' '), conclusion: ps[ps.length - 1], n: ps.length, paras: ps };
    return { intro: ps[0] || '', body1: ps[1] || '', body2: ps[2] || '', conclusion: ps[3] || '', n: ps.length, paras: ps };
  },
  /** Tách 1 body thành 2 luận điểm theo từ nối mở luận điểm. */
  points(body) {
    const sens = Text.sentences(body);
    const starts = sens.map((s, i) => i).filter(i => /^(firstly|first of all|secondly|to begin with|furthermore|moreover|in addition|additionally|another|first and foremost|on the one hand|on the other hand|the (first|second)|one (reason|advantage|benefit|cause|problem|solution|drawback))\b/i.test(sens[i]));
    if (starts.length >= 2) return [sens.slice(starts[0], starts[1]).join(' '), sens.slice(starts[1]).join(' ')];
    const h = Math.ceil(sens.length / 2);
    return [sens.slice(0, h).join(' '), sens.slice(h).join(' ')];
  },
  /** Các cụm trong ngân hàng từ vựng của file xuất hiện trong bài. */
  bankUsed(text) {
    const low = ' ' + Text.norm(text) + ' ';
    const seen = new Set(), out = [];
    D.vocab.filter(c => ['f100', 'phrases30', 'synonyms', 'causes', 'benefits', 'drawbacks', 'solutions', 'academic', 'formal', 'explain', 'linkers'].includes(c.deck)).forEach(c => {
      const k = Text.norm(Vocab.core(c.en)); if (k.length < 5 || seen.has(k) || k.split(' ').length < (c.deck === 'linkers' ? 2 : 1)) return;
      if (c.deck !== 'synonyms' && k.split(' ').length < 2) return;
      if (low.includes(' ' + k + ' ')) { seen.add(k); out.push(c); }
    });
    return out;
  },

  /** Lớp 1: checklist. ctx = {prompt, typeCode, target:[min,max], mode:'full'|'para', part} */
  rule(text, ctx) {
    const items = [];
    const add = (id, label, pts, max, msg, code, part) => items.push({ id, label, pts: Math.max(0, Math.min(max, Math.round(pts * 10) / 10)), max, msg, code, status: pts >= max ? 'pass' : pts <= 0 ? 'fail' : 'part', part });
    const fk = Grader.frameKey(ctx.target);
    const F = Grader.FRAMES[fk];
    const type = ctx.typeCode, info = D.typeInfo[type] || {};
    const isPara = ctx.mode === 'para';
    const sp = isPara ? { [ctx.part]: text, n: Text.paragraphs(text).length } : Grader.split(text);
    const words = Text.count(text);
    const parts = isPara ? [ctx.part] : ['intro', 'body1', 'body2', 'conclusion'];

    if (!isPara) {
      const [lo, hi] = ctx.target;
      const wp = words >= lo && words <= hi ? 8 : words >= lo * 0.9 && words <= hi * 1.15 ? 4 : 0;
      add('words', `Số từ ${lo}–${hi}`, wp, 8, `Bài có ${words} từ.${words < lo ? ' Thiếu ' + (lo - words) + ' từ – thêm vế Result hoặc Example (A3).' : words > hi ? ' Dư ' + (words - hi) + ' từ – bỏ câu khóa dài hoặc ví dụ thứ hai (A3).' : ''}`, 'words');
      add('paras', 'Đủ 4 đoạn (Intro – Body 1 – Body 2 – Conclusion)', sp.n === 4 ? 8 : sp.n >= 3 ? 3 : 0, 8, `Có ${sp.n} đoạn. Mỗi đoạn cách nhau một dòng trống.`, 'paras');
    }
    // độ dài từng đoạn
    let lenPts = 0; const lenMsg = [];
    parts.forEach(p => {
      const n = Text.count(sp[p]), [a, b] = F[p];
      const ok = n >= a && n <= b, near = n >= a * 0.85 && n <= b * 1.15;
      lenPts += ok ? 2 : near ? 1 : 0;
      lenMsg.push(`${Grader.PART_VI[p]}: ${n} từ (khung ${a}–${b})${ok ? ' ✓' : near ? ' ≈' : ' ✗'}`);
    });
    add('lengths', 'Độ dài từng đoạn đúng khung', lenPts * (isPara ? 4 : 1), 8, lenMsg.join(' · '), 'words');

    // mở bài: paraphrase + thesis
    if (parts.includes('intro')) {
      const intro = sp.intro;
      const promptSens = Text.sentences(ctx.prompt).slice(0, 2);
      let worst = { run: 0, ratio: 0 };
      promptSens.forEach(ps => { const r = Text.longestCommonRun(ps, Text.sentences(intro)[0] || intro); const ratio = r.run / Math.max(1, Text.words(ps).length); if (ratio > worst.ratio) worst = { run: r.run, ratio }; });
      const copyOk = worst.ratio <= 0.5;
      add('copy', 'Mở bài paraphrase đề (không chép)', copyOk ? 8 : worst.ratio <= 0.7 ? 4 : 0, 8, `Chuỗi chép liên tiếp dài nhất từ đề: ${worst.run} từ (${Math.round(worst.ratio * 100)}% câu đề).${copyOk ? '' : ' Dùng 4 cách paraphrase ở Phần D.'}`, 'copy', 'intro');
      const TH = {
        B1: /\b(only in part|in part|up to a point|partly|partially|to some extent|to a certain extent|while i (agree|accept)|although i agree|agree that .{0,60}(but|however))\b/i,
        B1b: /\b(completely|totally|strongly|fully|entirely|firmly)\s+(agree|disagree)\b|\bi (agree|disagree)\b/i,
        B2: /\b(this essay will|in this essay|i will outline|i find the (second|first)|both deserve|i (believe|think|would argue)|the latter|the former|in my (view|opinion)|more convincing)\b/i,
        B3: /\b(causes?|reasons?|factors?)\b.*\b(solutions?|measures?|ways?|steps)\b|\bthis essay will\b/i,
        B4: /\b(problems?|issues?|challenges?|impacts?|effects?)\b.*\b(solutions?|measures?|ways?|steps)\b|\bthis essay will\b/i,
        B5: /\b(outweigh|outweighs)\b|\b(advantages|benefits)\b.*\b(disadvantages|drawbacks)\b/i,
        B6: /\bthis essay will\b|\bthis raises two\b|\btwo (separate )?questions\b|\b(i believe|i think|in my (view|opinion))\b|\b(both|two) (questions|issues)\b/i
      };
      const th = TH[type] ? TH[type].test(intro) : true;
      add('thesis', `Có thesis đúng dạng ${type}`, th ? 6 : 0, 6, th ? 'Mở bài có câu thesis / báo trước nội dung phù hợp dạng bài.' : `Câu 2–3 của mở bài cần thesis theo mẫu ${type} (Phần B${type === 'B5' ? ', nêu rõ phía nào outweigh' : ''}).`, 'thesis', 'intro');
    }
    // PEER mỗi body
    ['body1', 'body2'].filter(p => parts.includes(p)).forEach(p => {
      const b = sp[p];
      const c = { P: Grader.count(Grader.RE.P, b), E: Grader.count(Grader.RE.E, b), X: Grader.count(Grader.RE.X, b), R: Grader.count(Grader.RE.R, b) };
      const pts = ['P', 'E', 'X', 'R'].reduce((n, k) => n + Math.min(2, c[k]) * 1.5, 0);
      const missing = ['P', 'E', 'X', 'R'].filter(k => c[k] < 2).map(k => ({ P: 'Point (The first reason is that… / To start with,)', E: 'Explain (The reasoning is simple: / This matters because…)', X: 'Example (This can be seen when… / One illustration is that…)', R: 'Result (The outcome is that… / Because of this,)' }[k]));
      add('peer-' + p, `${Grader.PART_VI[p]}: 2 luận điểm, mỗi luận điểm đủ PEER`, pts * (isPara ? 8 / 12 * 2 : 1), isPara ? 16 : 12, `Đếm được P=${c.P}, E=${c.E}, Ex=${c.X}, R=${c.R} (cần ≥ 2 mỗi loại).${missing.length ? ' Thiếu: ' + missing.join(', ') + '.' : ''}`, 'peer', p);
    });
    // ý kiến
    const needOp = info.opinion === 'required' && !(type === 'B5' && !/outweigh/i.test(ctx.prompt)) || (info.opinion === 'depends' && Detect.type(ctx.prompt).opinion);
    if (!isPara && needOp) {
      const b2 = Grader.RE.OPINION.test(sp.body2), cc = Grader.RE.OPINION.test(sp.conclusion);
      add('opinion', 'Nêu ý kiến ở Body 2 và Kết bài', (b2 ? 3 : 0) + (cc ? 3 : 0), 6, `${b2 ? '✓' : '✗'} Body 2 · ${cc ? '✓' : '✗'} Conclusion. Dùng “I believe / In my view / … outweigh …”.`, 'opinion');
    } else if (!isPara && type === 'B2' && /\b(i think|i believe|in my (view|opinion))\b/i.test(sp.body1)) {
      add('opinion', 'Không nêu ý kiến cá nhân ở Body 1 (Discussion)', 2, 6, 'Body 1 của Discussion trình bày quan điểm KHÔNG chọn – tránh “I think” ở đây (Phần I).', 'opinion');
    }
    // đúng cấu trúc dạng bài
    if (!isPara) {
      const has = (re, s) => re.test(s);
      const CAUSE = /\b(cause|causes|caused|reason|reasons|because|due to|result of|stems from|lead to|leads to|factor|factors)\b/i;
      const SOL = /\b(should|solution|solutions|measure|measures|tackle|address|introduce|implement|encourage|could be solved|can be solved|governments?|schools?|parents?|authorities)\b/i;
      const PROB = /\b(problem|problems|issue|issues|negative|harm|harmful|damage|consequence|consequences|lead to|leads to|threat|risk|suffer)\b/i;
      const DIS = /\b(disadvantages?|drawbacks?|downsides?|negative|problems?|risks?|harm)\b/i, ADV = /\b(advantages?|benefits?|positive|beneficial|helps?|improve)\b/i;
      let ok1 = true, ok2 = true, msg = '';
      if (type === 'B3') { ok1 = has(CAUSE, sp.body1); ok2 = has(SOL, sp.body2); msg = 'Body 1 = nguyên nhân (vì sao xảy ra), Body 2 = giải pháp tương ứng.'; }
      else if (type === 'B4') { ok1 = has(PROB, sp.body1); ok2 = has(SOL, sp.body2); msg = 'Body 1 = vấn đề / hậu quả, Body 2 = giải pháp tương ứng.'; }
      else if (type === 'B5') { ok1 = has(DIS, sp.body1); ok2 = has(ADV, sp.body2); msg = 'Body 1 = Disadvantages, Body 2 = Advantages (phía bạn cho là lớn hơn đặt sau).'; }
      else if (type === 'B2') { ok1 = /\b(some (people|argue|believe)|on the one hand|supporters|proponents|advocates|it is argued|many people|those who|put forward)\b/i.test(sp.body1); ok2 = /\b(on the other hand|others|however|personally|i side with|my own (position|view)|i am convinced|i (believe|think)|in my (view|opinion))\b/i.test(sp.body2); msg = 'Body 1 = quan điểm không chọn (Supporters of the first idea…), Body 2 = quan điểm bạn chọn (Personally, I side with the view that…).'; }
      else if (type === 'B1') { ok1 = /\b(admittedly|it is true|agree that|i accept|the part of the claim|up to a point|some|undeniably|to some extent|on the one hand)\b/i.test(sp.body1); ok2 = /\b(however|nevertheless|my own position|personally|on the other hand|i (believe|think|maintain)|in my (view|opinion)|despite)\b/i.test(sp.body2); msg = 'Body 1 = phần bạn đồng ý, Body 2 = quan điểm chính của bạn.'; }
      else if (type === 'B6') {
        const qs = ctx.prompt.split(/\?|\band whether\b|\band (what|how|why)\b/i).map(x => Text.content(x)).filter(x => x.length >= 2).slice(-2);
        const cov = (b, q) => q.length ? q.filter(w => Text.content(b).includes(w)).length / q.length : 1;
        if (qs.length === 2) { ok1 = cov(sp.body1, qs[0]) >= 0.2; ok2 = cov(sp.body2, qs[1]) >= 0.2; }
        msg = 'Body 1 trả lời câu hỏi 1, Body 2 trả lời câu hỏi 2 – trả lời đủ cả hai.';
      } else { msg = 'Hai body là hai lý do ủng hộ cùng lập trường.'; }
      add('structure', `Đúng cấu trúc ${typeName(type)}`, (ok1 ? 4 : 0) + (ok2 ? 4 : 0), 8, `${ok1 ? '✓' : '✗'} Body 1 · ${ok2 ? '✓' : '✗'} Body 2. ${msg}`, 'structure');
    }
    // kết bài
    if (parts.includes('conclusion')) {
      const c = sp.conclusion;
      const start = /^(in conclusion|to conclude|to sum up|overall|in summary|in short|to summarise|to summarize|all things considered|on balance)\b/i.test(c.trim());
      let newRatio = 0;
      if (!isPara) {
        const rest = new Set(Text.content([sp.intro, sp.body1, sp.body2, ctx.prompt].join(' ')).flatMap(w => Text.lemmas(w)));
        const filler = Grader.conclusionWords(); const cw = Text.content(c).filter(w => !/^(conclusion|conclude|overall|summary|believe|think|view|opinion)$/.test(w) && !filler.has(w));
        newRatio = cw.length ? cw.filter(w => !Text.lemmas(w).some(l => rest.has(l))).length / cw.length : 0;
      }
      const ok = newRatio <= 0.45;
      add('newidea', 'Kết bài tóm tắt, không thêm ý mới', (start ? 2 : 0) + (ok ? 4 : newRatio <= 0.6 ? 2 : 0), 6, `${start ? '✓ Mở đầu bằng To sum up / In conclusion…' : '✗ Nên mở đầu bằng “To sum up,” / “In conclusion,”'}${!isPara ? ` · ${Math.round(newRatio * 100)}% từ nội dung chưa xuất hiện trong bài${ok ? '' : ' – có thể đang thêm ý mới'}` : ''}.`, 'newidea', 'conclusion');
    }
    // hai luận điểm không trùng khía cạnh
    const asp = [];
    ['body1', 'body2'].filter(p => parts.includes(p)).forEach(p => Grader.points(sp[p]).forEach((pt, i) => asp.push({ p, i, a: Ideas.aspectOf(Text.sentences(pt).slice(0, 2).join(' ')) })));
    if (asp.length) {
      const dup = [];
      for (let a = 0; a < asp.length; a++) for (let b = a + 1; b < asp.length; b++) if (asp[a].a && asp[a].a === asp[b].a && asp[a].p === asp[b].p) dup.push(`${Grader.PART_VI[asp[a].p]} ý ${asp[a].i + 1} & ${Grader.PART_VI[asp[b].p]} ý ${asp[b].i + 1}: ${Ideas.asp(asp[a].a).en}`);
      add('aspect', 'Các luận điểm không trùng khía cạnh', dup.length ? Math.max(0, 6 - dup.length * 3) : 6, 6, (dup.length ? 'Có thể trùng: ' + dup.join('; ') + '. ' : '') + 'Khía cạnh đoán được: ' + asp.map(x => `${Grader.PART_VI[x.p]} ý ${x.i + 1} → ${x.a ? Ideas.asp(x.a).en : '?'}`).join(', ') + '.', 'sameAspect');
    }
    // lỗi cơ bản
    const errs = Grammar.scan(text);
    const sens = Text.sentences(text);
    sens.forEach(s => { const n = Text.count(s); if (n > 40) errs.push({ code: 'long', msg: `Câu dài ${n} từ – tách thành 2 câu.`, text: s.slice(0, 60) + '…', index: text.indexOf(s) }); });
    const freq = {}; const promptW = new Set(Text.content(ctx.prompt));
    Text.content(text).filter(w => w.length > 4 && !promptW.has(w)).forEach(w => freq[w] = (freq[w] || 0) + 1);
    Object.entries(freq).filter(([w, n]) => n >= 6).forEach(([w, n]) => errs.push({ code: 'repeat', msg: `Từ “${w}” lặp ${n} lần – dùng từ đồng nghĩa (D3).`, text: w, index: text.toLowerCase().indexOf(w) }));
    add('errors', 'Lỗi cơ bản (S–V, modal, mạo từ, từ thân mật, câu dài, lặp từ)', Math.max(0, 6 - errs.length * 1.5), 6, errs.length ? `${errs.length} lỗi có thể có – xem danh sách bên dưới.` : 'Không thấy lỗi cơ bản (app chỉ dò lỗi theo mẫu).', 'errors');
    const ph = text.match(/\[[^\]]{2,}\]/g) || [];
    add('placeholder', 'Không còn [chỗ trống] của template', ph.length ? 0 : 2, 2, ph.length ? 'Còn: ' + [...new Set(ph)].slice(0, 6).join(', ') : 'Đã thay hết chỗ trống.', 'placeholder');
    const bank = Grader.bankUsed(text);
    add('bank', 'Dùng cụm từ trong ngân hàng của file', Math.min(4, bank.length / 2), 4, `${bank.length} cụm: ${bank.slice(0, 12).map(c => c.en).join(', ')}${bank.length > 12 ? '…' : ''}`, 'bank');

    const score = items.reduce((a, b) => a + b.pts, 0), max = items.reduce((a, b) => a + b.max, 0);
    return { items, score: Math.round(score), max, pct: Math.round(score / max * 100), errors: errs.sort((a, b) => a.index - b.index), bank, words, split: sp, frame: fk };
  },

  /* ---------------- lớp 2: AI ---------------- */
  SCHEMA: {
    type: 'object', additionalProperties: false,
    required: ['scores', 'overall_band', 'strengths', 'key_errors', 'vocab_upgrades', 'rewritten', 'next_practice', 'summary_vi'],
    properties: {
      scores: { type: 'object', additionalProperties: false, required: ['task_response', 'coherence_cohesion', 'lexical_resource', 'grammar'], properties: Object.fromEntries(['task_response', 'coherence_cohesion', 'lexical_resource', 'grammar'].map(k => [k, { type: 'object', additionalProperties: false, required: ['band', 'reason_vi'], properties: { band: { type: 'number' }, reason_vi: { type: 'string' } } }])) },
      overall_band: { type: 'number' },
      strengths: { type: 'array', items: { type: 'string' } },
      key_errors: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['original', 'correction', 'explain_vi'], properties: { original: { type: 'string' }, correction: { type: 'string' }, explain_vi: { type: 'string' } } } },
      vocab_upgrades: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['from', 'to', 'note_vi'], properties: { from: { type: 'string' }, to: { type: 'string' }, note_vi: { type: 'string' } } } },
      rewritten: { type: 'object', additionalProperties: false, required: ['which', 'text'], properties: { which: { type: 'string' }, text: { type: 'string' } } },
      next_practice: { type: 'array', items: { type: 'string' } },
      summary_vi: { type: 'string' }
    }
  },
  buildPrompt(text, ctx) {
    const t = Templates.find(ctx.typeCode);
    const fk = Grader.frameKey(ctx.target), F = Grader.FRAMES[fk];
    const sc = Store.state.settings.scale;
    const bank = Grader.bankUsed(text).map(c => c.en).slice(0, 20);
    const bankHints = D.vocab.filter(c => ['f100', 'phrases30', 'academic', 'causes', 'benefits', 'drawbacks', 'solutions'].includes(c.deck)).map(c => c.en).slice(0, 160).join('; ');
    return `Bạn chấm một bài Academic Writing của sinh viên môn ENW493c (FPT University). Chấm nghiêm túc, công bằng theo 4 tiêu chí kiểu IELTS (0–9, có thể dùng .5): Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy.

THÔNG TIN BÀI
- Dạng bài: ${typeName(ctx.typeCode)} (Body 1: ${D.typeInfo[ctx.typeCode].body1}; Body 2: ${D.typeInfo[ctx.typeCode].body2}; ý kiến: ${D.typeInfo[ctx.typeCode].opinion}).
- Yêu cầu số từ: ${ctx.target[0]}–${ctx.target[1]}. Khung đoạn: Intro ${F.intro.join('–')}, Body 1 ${F.body1.join('–')}, Body 2 ${F.body2.join('–')}, Conclusion ${F.conclusion.join('–')} từ.
- Tiêu chí PEER của môn: mỗi body có 2 luận điểm, mỗi luận điểm đủ Point (The first reason is that… / To start with,) – Explain (The reasoning is simple: / This matters because…) – Example (This can be seen when… / One illustration is that…) – Result (The outcome is that… / Because of this,, không lặp lại Main idea). Hai luận điểm không trùng khía cạnh. Mở bài paraphrase đề (không chép) + thesis. Kết bài tóm tắt, không thêm ý mới. Dạng có ý kiến phải nêu rõ ở Body 2 và Conclusion.
${ctx.mode === 'para' ? `- Đây chỉ là MỘT đoạn (${Grader.PART_VI[ctx.part]}), chấm theo vai trò của đoạn đó.\n` : ''}${sc.note ? '- Tiêu chí riêng của giáo viên: ' + sc.note + '\n' : ''}
TEMPLATE MẪU CỦA DẠNG NÀY (tham khảo):
${t ? Templates.plainText(ctx.typeCode, fk) : ''}

ĐỀ BÀI:
${ctx.prompt}

BÀI LÀM (${Text.count(text)} từ):
${text}

YÊU CẦU ĐẦU RA (tiếng Việt, giữ nguyên ví dụ tiếng Anh):
- scores: band + lý do ngắn (reason_vi) cho từng tiêu chí; overall_band.
- strengths: đúng 3 điểm mạnh.
- key_errors: 5 lỗi quan trọng nhất – câu gốc (original, trích đúng từ bài), câu sửa (correction), giải thích tiếng Việt (explain_vi).
- vocab_upgrades: 4–6 gợi ý nâng cấp từ vựng, ưu tiên cụm trong ngân hàng của môn: ${bankHints}. (Bài đã dùng: ${bank.join('; ') || 'chưa có'}.)
- rewritten: viết lại MỘT đoạn yếu nhất ở mức cao hơn (which = tên đoạn, text = đoạn viết lại, vẫn theo PEER và template).
- next_practice: 3 việc nên luyện tiếp, cụ thể.
- summary_vi: 2–3 câu nhận xét chung. Nhắc rằng đây là điểm ước lượng.`;
  },
  toCourse(scores) {
    const sc = Store.state.settings.scale;
    const b = ['task_response', 'coherence_cohesion', 'lexical_resource', 'grammar'].map(k => +((scores[k] || {}).band) || 0);
    const v = b.reduce((a, x, i) => a + x / 9 * sc.w[i], 0) / 100 * sc.max;
    return Math.round(v * 10) / 10;
  },
  async ai(text, ctx) {
    const r = await AI.json(Grader.buildPrompt(text, ctx), Grader.SCHEMA, { maxTokens: 8000 });
    r.course = Grader.toCourse(r.scores);
    r.scaleMax = Store.state.settings.scale.max;
    return r;
  },

  /* ---------------- hiển thị ---------------- */
  ruleHTML(res) {
    return `<div class="row" style="align-items:flex-end;gap:16px"><div class="score-big">${res.pct}%</div><div><b>${res.score}/${res.max} điểm checklist</b><div class="small muted">Lớp 1 – chấm theo quy tắc của file, chạy offline. ${res.words} từ.</div></div></div>
      <div style="margin-top:10px">${res.items.map(i => `<div class="check ${i.status}"><span class="ic">${i.status === 'pass' ? '✓' : i.status === 'part' ? '◐' : '✗'}</span><div><b>${esc(i.label)}</b><div class="small">${esc(i.msg)}</div></div><span class="pts">${i.pts}/${i.max}</span></div>`).join('')}</div>
      ${res.errors.length ? `<h4>Lỗi cần xem lại</h4><ul>${res.errors.slice(0, 20).map(e => `<li><b class="en">${esc(e.text)}</b>: ${esc(e.msg)}</li>`).join('')}</ul>` : ''}`;
  },
  aiHTML(r) {
    const crit = [['task_response', 'Task Response'], ['coherence_cohesion', 'Coherence & Cohesion'], ['lexical_resource', 'Lexical Resource'], ['grammar', 'Grammatical Range & Accuracy']];
    return `<div class="notice warn"><b>Điểm AI chỉ là ước lượng</b>, không phải điểm chính thức của giáo viên hay kỳ thi.</div>
      <div class="row" style="align-items:flex-end;gap:16px"><div class="score-big">${esc(r.course)}<span style="font-size:.4em">/${esc(r.scaleMax)}</span></div><div><b>Band ước lượng ${esc(r.overall_band)}/9</b><div class="small muted">Quy đổi theo thang trong Cài đặt.</div></div></div>
      <div class="scroll"><table><thead><tr><th>Tiêu chí</th><th>Band</th><th>Lý do</th></tr></thead><tbody>${crit.map(([k, l]) => `<tr><td>${l}</td><td><b>${esc((r.scores[k] || {}).band)}</b></td><td>${esc((r.scores[k] || {}).reason_vi)}</td></tr>`).join('')}</tbody></table></div>
      <p>${esc(r.summary_vi)}</p>
      <h4>3 điểm mạnh</h4><ul>${r.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <h4>5 lỗi quan trọng</h4>${r.key_errors.map(e => `<div class="fb bad" style="margin:6px 0"><span class="en lk">${esc(e.original)}</span><span class="why">→ <b class="en lk" style="color:var(--ok)">${esc(e.correction)}</b><br>${esc(e.explain_vi)}</span></div>`).join('')}
      <h4>Nâng cấp từ vựng</h4><ul>${r.vocab_upgrades.map(v => `<li><span class="en">${esc(v.from)}</span> → <b class="en lk">${esc(v.to)}</b> <span class="small muted">${esc(v.note_vi)}</span></li>`).join('')}</ul>
      <h4>Viết lại đoạn: ${esc(r.rewritten.which)}</h4><div class="sunk en lk" style="font-size:16px">${esc(r.rewritten.text)}</div>
      <h4>Nên luyện tiếp</h4><ul>${r.next_practice.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`;
  }
};
