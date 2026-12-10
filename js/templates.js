/* =====================================================================
   templates.js – Học Template (Phần B) + mẫu nâng cao (G5) + xem bài mẫu.
   ===================================================================== */
'use strict';
const LINKER_RE = /\b(Firstly|Secondly|To begin with|Furthermore|Moreover|First and foremost|This is because|In other words|This means that|This can be explained by the fact that|For example|For instance|A clear example of this is|A good example of this is|As a result|Consequently|Therefore|On the one hand|On the other hand|In conclusion|Admittedly|Despite|However|Nevertheless)\b/g;

/** Gợi ý chung cho chỗ trống không có trong bảng "Thay gì vào mẫu" (lấy từ bảng PEER Phần A4). */
const GENERIC_PH = {
  explanation: ['Vì sao? Điều đó xảy ra bằng cách nào? (Explain trong PEER)', 'This is because they do not need to pay for travelling abroad.'],
  example: ['Ai làm gì, trong tình huống nào? Ví dụ khái quát (students, employees…) là đủ.', 'For example, students can learn about Japanese culture without paying for flights or accommodation.'],
  result: ['Hệ quả cuối cùng (không lặp lại Main Idea). Ý tích cực → Result tích cực; ý tiêu cực → Result tiêu cực.', 'As a result, they can reduce financial pressure and have more money for other essential needs.'],
  topic: ['Chủ đề gọn của đề, viết thành cụm danh từ.', 'working from home'],
  'main idea': ['Luận điểm 1 câu, chọn từ 12 khía cạnh (Phần C), hai ý không trùng bản chất.', 'the Internet helps people save money']
};

const Templates = {
  version: 'long',
  find(code) { return D.templates.find(t => t.code === code); },
  wordsFor(partId, version, fallback) {
    if (version !== 'short') return fallback;
    const map = { intro: 'Introduction', body1: 'Body 1', body2: 'Body 2', conclusion: 'Conclusion' };
    const r = D.partA.wordAlloc.find(r => r.part === map[partId]);
    return r ? r.short.replace(' từ', '').replace(/\s*\(.*\)/, '') : fallback;
  },
  sentHTML(s, opt) {
    const badge = { P: 'P', E: 'E', X: 'Ex', R: 'R' }[s.role];
    const b = badge ? `<span class="role" title="${esc(Explain.ROLE_VI[s.role])}">${badge}</span>` : '';
    const en = `${b}<span class="s lk">${Text.markPh(esc(s.en), `data-part="${opt.part}"`)}</span>`;
    const btn = `<button type="button" class="tb" data-tr="${esc(s.en)}" data-vi="${esc(s.vi)}" aria-label="Bật/tắt bản dịch câu này">VI</button>`;
    const vi = `<span class="vi">${Text.markPh(esc(s.vi))} <span class="tag sup">bản dịch bổ sung</span></span>`;
    if (opt.bi) return `<div>${en}</div><div class="vi">${Text.markPh(esc(s.vi))}</div>`;
    return en + ' ' + (opt.all ? vi : btn) + ' ';
  },
  paraHTML(para, opt) {
    const inner = para.sents.map(s => Templates.sentHTML(s, opt)).join('');
    const lbl = para.label ? `<span class="lbl">${esc(para.label)}</span>` : '';
    const note = para.note ? `<span class="lbl">${esc(para.note)}</span>` : '';
    return `<div class="para ${para.kind === 'key' ? 'key' : ''} en">${lbl}${note}${opt.bi ? `<div class="bi">${inner}</div>` : inner}</div>`;
  },
  sheetHTML(t, version, opt) {
    return t.parts.map(p => {
      const paras = p.paras.map(para => {
        if (version === 'short' && para.kind === 'key' && (p.id === 'body1' || p.id === 'body2')) {
          const sh = t.short[p.id];
          return { kind: 'key', note: sh.note ? 'Bản rút gọn – ' + sh.note : 'Bản rút gọn: câu khóa ngắn', sents: [{ en: sh.en, vi: sh.vi, role: 'key' }] };
        }
        return para;
      });
      return `<section class="part"><div class="part-h"><b>${esc(p.name)}</b><span>${esc(Templates.wordsFor(p.id, version, p.words))} từ</span>${p.purpose ? `<span>· ${esc(p.purpose)}</span>` : ''}</div>
        ${paras.map(pa => Templates.paraHTML(pa, Object.assign({ part: p.id }, opt))).join('')}</section>`;
    }).join('');
  },
  /** Ghép toàn bộ template thành văn bản thô (dùng cho trình soạn thảo). */
  plainText(code, version = 'long') {
    const t = Templates.find(code); if (!t) return '';
    return t.parts.map(p => p.paras.map(para => {
      if (version === 'short' && para.kind === 'key' && (p.id === 'body1' || p.id === 'body2')) return t.short[p.id].en;
      return para.sents.map(s => s.en).join(' ');
    }).join(' ')).join('\n\n');
  },
  phHelp(code, part, ph, x, y) {
    const t = Templates.find(code);
    const w = s => new Set(Text.words(s));
    const pw = w(ph);
    const subset = (a, b) => [...a].every(x => b.has(x));
    let rows = t ? t.fill.filter(r => r.slot.toLowerCase().includes('[' + ph.toLowerCase() + ']')) : [];
    if (!rows.length && t) rows = t.fill.filter(r => (r.slot.match(/\[[^\]]+\]/g) || []).some(s => { const sw = w(s); return subset(pw, sw) || subset(sw, pw); }));
    const partName = { body1: 'body 1', body2: 'body 2', conclusion: 'conclusion' }[part];
    if (rows.length > 1) {
      // Ưu tiên dòng của đúng phần đang xem (Body 1 / Body 2 / Conclusion); mở bài lấy các dòng không gắn nhãn phần.
      const r2 = rows.filter(r => { const m = r.slot.toLowerCase().match(/^(body 1|body 2|conclusion)/); return m ? m[1] === partName : part !== 'conclusion'; });
      if (r2.length) rows = r2;
    }
    let html = `<h4><span class="ph">[${esc(ph)}]</span></h4>`;
    if (rows.length) {
      html += rows.slice(0, 2).map(r => `<div class="def"><b>Điền gì:</b> ${esc(r.what)}</div>${r.example ? `<div class="def"><b>Ví dụ:</b> <span class="en lk" style="font-size:15px">${esc(r.example)}</span></div>` : ''}<div class="small muted">Theo bảng “Thay gì vào mẫu”: ${esc(r.slot)}</div>`).join('<hr>');
    } else {
      const k = Object.keys(GENERIC_PH).find(k => ph.toLowerCase().includes(k));
      if (k) html += `<div class="def"><b>Điền gì:</b> ${esc(GENERIC_PH[k][0])}</div><div class="def"><b>Ví dụ:</b> <span class="en lk" style="font-size:15px">${esc(GENERIC_PH[k][1])}</span></div><div class="small muted">Theo bảng PEER (Phần A4).</div>`;
      else html += `<div class="def">Thay bằng nội dung phù hợp đề. Xem bảng “Thay gì vào mẫu” bên dưới.</div>`;
    }
    if (/paraphrase/i.test(ph)) {
      const ex = D.paraphrase.byType.filter(b => t && b.type.toLowerCase().startsWith(t.info.short.split(' ')[0].toLowerCase().slice(0, 5)));
      if (ex.length) html += `<div class="small muted" style="margin-top:6px">Ví dụ paraphrase (D5): <span class="en lk" style="font-size:15px">${esc(ex[0].para)}</span> – ${esc(ex[0].how)}</div>`;
    }
    if (/main idea|reason|cause|problem|advantage|disadvantage|solution/i.test(ph)) html += `<div class="row"><a class="btn sm" href="#ideas">Tìm ý theo 12 khía cạnh →</a></div>`;
    UI.pop(x, y, html);
  },

  render(root, param) {
    const S = Store.state.settings;
    const code = param && (Templates.find(param) || param === 'adv') ? param : (Templates.last || 'B1');
    Templates.last = code;
    const tabs = D.templates.map(t => `<button type="button" aria-pressed="${t.code === code}" data-code="${t.code}">${t.code} · ${esc(t.info.short)}</button>`).join('') +
      `<button type="button" aria-pressed="${code === 'adv'}" data-code="adv">Mẫu nâng cao (G5)</button>`;
    root.innerHTML = `<h1>Học Template</h1>
      <p class="lead">Chọn dạng bài. Chỗ <span class="ph">[tô vàng]</span> là chỗ cần thay – bấm vào để xem điền gì. Nền tím là câu khóa cuối thân bài. Bấm vào bất kỳ chữ tiếng Anh nào để tra nghĩa.</p>
      <div class="chips" role="tablist" aria-label="Chọn dạng bài" id="tplTabs">${tabs.replace(/<button/g, '<button class="chip"')}</div>
      <div id="tplBody" style="margin-top:18px"></div>`;
    $('#tplTabs').onclick = e => { const b = e.target.closest('[data-code]'); if (b) Router.go('templates', b.dataset.code); };
    const body = $('#tplBody');
    if (code === 'adv') return Templates.renderAdvanced(body);
    const t = Templates.find(code);
    const qs = D.questions.filter(q => q.template === code);
    const draw = () => {
      const opt = { all: S.translateMode === 'all' && !S.bilingual, bi: S.bilingual };
      body.innerHTML = `
      <div class="grid2">
        <div><h2 style="margin-top:0">${esc(t.title)}</h2><p class="muted">${esc(t.meta)}</p>
          <div class="sunk"><b>Body 1:</b> ${esc(t.info.body1)}<br><b>Body 2:</b> ${esc(t.info.body2)}<br><b>Nêu ý kiến:</b> ${{ required: 'Bắt buộc', optional: 'Không bắt buộc', depends: 'Nếu đề hỏi ý kiến' }[t.info.opinion]}</div></div>
        <div><h3 style="margin-top:0">Khi nào dùng</h3><ul>${t.when.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          ${t.signs.length ? `<h3>Dấu hiệu trong đề (A1)</h3><ul>${t.signs.map(s => `<li><span class="en lk" style="font-size:16px">${esc(s.sign)}</span> → ${esc(s.type)}</li>`).join('')}</ul>` : ''}</div>
      </div>
      <div class="row" style="margin:18px 0 12px">
        <div class="seg" role="group" aria-label="Độ dài bài"><button type="button" data-ver="long" aria-pressed="${Templates.version === 'long'}">Bản 450–500 từ</button><button type="button" data-ver="short" aria-pressed="${Templates.version === 'short'}">Bản rút gọn 350–400</button></div>
        <div class="seg" role="group" aria-label="Bản dịch"><button type="button" data-tr="off" aria-pressed="${S.translateMode !== 'all' && !S.bilingual}">Dịch từng câu (nút VI)</button><button type="button" data-tr="all" aria-pressed="${S.translateMode === 'all' && !S.bilingual}">Hiện tất cả bản dịch</button><button type="button" data-tr="bi" aria-pressed="${!!S.bilingual}">Song ngữ 2 cột</button></div>
        <button type="button" class="btn sm" id="tplSpeak" aria-label="Đọc to template">🔊 Nghe</button>
        <button type="button" class="btn sm pri" id="tplQuiz">Mini-quiz dạng ${t.code}</button>
      </div>
      <div class="sheet" id="sheet">${Templates.sheetHTML(t, Templates.version, opt)}</div>
      <p class="small muted">P = Point, E = Explain, Ex = Example, R = Result. Bản dịch tiếng Việt của câu template là <span class="tag sup">bản dịch bổ sung</span> (file gốc chưa có).</p>
      <h2>Thay gì vào mẫu</h2>
      <div class="scroll"><table><thead><tr><th>Chỗ trống trong mẫu</th><th>Điền gì</th><th>Ví dụ</th></tr></thead><tbody>
        ${t.fill.map(r => `<tr><td>${Text.markPh(esc(r.slot))}</td><td>${esc(r.what)}</td><td class="en lk" style="font-size:15px">${esc(r.example)}</td></tr>`).join('')}</tbody></table></div>
      <h2>Lưu ý</h2><ul>${t.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h2>Đề đã ra dùng mẫu này</h2>
      ${qs.length ? `<div class="grid2">${qs.map(q => `<div class="panel"><b>${q.id}. ${esc(q.title)}</b> <span class="tag">${esc(q.words)} từ</span><p class="en lk" style="font-size:15px">${esc(q.prompt[0])}</p>
        <div class="row"><button class="btn sm" data-essay="${q.id}">Xem bài mẫu</button><a class="btn sm" href="#write-${q.id}">Luyện viết đề này</a></div></div>`).join('')}</div>`
        : '<p class="muted">Chưa có đề nào trong 10 đề dùng mẫu này. Luyện với đề tự dán ở mục Luyện viết.</p>'}`;
      body.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { Templates.version = b.dataset.ver; draw(); });
      body.querySelectorAll('[data-tr]').forEach(b => { if (!b.closest('.seg')) return; b.onclick = () => { S.bilingual = b.dataset.tr === 'bi'; S.translateMode = b.dataset.tr === 'all' ? 'all' : 'off'; Store.save(); draw(); }; });
      $('#tplSpeak').onclick = () => UI.speak(Templates.plainText(code, Templates.version));
      $('#tplQuiz').onclick = () => Templates.quiz(code);
      body.querySelectorAll('[data-essay]').forEach(b => b.onclick = () => Essay.view(b.dataset.essay));
    };
    draw();
    body.onclick = e => { const p = e.target.closest('.ph'); if (p && p.dataset.ph) { e.stopPropagation(); Templates.phHelp(code, p.dataset.part, p.dataset.ph, e.clientX, e.clientY); } };
    body.onkeydown = e => { const p = e.target.closest('.ph'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const r = p.getBoundingClientRect(); Templates.phHelp(code, p.dataset.part, p.dataset.ph, r.left, r.bottom); } };
    Store.touch('template');
  },

  renderAdvanced(body) {
    const S = Store.state.settings;
    body.innerHTML = `<h2 style="margin-top:0">Mẫu câu nâng cao cho 4 dạng bài (Phần G5)</h2>
      <div class="notice info"><ul style="margin:0">${D.advancedWhen.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      ${D.advancedTemplates.map(a => `<h3>${esc(a.name)}</h3><div class="sheet">${a.parts.map(p => `<section class="part"><div class="part-h"><b>${esc(p.name)}</b>${p.focus ? `<span>${esc(p.focus)}</span>` : ''}</div>
        <div class="para en">${p.sents.map(s => Templates.sentHTML(Object.assign({ role: '' }, s), { part: '', all: S.translateMode === 'all', bi: false })).join('')}</div></section>`).join('')}</div>`).join('')}
      <h3>Kế hoạch 60 phút (từ PDF)</h3><ul>${D.advancedPlan.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  },

  /* ---------------- mini-quiz ---------------- */
  quiz(code) {
    const t = Templates.find(code);
    const items = [];
    const codes = D.templates.map(x => x.code);
    const optsFor = correct => shuffle([correct[0], ...pick(codes.filter(c => !correct.includes(c)), 3)]);
    // 1–2: đề này dùng mẫu nào?
    const pool = D.questions.map(q => ({ text: q.prompt.join(' '), ans: q.template === 'B1b' ? ['B1b', 'B1'] : [q.template], src: q.id }))
      .concat(D.partA.typeSigns.map(s => ({ text: 'Đề có câu lệnh: ' + s.sign, ans: (s.type.match(/\((B\d+b?)\)/g) || []).map(x => x.slice(1, -1)), src: 'A1', why: s.type })));
    const mine = pool.filter(p => p.ans.includes(code)), others = pool.filter(p => !p.ans.includes(code));
    [mine.length ? pick(mine, 1)[0] : pick(others, 1)[0], pick(others, 1)[0]].forEach(p => items.push({
      q: 'Đề này dùng mẫu nào?', text: p.text, opts: optsFor(p.ans).map(c => ({ v: c, l: typeName(c) })), ans: p.ans,
      why: `Đáp án: ${p.ans.map(typeName).join(' hoặc ')}. ${p.why ? 'Theo bảng A1: ' + p.why + '.' : 'Theo bảng “đề nào dùng mẫu nào” ở Phần B (' + p.src + ').'}`
    }));
    // 3–4: chỗ trống này điền gì?
    const allWhat = D.templates.flatMap(x => x.fill.map(r => r.what));
    pick(t.fill, 2).forEach(r => {
      const wrong = pick([...new Set(allWhat.filter(w => w !== r.what))], 3);
      const opts = shuffle([r.what, ...wrong]);
      items.push({ q: 'Chỗ trống này điền gì?', ph: r.slot, opts: opts.map(v => ({ v, l: v })), ans: [r.what], why: 'Theo bảng “Thay gì vào mẫu”: ' + r.what + (r.example ? ' Ví dụ: ' + r.example : '') });
    });
    // 5: vai trò PEER
    const sents = t.parts.flatMap(p => p.paras.filter(x => x.kind === 'point').flatMap(x => x.sents));
    const s = pick(sents.filter(x => x.role !== 'P'), 1)[0] || sents[0];
    const roles = [['P', 'Point (Main Idea)'], ['E', 'Explain'], ['X', 'Example'], ['R', 'Result']];
    items.push({ q: 'Câu này là bước nào trong PEER?', text: s.en, opts: roles.map(([v, l]) => ({ v, l })), ans: [s.role], why: Explain.ROLE_VI[s.role] });

    const b = UI.modal('Mini-quiz · ' + typeName(code), `<div id="qz">${items.map((it, i) => `<div class="q" data-i="${i}"><b>Câu ${i + 1}. ${esc(it.q)}</b>
      ${it.text ? `<p class="en lk" style="font-size:16px">${Text.markPh(esc(it.text))}</p>` : ''}${it.ph ? `<p>${Text.markPh(esc(it.ph))}</p>` : ''}
      <div class="opts">${it.opts.map(o => `<button type="button" class="opt" data-v="${esc(o.v)}">${esc(o.l)}</button>`).join('')}</div><div class="out"></div></div>`).join('')}</div>
      <div id="qzScore" class="notice info" style="display:none"></div>`, { wide: true });
    let done = 0, score = 0;
    b.querySelectorAll('.q').forEach(qEl => {
      const it = items[+qEl.dataset.i];
      qEl.querySelectorAll('.opt').forEach(o => o.onclick = () => {
        if (qEl.dataset.done) return; qEl.dataset.done = 1; done++;
        const ok = it.ans.includes(o.dataset.v); if (ok) score++;
        qEl.querySelectorAll('.opt').forEach(x => { if (it.ans.includes(x.dataset.v)) x.classList.add('right'); });
        if (!ok) o.classList.add('wrong');
        $('.out', qEl).innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✓ Đúng' : '✗ Chưa đúng'}<span class="why">${esc(it.why)}</span></div>`;
        if (done === items.length) {
          Store.state.quiz.push({ kind: 'template', type: code, score, total: items.length, date: Date.now() }); Store.touch('quiz');
          const sc = $('#qzScore', b); sc.style.display = 'block';
          sc.innerHTML = `<b>Kết quả: ${score}/${items.length}</b>. ${score === items.length ? 'Rất tốt!' : 'Xem lại bảng “Thay gì vào mẫu” và phần PEER.'} <button class="btn sm" id="qzAgain">Làm lượt khác</button>`;
          $('#qzAgain', b).onclick = () => Templates.quiz(code);
        }
      });
    });
  }
};

/* ---------------- xem bài mẫu Q1–Q10 ---------------- */
const Essay = {
  /** Đánh dấu từ nối PEER (in đậm) – nhận chuỗi đã escape. */
  boldLinkers(h) { return h.replace(LINKER_RE, '<b>$1</b>'); },
  parasHTML(paras, ctx) {
    return paras.map(p => `<p class="en">${Text.sentences(p).map(s => `<span class="s lk">${Essay.boldLinkers(esc(s))}</span> <button type="button" class="tb" data-tr="${esc(s)}" data-ctx="${esc(ctx)}" aria-label="Dịch câu này">VI</button> `).join('')}</p>`).join('');
  },
  view(qid) {
    const q = D.questions.find(x => x.id === qid), e = D.essays.find(x => x.qid === qid);
    const words = e.paras.reduce((n, p) => n + Text.count(p), 0);
    const outline = q.outline.map(b => `<h4>${esc(b.title)}</h4><div class="scroll"><table class="stack"><thead><tr><th>Khía cạnh</th><th>Main idea</th><th>Explanation</th><th>Example</th><th>Result</th></tr></thead><tbody>
      ${b.points.map(p => `<tr><td>${esc(p.aspect)}</td><td class="lk">${esc(p.main)}</td><td class="lk">${esc(p.explain)}</td><td class="lk">${esc(p.example)}</td><td class="lk">${esc(p.result)}</td></tr>`).join('')}</tbody></table></div>`).join('');
    UI.modal(`${q.id}. ${q.title}`, `
      <p class="en lk" style="font-size:16px">${q.prompt.map(esc).join('<br>')}</p>
      <p class="muted small">${esc(q.promptVi)}</p>
      <div class="row"><span class="tag navy">${esc(q.typeText)}</span><span class="tag ${e.source === 'Tài liệu' ? 'ok' : ''}">${e.source === 'Tài liệu' ? 'Bài mẫu từ tài liệu' : 'Bài viết theo template'}</span><span class="tag">${words} từ (app đếm) · ${esc(e.words)}</span></div>
      <details class="box"><summary>Quan điểm chọn & dàn ý</summary><ul>${q.stance.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${q.guide.length ? `<b>Hướng dẫn làm bài (từ tài liệu)</b><ul>${q.guide.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${outline}</details>
      <h4>Bài mẫu</h4><p class="small muted">${esc(e.note)} Từ nối PEER in đậm. Nút VI dịch từng câu (cần AI).</p>
      ${Essay.parasHTML(e.paras, q.prompt.join(' '))}
      <details class="box"><summary>Từ vựng gợi ý theo cụm</summary><ul>${q.vocab.concat(q.hardWords).map(v => `<li><b class="lk">${esc(v.en)}</b>: ${esc(v.vi)}</li>`).join('')}</ul></details>`, { wide: true });
  }
};
Views.templates = { render: Templates.render };
