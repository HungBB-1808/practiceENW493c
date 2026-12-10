/* =====================================================================
   write.js – Luyện viết: chọn/dán đề, tự nhận dạng bài, mục tiêu số từ,
   đồng hồ 60 phút, đếm từ từng đoạn theo khung, tô từ nối PEER và
   [chỗ trống] còn sót, 4 mức trợ giúp, tự lưu nháp, luyện từng đoạn,
   chấm checklist (lớp 1) và chấm bằng Claude (lớp 2, chỉ khi bấm).
   ===================================================================== */
'use strict';
const Write = {
  timerId: null,
  HELP: [['a', 'Chỉ có đề'], ['b', 'Template có chỗ trống'], ['c', 'Gợi ý từng đoạn'], ['d', 'Xem bài mẫu sau khi nộp']],
  key(pid, mode, part) { return pid + ':' + (mode === 'para' ? 'para-' + part : 'full'); },
  draft(k) { const d = Store.state.drafts; return d[k] || (d[k] = { text: '', help: 'a', elapsed: 0, running: false, updated: 0, submitted: false }); },

  render(root, param) {
    if (Write.timerId) { clearInterval(Write.timerId); Write.timerId = null; }
    const S = Store.state.settings;
    const p = getPrompt(param || Write.last || D.questions[0].id) || getPrompt(D.questions[0].id);
    Write.last = p.id;
    const det = Detect.type(p.text);
    const typeCode = Write.typeOverride && Write.typeOverride[p.id] || p.typeCode || det.code;
    const mode = Write.mode || 'full', part = Write.part || 'body1';
    const k = Write.key(p.id, mode, part), dr = Write.draft(k);
    if (!dr.target) dr.target = (p.wordRange || det.words)[0] < 450 ? 'short' : 'long';
    const target = dr.target === 'short' ? [350, 400] : [450, 500];
    const ctx = { prompt: p.text, typeCode, target, mode, part };
    Write.ctx = ctx; Write.cur = { p, k, dr };
    root.innerHTML = `<h1>Luyện viết</h1>
      <div class="row"><label class="f" style="flex:1;min-width:240px">Đề<select id="wSel">${questionOptions(p.id)}</select></label><button class="btn" id="wPaste">+ Dán đề mới</button></div>
      <section class="panel" style="margin-top:12px"><p class="en lk" style="font-size:17px;margin:0">${p.lines.map(esc).join('<br>')}</p>
        <div class="row small" style="margin-top:10px"><span>Dạng bài:</span><select id="wType" aria-label="Dạng bài">${D.templates.map(t => `<option value="${t.code}" ${t.code === typeCode ? 'selected' : ''}>${esc(typeName(t.code))}</option>`).join('')}</select>
          <span class="muted">${p.q ? 'Theo file: ' + esc(p.q.template) : 'App nhận diện: ' + esc(det.why)}</span></div></section>
      <div class="row" style="margin:14px 0">
        <div class="seg" role="group" aria-label="Chế độ"><button type="button" data-mode="full" aria-pressed="${mode === 'full'}">Cả bài</button><button type="button" data-mode="para" aria-pressed="${mode === 'para'}">Luyện một đoạn</button></div>
        ${mode === 'para' ? `<div class="seg" role="group" aria-label="Đoạn">${['intro', 'body1', 'body2', 'conclusion'].map(x => `<button type="button" data-part="${x}" aria-pressed="${part === x}">${Grader.PART_VI[x]}</button>`).join('')}</div>` : ''}
        <div class="seg" role="group" aria-label="Mục tiêu số từ"><button type="button" data-tg="short" aria-pressed="${dr.target === 'short'}">350–400</button><button type="button" data-tg="long" aria-pressed="${dr.target === 'long'}">450–500</button></div>
      </div>
      <div class="row" style="margin-bottom:12px"><span class="small muted">Mức trợ giúp:</span><div class="seg" role="group" aria-label="Mức trợ giúp" id="wHelp">${Write.HELP.map(([h, l]) => `<button type="button" data-h="${h}" aria-pressed="${dr.help === h}">${l}</button>`).join('')}</div></div>
      <div class="editor-wrap">
        <div>
          <div id="wHelpBox"></div>
          <label class="f"><span>Bài viết – mỗi đoạn cách nhau một dòng trống. Tự lưu nháp trên máy.</span>
            <textarea id="wIn" class="essay-in" spellcheck="true" placeholder="${mode === 'para' ? 'Viết ' + Grader.PART_VI[part] + '…' : 'Introduction…\n\nBody 1…\n\nBody 2…\n\nConclusion…'}">${esc(dr.text)}</textarea></label>
          <div class="row" style="margin-top:10px">
            <button class="btn pri" id="wGrade">Nộp & chấm checklist</button>
            ${AI.available() ? '<button class="btn" id="wAI" aria-label="Chấm bài bằng Claude (gửi bài viết)">✨ Chấm bằng Claude</button><button class="btn" id="wTr">Dịch từng câu (AI)</button>' : ''}
            <button class="btn ghost" id="wIdeas">Chèn dàn ý từ Tìm ý</button>
            <button class="btn ghost" id="wClear">Xóa bài</button></div>
          ${AI.available() ? '<p class="small muted">Bài viết chỉ được gửi cho Claude khi bạn bấm “Chấm bằng Claude” hoặc nút dịch.</p>' : ''}
          <details class="box" style="margin-top:12px"><summary>Xem trước có tô màu (từ nối PEER, chỗ trống, lỗi)</summary><div id="wPrev" class="en" style="white-space:pre-wrap;font-size:16px"></div></details>
          <div id="wRes" style="margin-top:16px"></div>
        </div>
        <aside class="panel" style="position:sticky;top:12px">
          ${S.timer && mode === 'full' ? `<div class="row" style="justify-content:space-between"><span class="timer" id="wTimer" aria-live="off">60:00</span><span><button class="btn sm" id="wTStart">Bắt đầu</button> <button class="btn sm ghost" id="wTReset" aria-label="Đặt lại đồng hồ">↺</button></span></div><p class="small muted" style="margin:4px 0 10px">5 phút đọc đề · 45 phút viết · 10 phút soát lỗi</p>` : ''}
          <div id="wMeters"></div>
          <div id="wLive" class="small"></div>
        </aside>
      </div>`;
    // sự kiện
    $('#wSel').onchange = () => Router.go('write', $('#wSel').value);
    $('#wPaste').onclick = () => Identify.paste();
    $('#wType').onchange = () => { (Write.typeOverride || (Write.typeOverride = {}))[p.id] = $('#wType').value; Write.render(root, p.id); };
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { Write.mode = b.dataset.mode; Write.render(root, p.id); });
    root.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { Write.part = b.dataset.part; Write.render(root, p.id); });
    root.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { dr.target = b.dataset.tg; Store.save(); Write.render(root, p.id); });
    $('#wHelp').onclick = e => {
      const b = e.target.closest('[data-h]'); if (!b) return;
      if (b.dataset.h === 'd' && !dr.submitted) { UI.toast('Bài mẫu chỉ mở sau khi bạn nộp bài (bấm “Nộp & chấm”).'); return; }
      dr.help = b.dataset.h; Store.save(); $$('#wHelp [data-h]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); Write.helpBox();
    };
    const ta = $('#wIn');
    let saveT = null;
    ta.oninput = () => { dr.text = ta.value; dr.updated = Date.now(); Write.live(); clearTimeout(saveT); saveT = setTimeout(() => Store.save(), 400); };
    $('#wGrade').onclick = () => Write.grade();
    if ($('#wAI')) $('#wAI').onclick = () => Write.gradeAI();
    if ($('#wTr')) $('#wTr').onclick = () => Write.translate();
    $('#wIdeas').onclick = () => Write.insertIdeas();
    $('#wClear').onclick = async () => { if (await UI.confirm('Xóa toàn bộ bài đang viết của đề này?', 'Xóa')) { dr.text = ''; dr.submitted = false; dr.elapsed = 0; Store.save(); Write.render(root, p.id); } };
    if ($('#wTStart')) Write.initTimer(dr);
    Write.helpBox(); Write.live();
  },

  /* ---------- đồng hồ ---------- */
  initTimer(dr) {
    const el = $('#wTimer'), btn = $('#wTStart');
    const show = () => { const left = Math.max(0, 3600 - dr.elapsed); el.textContent = pad2(Math.floor(left / 60)) + ':' + pad2(left % 60); el.classList.toggle('low', left <= 600); };
    const tick = () => { dr.elapsed++; show(); if (dr.elapsed % 15 === 0) Store.save(); if (dr.elapsed >= 3600) { stop(); UI.toast('Hết 60 phút! Soát lỗi và nộp bài.', 5000); } if (dr.elapsed === 3000) UI.toast('Còn 10 phút – chuyển sang soát lỗi (A3).', 5000); if (!$('#wTimer')) stop(); };
    const start = () => { if (Write.timerId) return; Write.timerId = setInterval(tick, 1000); dr.running = true; btn.textContent = 'Tạm dừng'; };
    const stop = () => { clearInterval(Write.timerId); Write.timerId = null; dr.running = false; if (btn) btn.textContent = 'Tiếp tục'; Store.save(); };
    btn.onclick = () => Write.timerId ? stop() : start();
    $('#wTReset').onclick = () => { stop(); dr.elapsed = 0; btn.textContent = 'Bắt đầu'; show(); };
    show(); if (dr.elapsed) btn.textContent = 'Tiếp tục';
  },

  /* ---------- trợ giúp ---------- */
  helpBox() {
    const { p, dr } = Write.cur, ctx = Write.ctx, box = $('#wHelpBox'); if (!box) return;
    const fk = Grader.frameKey(ctx.target), t = Templates.find(ctx.typeCode);
    if (dr.help === 'a') { box.innerHTML = ''; return; }
    if (dr.help === 'b') {
      const plain = Templates.plainText(ctx.typeCode, fk);
      const parts = plain.split('\n\n'); const idx = { intro: 0, body1: 1, body2: 2, conclusion: 3 }[ctx.part];
      const show = ctx.mode === 'para' ? parts[idx] : plain;
      box.innerHTML = `<details class="box" open><summary>Template ${esc(ctx.typeCode)} (${fk === 'short' ? '350–400' : '450–500'} từ) – thay các [chỗ trống]</summary>
        <div class="en lk" style="white-space:pre-wrap;font-size:15px">${Text.markPh(esc(show))}</div>
        <div class="row" style="margin-top:8px"><button class="btn sm" id="wInsTpl">Chép template vào ô viết</button><a class="btn sm ghost" href="#templates-${ctx.typeCode}">Mở trang Template</a></div></details>`;
      $('#wInsTpl').onclick = async () => {
        const ta = $('#wIn');
        if (ta.value.trim() && !await UI.confirm('Thay nội dung đang viết bằng template?', 'Thay')) return;
        ta.value = show; ta.dispatchEvent(new Event('input')); ta.focus();
      };
      box.onclick = e => { const ph = e.target.closest('.ph'); if (ph && ph.dataset.ph) { e.stopPropagation(); Templates.phHelp(ctx.typeCode, '', ph.dataset.ph, e.clientX, e.clientY); } };
      return;
    }
    if (dr.help === 'c') {
      const info = D.typeInfo[ctx.typeCode];
      const ideas = Store.state.ideas[p.id];
      const F = Grader.FRAMES[fk];
      const rows = [
        ['intro', `Câu 1 paraphrase đề (Phần D: 4 cách). Câu 2–3: thesis theo mẫu ${ctx.typeCode}.`, (t.parts[0].paras.flatMap(x => x.sents).map(s => s.en)[0] || '')],
        ['body1', `${info.body1}. Câu dẫn + 2 luận điểm PEER + câu khóa.`, (p.q && p.q.outline[0] ? p.q.outline[0].points.map(x => x.main).join(' / ') : '')],
        ['body2', `${info.body2}. Câu dẫn + 2 luận điểm PEER + câu khóa${info.opinion === 'required' ? ' (nêu rõ ý kiến)' : ''}.`, (p.q && p.q.outline[1] ? p.q.outline[1].points.map(x => x.main).join(' / ') : '')],
        ['conclusion', 'In conclusion + nhắc lại 2 ý mỗi body + ý kiến. Không thêm ý mới.', '']
      ].filter(r => ctx.mode !== 'para' || r[0] === ctx.part);
      box.innerHTML = `<details class="box" open><summary>Gợi ý từng đoạn</summary>
        ${rows.map(([k, what, ex]) => `<div style="margin:8px 0"><b>${Grader.PART_VI[k]}</b> <span class="tag">${F[k].join('–')} từ</span><div class="small">${esc(what)}</div>${ex ? `<div class="small muted en lk">${p.q && k !== 'intro' ? 'Ý trong dàn bài của file: ' : 'Mẫu: '}${esc(ex)}</div>` : ''}</div>`).join('')}
        ${ideas && ideas.points.some(x => x.main) ? '<p class="small">Bạn đã có dàn ý ở “Tìm ý” – bấm “Chèn dàn ý từ Tìm ý”.</p>' : `<p class="small"><a href="#ideas-${p.id}">Tìm ý cho đề này →</a></p>`}
        <p class="small muted">Từ nối PEER: Firstly / Secondly → This is because… → For example, … → As a result, …</p></details>`;
      return;
    }
    if (dr.help === 'd') {
      if (!dr.submitted) { box.innerHTML = '<div class="notice info">Bài mẫu sẽ mở sau khi bạn nộp bài.</div>'; return; }
      if (!p.q) { box.innerHTML = `<div class="notice info">Đề tự dán không có bài mẫu trong file. Xem template ${esc(ctx.typeCode)} hoặc dùng “Chấm bằng Claude” để nhận đoạn viết lại.</div>`; return; }
      const e = D.essays.find(x => x.qid === p.q.id);
      box.innerHTML = `<details class="box" open><summary>Bài mẫu ${esc(p.q.id)} (${esc(e.source === 'Tài liệu' ? 'từ tài liệu' : 'viết theo template')})</summary>${Essay.parasHTML(e.paras, p.text)}</details>`;
    }
  },
  insertIdeas() {
    const { p } = Write.cur, ideas = Store.state.ideas[p.id];
    if (!ideas || !ideas.points.some(x => x.main)) { UI.toast('Chưa có dàn ý cho đề này. Mở “Tìm ý” trước.'); Router.go('ideas', p.id); return; }
    const pt = i => { const x = ideas.points[i]; return [x.main, x.explain, x.example, x.result].filter(Boolean).join(' '); };
    const ta = $('#wIn');
    const block = Write.ctx.mode === 'para'
      ? (Write.ctx.part === 'body1' ? pt(0) + ' ' + pt(1) : Write.ctx.part === 'body2' ? pt(2) + ' ' + pt(3) : '')
      : `[Introduction]\n\n${pt(0)} ${pt(1)}\n\n${pt(2)} ${pt(3)}\n\n[Conclusion]`;
    ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + block.trim();
    ta.dispatchEvent(new Event('input')); UI.toast('Đã chèn dàn ý – nối thành đoạn văn hoàn chỉnh.');
  },

  /* ---------- đếm từ & tô màu trực tiếp ---------- */
  live() {
    const { dr } = Write.cur, ctx = Write.ctx, text = dr.text;
    const F = Grader.FRAMES[Grader.frameKey(ctx.target)];
    const words = Text.count(text);
    const meter = (label, n, [a, b]) => {
      const cls = n >= a && n <= b ? 'ok' : n > b * 1.15 || (n < a * 0.85 && n > 0) ? 'bad' : 'warn';
      return `<div class="meter"><span>${label}</span>${UI.bar(n / b * 100, cls)}<span class="n">${n}/${a}–${b}</span></div>`;
    };
    let html = '';
    if (ctx.mode === 'para') html = meter(Grader.PART_VI[ctx.part], words, F[ctx.part]);
    else {
      const sp = Grader.split(text);
      html = meter('<b>Tổng</b>', words, ctx.target) + ['intro', 'body1', 'body2', 'conclusion'].map(k => meter(Grader.PART_VI[k], Text.count(sp[k]), F[k])).join('');
      if (sp.n > 4) html += `<p class="small" style="color:var(--warn)">Đang có ${sp.n} đoạn – bài chuẩn có 4 đoạn.</p>`;
    }
    $('#wMeters').innerHTML = html;
    const peer = k => Grader.count(Grader.RE[k], ctx.mode === 'para' ? text : (ctx.mode === 'full' ? text : ''));
    const ph = [...new Set(text.match(/\[[^\]]{2,}\]/g) || [])];
    const sp = ctx.mode === 'para' ? null : Grader.split(text);
    const bodyPeer = b => ['P', 'E', 'X', 'R'].map(k => `${k === 'X' ? 'Ex' : k}:${Grader.count(Grader.RE[k], b)}`).join(' ');
    $('#wLive').innerHTML = `<p style="margin:10px 0 4px"><b>Từ nối PEER</b> (cần ≥ 2 mỗi loại / body)</p>
      ${ctx.mode === 'para' ? `<div>${bodyPeer(text)}</div>` : `<div>Body 1 – ${bodyPeer(sp.body1)}</div><div>Body 2 – ${bodyPeer(sp.body2)}</div>`}
      ${ph.length ? `<div class="fb bad" style="margin-top:10px">Còn ${ph.length} chỗ trống chưa thay: ${ph.slice(0, 5).map(x => `<span class="ph">${esc(x)}</span>`).join(' ')}</div>` : ''}
      <p class="small muted" style="margin-top:10px">${Store.state.drafts[Write.cur.k].updated ? 'Đã lưu nháp ' + fmtDate(Store.state.drafts[Write.cur.k].updated) : ''}</p>`;
    // xem trước
    const prev = $('#wPrev');
    if (prev && prev.closest('details').open !== false) {
      const errs = Grammar.scan(text);
      let h = esc(text);
      h = h.replace(/\[[^\]]{2,}\]/g, m => `<span class="hl-ph">${m}</span>`);
      h = h.replace(new RegExp(`(${[Grader.RE.P, Grader.RE.E, Grader.RE.X, Grader.RE.R].map(r => r.source).join('|')})`, 'gi'), m => `<span class="hl-link">${m}</span>`);
      const marks = [...new Set(errs.map(e => e.text))].filter(t => t.length > 2).slice(0, 30);
      marks.forEach(m => { const e = esc(m); h = h.split(e).join(`<span class="hl-err" title="Có thể sai">${e}</span>`); });
      prev.innerHTML = h || '<span class="muted">Chưa có nội dung.</span>';
    }
  },

  /* ---------- chấm ---------- */
  grade() {
    const { p, dr } = Write.cur, ctx = Write.ctx;
    if (Text.count(dr.text) < 20) { UI.toast('Bài còn quá ngắn để chấm.'); return; }
    const r = Grader.rule(dr.text, ctx);
    dr.submitted = true;
    const rec = { id: uid(), qid: p.id, prompt: p.text, type: ctx.typeCode, mode: ctx.mode, part: ctx.part, target: ctx.target, text: dr.text, words: r.words, time: dr.elapsed, date: Date.now(),
      rule: { pct: r.pct, score: r.score, max: r.max, items: r.items.map(i => ({ id: i.id, pts: i.pts, max: i.max, status: i.status, code: i.code })) }, errors: r.errors.map(e => e.code) };
    Store.state.essays.push(rec);
    r.items.filter(i => i.status !== 'pass').forEach(i => { if (!['errors', 'bank', 'lengths'].includes(i.id)) Store.addMistake(i.code); });
    r.errors.forEach(e => Store.addMistake(e.code));
    Store.touch('write'); Store.save();
    Write.lastRec = rec;
    $('#wRes').innerHTML = `<section class="panel"><h2 style="margin-top:0">Kết quả checklist</h2>${Grader.ruleHTML(r)}
      <div class="row" style="margin-top:12px">${AI.available() ? '<button class="btn pri" id="wAI2">✨ Chấm sâu bằng Claude (gửi bài)</button>' : '<span class="small muted">Muốn chấm theo 4 tiêu chí bằng AI? Bật AI trong <a href="#caidat">Cài đặt</a>.</span>'}
        ${p.q ? '<button class="btn" id="wSample">Xem bài mẫu</button>' : ''}<a class="btn ghost" href="#history">Lịch sử bài viết</a></div></section>`;
    if ($('#wAI2')) $('#wAI2').onclick = () => Write.gradeAI();
    if ($('#wSample')) $('#wSample').onclick = () => { dr.help = 'd'; Store.save(); $$('#wHelp [data-h]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.h === 'd'))); Write.helpBox(); $('#wHelpBox').scrollIntoView({ behavior: 'smooth' }); };
    $('#wRes').scrollIntoView({ behavior: 'smooth' });
  },
  async gradeAI() {
    const { dr } = Write.cur, ctx = Write.ctx;
    if (Text.count(dr.text) < 40) { UI.toast('Bài còn quá ngắn để chấm bằng AI.'); return; }
    if (!Write.lastRec || Write.lastRec.text !== dr.text) Write.grade();
    const rec = Write.lastRec;
    const box = document.createElement('section'); box.className = 'panel'; box.style.marginTop = '16px';
    box.innerHTML = '<h2 style="margin-top:0">Chấm bằng Claude</h2><p class="muted">Đang gửi bài viết cho Claude và chờ kết quả (có thể mất 20–60 giây)…</p>';
    $('#wRes').appendChild(box); box.scrollIntoView({ behavior: 'smooth' });
    $$('#wAI, #wAI2').forEach(b => b.disabled = true);
    try {
      const r = await Grader.ai(dr.text, ctx);
      rec.ai = { course: r.course, scaleMax: r.scaleMax, overall: r.overall_band, bands: Object.fromEntries(Object.entries(r.scores).map(([k, v]) => [k, v.band])), full: r };
      Store.save();
      box.innerHTML = '<h2 style="margin-top:0">Chấm bằng Claude</h2>' + Grader.aiHTML(r);
    } catch (e) { box.innerHTML = `<h2 style="margin-top:0">Chấm bằng Claude</h2><div class="notice bad">${esc(AI.errMsg(e))}</div>`; }
    $$('#wAI, #wAI2').forEach(b => b.disabled = false);
  },
  /** Dịch bài của chính người học: chỉ gửi từng câu khi bấm nút VI. */
  translate() {
    const sens = Text.sentences(Write.cur.dr.text.replace(/\n+/g, ' '));
    if (!sens.length) { UI.toast('Chưa có nội dung.'); return; }
    UI.modal('Dịch bài của tôi theo từng câu', `<p class="small muted">Bấm “VI” cạnh câu nào thì chỉ câu đó được gửi cho AI để dịch. “Giải thích” cho biết câu đúng/sai và cách sửa.</p>
      <div class="en" style="font-size:16px">${sens.map(s => `<p style="margin:8px 0"><span class="lk">${esc(s)}</span> <button type="button" class="tb" data-tr="${esc(s)}" data-ctx="${esc(Write.ctx.prompt)}">VI</button> <button type="button" class="tb" data-explain="${esc(s)}">Giải thích</button></p>`).join('')}</div>`, { wide: true });
  }
};
Views.write = { render: Write.render };
