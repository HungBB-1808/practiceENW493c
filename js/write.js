/* =====================================================================
   write.js – Phòng luyện viết.
   - Chọn đề bằng thẻ (10 đề cũ + đề tự dán), tự nhận dạng bài.
   - Viết theo 4 ô (Mở bài, Body 1, Body 2, Kết bài) hoặc 1 ô; mỗi ô có
     số từ theo khung A3, chip từ nối PEER lấy từ template của dạng bài,
     nút chèn khung câu và bộ đếm PEER cho từng body.
   - Đồng hồ 60 phút chia 3 giai đoạn theo A3 (đọc đề · viết · kiểm lỗi).
   - Dàn ý nhanh 4 ý (đồng bộ với “Tìm ý”), soát lỗi tại chỗ.
   - Chấm checklist (lớp 1) và chấm bằng Claude (lớp 2, chỉ khi bấm).
   - Tự lưu nháp; chế độ tập trung ẩn menu; thanh dưới cùng trên điện thoại.
   ===================================================================== */
'use strict';
const Write = {
  timerId: null,
  PARTS: ['intro', 'body1', 'body2', 'conclusion'],
  HELP: [['a', 'Chỉ có đề'], ['b', 'Khung template'], ['c', 'Gợi ý từng đoạn'], ['d', 'Bài mẫu (sau khi nộp)']],
  key(pid, mode, part) { return pid + ':' + (mode === 'para' ? 'para-' + part : 'full'); },
  draft(k) { const d = Store.state.drafts; return d[k] || (d[k] = { text: '', help: 'a', elapsed: 0, running: false, updated: 0, submitted: false }); },
  layout() { return Store.state.settings.writeLayout || 'boxes'; },

  /** Tách văn bản thành 4 ô. */
  toBoxes(text) {
    const ps = Text.paragraphs(text || '');
    if (ps.length >= 4) return [ps[0], ps[1], ps.slice(2, -1).join(' '), ps[ps.length - 1]];
    return [0, 1, 2, 3].map(i => ps[i] || '');
  },
  fromBoxes(b) { return b.map(x => String(x || '').replace(/\s*\n+\s*/g, ' ').trim()).join('\n\n').replace(/^\n+|\n+$/g, ''); },
  /** Nội dung từng phần (theo ô nếu đang viết 4 ô, nếu không thì tách đoạn). */
  partsOf() {
    const { dr } = Write.cur, ctx = Write.ctx;
    if (ctx.mode === 'para') return { [ctx.part]: dr.text };
    if (Write.layout() === 'boxes' && dr.boxes) return { intro: dr.boxes[0], body1: dr.boxes[1], body2: dr.boxes[2], conclusion: dr.boxes[3] };
    const sp = Grader.split(dr.text); return { intro: sp.intro, body1: sp.body1, body2: sp.body2, conclusion: sp.conclusion, n: sp.n };
  },
  attempts(pid) { return Store.state.essays.filter(e => e.qid === pid && e.mode === 'full'); },

  /* ============================================================ render */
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
    const lay = mode === 'para' ? 'single' : Write.layout();
    if (lay === 'boxes' && !dr.boxes) dr.boxes = Write.toBoxes(dr.text);
    Write.ctx = ctx; Write.cur = { p, k, dr, lay };
    const info = D.typeInfo[typeCode] || {};
    const att = Write.attempts(p.id), best = att.length ? Math.max(...att.map(a => a.rule.pct)) : null;
    const fk = Grader.frameKey(target), F = Grader.FRAMES[fk];
    const parts = mode === 'para' ? [part] : Write.PARTS;

    root.innerHTML = `
      <header class="page-h"><div><div class="eyebrow">Luyện viết</div><h1>Phòng viết bài</h1></div>
        <div class="row"><button class="btn" id="wPick">${svg('templates')} Đổi đề</button><button class="btn ghost" id="wFocus" aria-pressed="${document.body.classList.contains('focus')}">⛶ Tập trung</button></div></header>
      <section class="prompt-card">
        <div class="row" style="gap:6px"><span class="tag navy">${esc(p.q ? p.q.id : 'Đề của tôi')}</span><span class="tag">${esc(typeName(typeCode))}</span><span class="tag">${target.join('–')} từ</span>
          ${att.length ? `<span class="tag ok">Đã nộp ${att.length} lần · cao nhất ${best}%</span>` : ''}</div>
        <p class="en lk prompt-text">${p.lines.map(esc).join('<br>')}</p>
        <details class="mini"><summary>Dịch đề · đổi dạng bài</summary>
          ${p.q && p.q.promptVi ? `<p class="small">${esc(p.q.promptVi)} <span class="tag sup">bản dịch trong tài liệu</span></p>` : ''}
          <label class="f">Dạng bài <select id="wType">${D.templates.map(t => `<option value="${t.code}" ${t.code === typeCode ? 'selected' : ''}>${esc(typeName(t.code))}</option>`).join('')}</select></label>
          <p class="small muted">${p.q ? 'Theo tài liệu: ' + esc(p.q.template) : 'App nhận diện: ' + esc(det.why)} · Body 1: ${esc(info.body1 || '')} · Body 2: ${esc(info.body2 || '')}</p>
        </details>
      </section>
      <div class="toolbar" role="toolbar" aria-label="Thiết lập bài viết">
        <div class="seg" role="group" aria-label="Chế độ"><button type="button" data-mode="full" aria-pressed="${mode === 'full'}">Cả bài</button><button type="button" data-mode="para" aria-pressed="${mode === 'para'}">Một đoạn</button></div>
        ${mode === 'para' ? `<div class="seg" role="group" aria-label="Đoạn">${Write.PARTS.map(x => `<button type="button" data-part="${x}" aria-pressed="${part === x}">${Grader.PART_VI[x]}</button>`).join('')}</div>` : `<div class="seg" role="group" aria-label="Bố cục ô viết"><button type="button" data-lay="boxes" aria-pressed="${lay === 'boxes'}">4 ô</button><button type="button" data-lay="single" aria-pressed="${lay === 'single'}">1 ô</button></div>`}
        <div class="seg" role="group" aria-label="Mục tiêu số từ"><button type="button" data-tg="short" aria-pressed="${dr.target === 'short'}">350–400</button><button type="button" data-tg="long" aria-pressed="${dr.target === 'long'}">450–500</button></div>
        <label class="sel"><span>Trợ giúp</span><select id="wHelp" aria-label="Mức trợ giúp">${Write.HELP.map(([h, l]) => `<option value="${h}" ${dr.help === h ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <div class="w-grid">
        <div class="w-main">
          ${mode === 'full' ? Write.planHTML(p) : ''}
          <div id="wHelpBox"></div>
          ${lay === 'boxes' ? parts.map((x, i) => Write.boxHTML(x, i, F[x], info, dr)).join('') : Write.singleHTML(parts, dr, F, info)}
          <div class="row w-actions">
            <button class="btn pri" id="wGrade" title="Ctrl + Enter">Nộp & chấm checklist</button>
            ${AI.available() ? '<button class="btn" id="wAI" aria-label="Chấm bài bằng Claude (gửi bài viết)">✨ Chấm bằng Claude</button>' : ''}
            <button class="btn" id="wCheck">Soát lỗi</button>
            <details class="more"><summary class="btn ghost" aria-label="Thêm thao tác">⋯ Thêm</summary><div class="menu">
              ${AI.available() ? '<button type="button" id="wTr">Dịch từng câu (AI)</button>' : ''}
              <button type="button" id="wCopy">Sao chép bài</button>
              <button type="button" id="wNew">Viết lại bản mới</button>
              <button type="button" id="wClear">Xóa bài</button></div></details>
          </div>
          ${AI.available() ? '<p class="small muted">Bài viết chỉ được gửi cho Claude khi bạn bấm “Chấm bằng Claude” hoặc nút dịch.</p>' : ''}
          <div id="wRes"></div>
        </div>
        <aside class="w-side" aria-label="Bảng theo dõi">
          ${S.timer && mode === 'full' ? Write.timerHTML() : ''}
          <div class="card"><div class="card-h"><b>Số từ</b><span class="muted small" id="wSaved"></span></div><div id="wMeters"></div></div>
          ${mode === 'para' && !/body/.test(part) ? '' : '<div class="card"><div class="card-h"><b>Khung PEER</b><span class="muted small">≥ 2 mỗi loại / body</span></div><div id="wPeer"></div></div>'}
          <div id="wLive"></div>
          <div class="card" id="wIssuesCard" hidden><div class="card-h"><b>Soát lỗi</b><button class="btn sm ghost" id="wIssuesX" aria-label="Đóng danh sách lỗi">✕</button></div><div id="wIssues"></div></div>
        </aside>
      </div>
      <div class="w-dock" aria-label="Thanh viết bài">
        ${S.timer && mode === 'full' ? '<button type="button" class="dock-t" id="dTimer" aria-label="Bắt đầu / tạm dừng đồng hồ">60:00</button>' : ''}
        <span class="dock-w" id="dWords">0 từ</span><span class="dock-p" id="dPeer"></span>
        <button type="button" class="btn pri sm" id="dGrade">Nộp</button>
      </div>`;
    Write.bind(root);
  },

  /* ---------- các khối giao diện ---------- */
  planHTML(p) {
    const st = Ideas.data(p.id), filled = st.points.filter(x => x.main.trim()).length;
    const names = ['Body 1 · ý 1', 'Body 1 · ý 2', 'Body 2 · ý 1', 'Body 2 · ý 2'];
    return `<details class="card plan" ${filled ? '' : 'open'}><summary><b>Dàn ý nhanh</b> <span class="muted small">5 phút đầu: chọn 2 ý cho mỗi body (${filled}/4)</span></summary>
      <div class="plan-grid">${st.points.map((x, i) => `<label class="f"><span>${names[i]}${x.aspect ? ` <span class="tag">${esc(Ideas.asp(x.aspect).en)}</span>` : ''}</span><input type="text" data-plan="${i}" value="${esc(x.main)}" placeholder="Main idea – một mệnh đề ngắn"></label>`).join('')}</div>
      <div class="row"><button type="button" class="btn sm" id="wPlanIns">Chèn dàn ý vào bài</button><a class="btn sm ghost" href="#ideas-${esc(p.id)}">Tìm ý đầy đủ (12 khía cạnh, PEER) →</a></div></details>`;
  },
  /** Câu mở đầu của template (bỏ phần [chỗ trống]) → chip từ nối. */
  starters(code, part) {
    const t = Templates.find(code); if (!t) return [];
    const pt = t.parts.find(x => x.id === part); if (!pt) return [];
    if (/body/.test(part)) return pt.paras.filter(q => q.kind === 'point').flatMap(q => q.sents.map(s => ({ role: s.role, text: s.en.split('[')[0].trim() }))).filter(x => x.text);
    return [];
  },
  partSents(code, part) {
    const t = Templates.find(code); const pt = t && t.parts.find(x => x.id === part);
    return pt ? pt.paras.flatMap(q => q.sents.map(s => s.en)) : [];
  },
  boxHTML(k, i, frame, info, dr) {
    const purpose = { intro: 'Câu 1 paraphrase đề · câu 2–3 nêu quan điểm / báo trước nội dung', body1: info.body1, body2: info.body2, conclusion: 'Nhắc lại ý chính + quan điểm, không thêm ý mới' }[k];
    const st = Write.starters(Write.ctx.typeCode, k);
    const chips = /body/.test(k)
      ? st.map(x => `<button type="button" class="ins r-${x.role}" data-ins="${esc(x.text)} " data-box="${k}" title="${esc(Explain.ROLE_VI[x.role] || '')}"><i>${x.role === 'X' ? 'Ex' : x.role}</i>${esc(x.text)}</button>`).join('')
      : Write.partSents(Write.ctx.typeCode, k).map(s => `<button type="button" class="ins" data-ins="${esc(s)} " data-box="${k}" title="Chèn câu khung">${esc(s.length > 46 ? s.slice(0, 44) + '…' : s)}</button>`).join('');
    const val = dr.boxes ? dr.boxes[i] : '';
    return `<section class="wbox" data-part="${k}">
      <header><b>${Grader.PART_VI[k]}</b><span class="muted small purpose">${esc(purpose || '')}</span><span class="wcount" id="wc-${k}">0 / ${frame.join('–')}</span></header>
      <div class="hint" id="wh-${k}"></div>
      <textarea class="essay-in auto" data-box="${k}" id="wb-${k}" spellcheck="true" rows="${/body/.test(k) ? 7 : 3}" aria-label="${Grader.PART_VI[k]}" placeholder="${esc(Write.placeholder(k))}">${esc(val)}</textarea>
      <div class="wtools">${/body/.test(k) ? `<div class="peer-dots" id="wd-${k}"></div>` : ''}
        <div class="ins-row" aria-label="Chèn từ nối / câu khung">${chips}<button type="button" class="ins frame" data-frame="${k}">＋ Khung đoạn</button></div></div>
    </section>`;
  },
  singleHTML(parts, dr, F, info) {
    const k = parts.length === 1 ? parts[0] : null;
    const st = k && /body/.test(k) ? Write.starters(Write.ctx.typeCode, k) : [];
    return `<section class="wbox single">
      <header><b>${k ? Grader.PART_VI[k] : 'Bài viết'}</b><span class="muted small purpose">${k ? esc({ intro: 'Paraphrase + quan điểm', body1: info.body1, body2: info.body2, conclusion: 'Tóm tắt, không thêm ý mới' }[k] || '') : 'Mỗi đoạn cách nhau một dòng trống'}</span>${k ? `<span class="wcount" id="wc-${k}">0 / ${F[k].join('–')}</span>` : ''}</header>
      ${k ? `<div class="hint" id="wh-${k}"></div>` : ''}
      <textarea id="wIn" class="essay-in auto" spellcheck="true" rows="${k ? 8 : 18}" placeholder="${k ? esc(Write.placeholder(k)) : 'Introduction…\n\nBody 1…\n\nBody 2…\n\nConclusion…'}">${esc(dr.text)}</textarea>
      ${k ? `<div class="wtools">${/body/.test(k) ? `<div class="peer-dots" id="wd-${k}"></div>` : ''}<div class="ins-row">${st.map(x => `<button type="button" class="ins r-${x.role}" data-ins="${esc(x.text)} " title="${esc(Explain.ROLE_VI[x.role] || '')}"><i>${x.role === 'X' ? 'Ex' : x.role}</i>${esc(x.text)}</button>`).join('')}<button type="button" class="ins frame" data-frame="${k}">＋ Khung đoạn</button></div></div>` : ''}
    </section>`;
  },
  placeholder(k) {
    const s = Write.partSents(Write.ctx.typeCode, k);
    return s.length ? s.slice(0, 2).join(' ') : '';
  },
  timerHTML() {
    const plan = (D.partA.plan60 || []).map(r => ({ min: parseInt(r.time, 10) || 0, task: r.task, detail: r.detail }));
    Write.PHASES = plan.length ? plan : [{ min: 5, task: 'Đọc đề' }, { min: 45, task: 'Viết' }, { min: 10, task: 'Kiểm lỗi' }];
    return `<div class="card timer-card"><div class="card-h"><b>Đồng hồ 60 phút</b><button class="btn sm ghost" id="wTReset" aria-label="Đặt lại đồng hồ">↺</button></div>
      <div class="row" style="justify-content:space-between"><span class="timer" id="wTimer" aria-live="off">60:00</span><button class="btn sm pri" id="wTStart">Bắt đầu</button></div>
      <div class="phases" id="wPhases">${Write.PHASES.map((x, i) => `<div class="ph-seg" style="flex:${x.min}" data-i="${i}" title="${esc(x.task)} · ${x.min} phút"><i></i></div>`).join('')}</div>
      <div class="phase-legend" id="wLegend">${Write.PHASES.map((x, i) => `<span data-i="${i}">${esc(x.task)} ${x.min}′</span>`).join('')}</div>
      <p class="small muted" id="wPhaseTip" style="margin:6px 0 0"></p></div>`;
  },

  /* ---------- sự kiện ---------- */
  bind(root) {
    const { p, dr, lay } = Write.cur, ctx = Write.ctx;
    $('#wPick').onclick = () => Write.pick();
    $('#wFocus').onclick = e => { const on = document.body.classList.toggle('focus'); e.currentTarget.setAttribute('aria-pressed', String(on)); };
    $('#wType').onchange = () => { (Write.typeOverride || (Write.typeOverride = {}))[p.id] = $('#wType').value; Write.render(root, p.id); };
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { Write.mode = b.dataset.mode; Write.render(root, p.id); });
    root.querySelectorAll('[data-part]').forEach(b => { if (b.tagName === 'BUTTON') b.onclick = () => { Write.part = b.dataset.part; Write.render(root, p.id); }; });
    root.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => {
      const to = b.dataset.lay; if (to === lay) return;
      if (to === 'boxes') dr.boxes = Write.toBoxes(dr.text); else { dr.text = Write.fromBoxes(dr.boxes || Write.toBoxes(dr.text)); }
      Store.state.settings.writeLayout = to; Store.save(); Write.render(root, p.id);
    });
    root.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { dr.target = b.dataset.tg; Store.save(); Write.render(root, p.id); });
    $('#wHelp').onchange = e => {
      const h = e.target.value;
      if (h === 'd' && !dr.submitted) { UI.toast('Bài mẫu chỉ mở sau khi bạn nộp bài (bấm “Nộp & chấm”).'); e.target.value = dr.help; return; }
      dr.help = h; Store.save(); Write.helpBox();
    };
    // ô viết
    let saveT = null;
    const changed = () => { dr.updated = Date.now(); Write.live(); clearTimeout(saveT); saveT = setTimeout(() => Store.save(), 400); };
    root.querySelectorAll('textarea.essay-in').forEach(ta => {
      Write.grow(ta);
      ta.addEventListener('input', () => {
        Write.grow(ta);
        if (ta.dataset.box) { dr.boxes[Write.PARTS.indexOf(ta.dataset.box)] = ta.value; dr.text = Write.fromBoxes(dr.boxes); }
        else dr.text = ta.value;
        changed();
      });
      ta.addEventListener('focus', () => { Write.lastTa = ta; });
      ta.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); Write.grade(); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); Store.save(); UI.toast('Đã lưu nháp.'); }
      });
    });
    $('.w-grid', root).addEventListener('click', e => {
      const ins = e.target.closest('[data-ins]'); if (ins) { Write.insert(ins.dataset.ins, ins.dataset.box); return; }
      const fr = e.target.closest('[data-frame]'); if (fr) { Write.insertFrame(fr.dataset.frame); return; }
      const ph = e.target.closest('.hint .ph, #wHelpBox .ph'); if (ph && ph.dataset.ph) { e.stopPropagation(); Templates.phHelp(ctx.typeCode, '', ph.dataset.ph, e.clientX, e.clientY); return; }
      const iss = e.target.closest('[data-issue]'); if (iss) { Write.locate(iss.dataset.issue); }
    });
    // dàn ý nhanh
    root.querySelectorAll('[data-plan]').forEach(inp => inp.oninput = () => { const st = Ideas.data(p.id); st.points[+inp.dataset.plan].main = inp.value; st.updated = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => Store.save(), 400); });
    if ($('#wPlanIns')) $('#wPlanIns').onclick = () => Write.insertIdeas();
    // nút
    $('#wGrade').onclick = () => Write.grade();
    $('#dGrade').onclick = () => Write.grade();
    $('#wCheck').onclick = () => Write.issues(true);
    $('#wIssuesX').onclick = () => { $('#wIssuesCard').hidden = true; };
    if ($('#wAI')) $('#wAI').onclick = () => Write.gradeAI();
    if ($('#wTr')) $('#wTr').onclick = () => Write.translate();
    $('#wCopy').onclick = () => UI.copy(dr.text);
    $('#wNew').onclick = async () => { if (!dr.text.trim() || await UI.confirm('Bắt đầu bản mới cho đề này? Bài đã nộp vẫn còn trong Lịch sử; bản nháp hiện tại sẽ bị xóa.', 'Viết bản mới')) Write.reset(root); };
    $('#wClear').onclick = async () => { if (await UI.confirm('Xóa toàn bộ bài đang viết của đề này?', 'Xóa')) Write.reset(root); };
    root.querySelectorAll('details.more').forEach(d => d.addEventListener('click', e => { if (e.target.closest('.menu button')) d.open = false; }));
    if ($('#wTStart')) Write.initTimer(dr);
    Write.helpBox(); Write.live();
  },
  reset(root) {
    const { p, dr } = Write.cur;
    dr.text = ''; dr.boxes = dr.boxes ? ['', '', '', ''] : undefined; dr.submitted = false; dr.elapsed = 0; dr.running = false;
    if (dr.help === 'd') dr.help = 'a';
    Write.lastRec = null; Store.save(); Write.render(root, p.id);
  },
  grow(ta) { if (!ta.classList.contains('auto')) return; ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, ta.rows * 28) + 'px'; },
  /** Chèn chữ vào vị trí con trỏ của ô đang viết. */
  insert(txt, box) {
    let ta = box ? $('#wb-' + box) : null;
    if (!ta) ta = Write.lastTa && document.body.contains(Write.lastTa) ? Write.lastTa : $('#wIn') || $('textarea.essay-in');
    if (!ta) return;
    const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? s, before = ta.value.slice(0, s);
    const pre = before && !/\s$/.test(before) ? ' ' : '';
    ta.value = before + pre + txt + ta.value.slice(e);
    const pos = (before + pre + txt).length;
    ta.focus(); ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input'));
  },
  insertFrame(k) {
    const fk = Grader.frameKey(Write.ctx.target);
    const plain = Templates.plainText(Write.ctx.typeCode, fk).split('\n\n')[Write.PARTS.indexOf(k)] || '';
    const ta = $('#wb-' + k) || $('#wIn'); if (!ta) return;
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    Write.insert(plain, ta.dataset.box);
    UI.toast('Đã chèn khung – thay các [chỗ trống] tô vàng bằng ý của bạn.');
  },

  /* ---------- chọn đề ---------- */
  pick() {
    const row = (id, title, sub, tags) => {
      const a = Write.attempts(id), b = a.length ? Math.max(...a.map(x => x.rule.pct)) : null;
      return `<button type="button" class="pick ${id === Write.cur.p.id ? 'cur' : ''}" data-pid="${esc(id)}"><b>${esc(title)}</b><span class="small muted">${esc(sub)}</span><span class="row" style="gap:6px">${tags}${a.length ? `<span class="tag ok">${a.length} lần · ${b}%</span>` : '<span class="tag">chưa viết</span>'}</span></button>`;
    };
    const qs = D.questions.map(q => row(q.id, q.id + '. ' + q.title, q.prompt[0].slice(0, 110) + '…', `<span class="tag navy">${esc(q.template)}</span><span class="tag">${esc(q.wordRange.join('–'))}</span>`)).join('');
    const cs = (Store.state.customPrompts || []).map(c => { const d = Detect.type(c.text); return row(c.id, 'Đề của tôi', c.text.slice(0, 120) + '…', `<span class="tag navy">${esc(d.code)}</span>`); }).join('');
    const b = UI.modal('Chọn đề để viết', `<div class="row" style="margin-bottom:10px"><button class="btn sm" id="pkPaste">+ Dán đề mới</button><button class="btn sm ghost" id="pkRand">🎲 Đề ngẫu nhiên</button></div>
      <div class="pick-list">${qs}${cs}</div>`, { wide: true });
    b.onclick = e => { const x = e.target.closest('[data-pid]'); if (x) { UI.closeModal(); Router.go('write', x.dataset.pid); } };
    $('#pkPaste', b).onclick = () => { UI.closeModal(); Identify.paste(); };
    $('#pkRand', b).onclick = () => { UI.closeModal(); Router.go('write', D.questions[Math.floor(Math.random() * D.questions.length)].id); };
  },

  /* ---------- đồng hồ (3 giai đoạn A3) ---------- */
  initTimer(dr) {
    const el = $('#wTimer'), btn = $('#wTStart'), dock = $('#dTimer');
    const phaseAt = sec => { let acc = 0; for (let i = 0; i < Write.PHASES.length; i++) { acc += Write.PHASES[i].min * 60; if (sec < acc) return i; } return Write.PHASES.length - 1; };
    const show = () => {
      const left = Math.max(0, 3600 - dr.elapsed), t = pad2(Math.floor(left / 60)) + ':' + pad2(left % 60);
      el.textContent = t; el.classList.toggle('low', left <= 600);
      if (dock) { dock.textContent = (Write.timerId ? '⏸ ' : '▶ ') + t; dock.classList.toggle('low', left <= 600); }
      const pi = phaseAt(dr.elapsed); let acc = 0;
      $$('#wPhases .ph-seg').forEach((s, i) => { const len = Write.PHASES[i].min * 60; const f = clamp((dr.elapsed - acc) / len, 0, 1); acc += len; s.querySelector('i').style.backgroundSize = (f * 100) + '% 100%, auto'; s.classList.toggle('on', i === pi && dr.elapsed > 0); });
      $$('#wLegend span').forEach((s, i) => { s.innerHTML = i === pi && dr.elapsed > 0 ? `<b>${esc(Write.PHASES[i].task)} ${Write.PHASES[i].min}′</b>` : esc(Write.PHASES[i].task + ' ' + Write.PHASES[i].min + '′'); });
      const ph = Write.PHASES[pi];
      $('#wPhaseTip').textContent = dr.elapsed ? `${ph.task}: ${ph.detail || ''}` : 'Bấm Bắt đầu khi đọc đề. App nhắc khi chuyển bước.';
    };
    const tick = () => {
      if (!$('#wTimer')) { stop(); return; }
      const before = phaseAt(dr.elapsed); dr.elapsed++; show();
      if (dr.elapsed % 15 === 0) Store.save();
      const after = phaseAt(dr.elapsed); if (after !== before) UI.toast('Chuyển sang bước: ' + Write.PHASES[after].task + '.', 4500);
      if (dr.elapsed >= 3600) { stop(); UI.toast('Hết 60 phút! Soát lỗi và nộp bài.', 5000); }
    };
    const start = () => { if (Write.timerId) return; Write.timerId = setInterval(tick, 1000); dr.running = true; btn.textContent = 'Tạm dừng'; show(); };
    const stop = () => { clearInterval(Write.timerId); Write.timerId = null; dr.running = false; if (btn) btn.textContent = 'Tiếp tục'; show(); Store.save(); };
    btn.onclick = () => Write.timerId ? stop() : start();
    if (dock) dock.onclick = btn.onclick;
    $('#wTReset').onclick = () => { stop(); dr.elapsed = 0; btn.textContent = 'Bắt đầu'; show(); };
    if (dr.elapsed) btn.textContent = 'Tiếp tục';
    show();
  },

  /* ---------- trợ giúp theo từng đoạn ---------- */
  helpBox() {
    const { p, dr, lay } = Write.cur, ctx = Write.ctx;
    const fk = Grader.frameKey(ctx.target), F = Grader.FRAMES[fk], info = D.typeInfo[ctx.typeCode] || {};
    const plain = Templates.plainText(ctx.typeCode, fk).split('\n\n');
    const essay = p.q ? D.essays.find(x => x.qid === p.q.id) : null;
    const outline = p.q ? p.q.outline : null;
    const tip = {
      intro: `Câu 1 paraphrase đề (Phần D). Câu 2–3 theo mẫu ${ctx.typeCode}. Khung ${F.intro.join('–')} từ.`,
      body1: `${info.body1 || ''}: câu dẫn + 2 luận điểm PEER + câu khóa. Khung ${F.body1.join('–')} từ.`,
      body2: `${info.body2 || ''}: câu dẫn + 2 luận điểm PEER + câu khóa${info.opinion === 'required' ? ' (nêu rõ ý kiến)' : ''}. Khung ${F.body2.join('–')} từ.`,
      conclusion: `Nhắc lại 2 ý mỗi body + quan điểm, không thêm ý mới. Khung ${F.conclusion.join('–')} từ.`
    };
    const hint = k => {
      const i = Write.PARTS.indexOf(k);
      if (dr.help === 'b') return `<div class="hint-b"><div class="small muted">Khung ${esc(ctx.typeCode)} – bấm chỗ tô vàng để xem cần điền gì:</div><div class="en lk">${Text.markPh(esc(plain[i] || ''))}</div></div>`;
      if (dr.help === 'c') {
        const pts = outline && /body/.test(k) && outline[i - 1] ? outline[i - 1].points.map(x => x.main) : [];
        return `<div class="hint-c small">${esc(tip[k])}${pts.length ? `<div class="en lk muted">Ý trong dàn bài của tài liệu: ${pts.map(esc).join(' / ')}</div>` : ''}</div>`;
      }
      if (dr.help === 'd' && dr.submitted && essay) {
        const ep = Write.toBoxes(essay.paras.join('\n\n'))[i];
        return `<details class="hint-d"><summary class="small">Đoạn mẫu ${esc(p.q.id)}</summary><div class="en lk">${Essay.boldLinkers(esc(ep))}</div></details>`;
      }
      return '';
    };
    if (lay === 'boxes' || ctx.mode === 'para') {
      const ks = ctx.mode === 'para' ? [ctx.part] : Write.PARTS;
      ks.forEach(k => { const el = $('#wh-' + k); if (el) el.innerHTML = hint(k); });
      $('#wHelpBox').innerHTML = dr.help === 'd' && dr.submitted && !essay ? `<div class="notice info">Đề tự dán không có bài mẫu trong tài liệu. Xem template ${esc(ctx.typeCode)} hoặc dùng “Chấm bằng Claude” để nhận đoạn viết lại.</div>` : '';
      return;
    }
    // 1 ô cả bài
    const box = $('#wHelpBox');
    if (dr.help === 'a') { box.innerHTML = ''; return; }
    if (dr.help === 'b') { box.innerHTML = `<details class="card" open><summary><b>Template ${esc(ctx.typeCode)}</b> <span class="small muted">(${fk === 'short' ? '350–400' : '450–500'} từ) – thay các [chỗ trống]</span></summary><div class="en lk" style="white-space:pre-wrap">${Text.markPh(esc(plain.join('\n\n')))}</div><div class="row" style="margin-top:8px"><button class="btn sm" id="wInsTpl">Chép template vào ô viết</button></div></details>`;
      $('#wInsTpl').onclick = async () => { const ta = $('#wIn'); if (ta.value.trim() && !await UI.confirm('Thay nội dung đang viết bằng template?', 'Thay')) return; ta.value = plain.join('\n\n'); ta.dispatchEvent(new Event('input')); ta.focus(); };
      return; }
    if (dr.help === 'c') { box.innerHTML = `<details class="card" open><summary><b>Gợi ý từng đoạn</b></summary>${Write.PARTS.map(k => `<div style="margin:8px 0"><b>${Grader.PART_VI[k]}</b> ${hint(k)}</div>`).join('')}</details>`; return; }
    if (dr.help === 'd') {
      if (!dr.submitted) { box.innerHTML = '<div class="notice info">Bài mẫu sẽ mở sau khi bạn nộp bài.</div>'; return; }
      box.innerHTML = essay ? `<details class="card" open><summary><b>Bài mẫu ${esc(p.q.id)}</b></summary>${Essay.parasHTML(essay.paras, p.text)}</details>` : `<div class="notice info">Đề tự dán không có bài mẫu trong tài liệu.</div>`;
    }
  },
  insertIdeas() {
    const { p, dr, lay } = Write.cur, ideas = Store.state.ideas[p.id];
    if (!ideas || !ideas.points.some(x => x.main)) { UI.toast('Chưa có ý nào. Điền “Dàn ý nhanh” hoặc mở “Tìm ý”.'); return; }
    const st = k => Write.starters(Write.ctx.typeCode, k).filter(x => x.role === 'P').map(x => x.text);
    const pt = (i, lead) => { const x = ideas.points[i]; const main = x.main.trim(); if (!main) return ''; const m = lead ? lead + ' ' + main.replace(/^[A-Z]/, c => c.toLowerCase()).replace(/\.?$/, '.') : main; return [m, x.explain, x.example, x.result].filter(Boolean).join(' '); };
    const b1 = [pt(0, st('body1')[0]), pt(1, st('body1')[1])].filter(Boolean).join(' '), b2 = [pt(2, st('body2')[0]), pt(3, st('body2')[1])].filter(Boolean).join(' ');
    if (lay === 'boxes' && Write.ctx.mode === 'full') {
      [[1, b1], [2, b2]].forEach(([i, s]) => { if (!s) return; const ta = $('#wb-' + Write.PARTS[i]); ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + s; ta.dispatchEvent(new Event('input')); });
    } else {
      const ta = $('#wIn'); const block = Write.ctx.mode === 'para' ? (Write.ctx.part === 'body1' ? b1 : Write.ctx.part === 'body2' ? b2 : '') : `[Introduction]\n\n${b1}\n\n${b2}\n\n[Conclusion]`;
      if (!block) { UI.toast('Dàn ý chỉ dùng cho Body 1 / Body 2.'); return; }
      ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + block.trim(); ta.dispatchEvent(new Event('input'));
    }
    UI.toast('Đã chèn dàn ý – thêm Explanation, Example, Result cho từng ý.');
  },

  /* ---------- đếm từ & PEER trực tiếp ---------- */
  live() {
    const { dr, k } = Write.cur, ctx = Write.ctx;
    const F = Grader.FRAMES[Grader.frameKey(ctx.target)];
    const P = Write.partsOf(), text = dr.text;
    const words = Text.count(text);
    const cls = (n, [a, b]) => n >= a && n <= b ? 'ok' : n > b * 1.15 || (n < a * 0.85 && n > 0) ? 'bad' : 'warn';
    const meter = (label, n, fr) => `<div class="meter"><span>${label}</span>${UI.bar(n / fr[1] * 100, cls(n, fr))}<span class="n">${n}/${fr[0]}–${fr[1]}</span></div>`;
    const ks = ctx.mode === 'para' ? [ctx.part] : Write.PARTS;
    let html = ctx.mode === 'para' ? '' : meter('<b>Tổng</b>', words, ctx.target);
    html += ks.map(x => meter(Grader.PART_VI[x], Text.count(P[x]), F[x])).join('');
    if (P.n > 4) html += `<p class="small" style="color:var(--warn)">Đang có ${P.n} đoạn – bài chuẩn có 4 đoạn (cách nhau 1 dòng trống).</p>`;
    $('#wMeters').innerHTML = html;
    ks.forEach(x => { const c = $('#wc-' + x); if (c) { const n = Text.count(P[x]); c.textContent = `${n} / ${F[x].join('–')}`; c.className = 'wcount ' + (n ? cls(n, F[x]) : ''); } });
    // PEER
    const cnt = b => ({ P: Grader.count(Grader.RE.P, b), E: Grader.count(Grader.RE.E, b), X: Grader.count(Grader.RE.X, b), R: Grader.count(Grader.RE.R, b) });
    const dots = c => ['P', 'E', 'X', 'R'].map(r => `<span class="pd ${c[r] >= 2 ? 'full' : c[r] === 1 ? 'half' : ''}" title="${esc(Explain.ROLE_VI[r])}">${r === 'X' ? 'Ex' : r} ${Math.min(c[r], 9)}/2</span>`).join('');
    const bodies = ks.filter(x => /body/.test(x));
    let okAll = 0;
    const rows = bodies.map(b => { const c = cnt(P[b]); const ok = ['P', 'E', 'X', 'R'].filter(r => c[r] >= 2).length; okAll += ok; const d = $('#wd-' + b); if (d) d.innerHTML = dots(c); return `<div class="peer-row"><span>${Grader.PART_VI[b]}</span><div class="peer-dots">${dots(c)}</div></div>`; }).join('');
    if ($('#wPeer')) $('#wPeer').innerHTML = rows || '<p class="small muted">PEER áp dụng cho Body 1 và Body 2.</p>';
    // chỗ trống
    const ph = [...new Set(text.match(/\[[^\]]{2,}\]/g) || [])];
    $('#wLive').innerHTML = ph.length ? `<div class="card warn-card"><b>Còn ${ph.length} chỗ trống chưa thay</b><div class="small" style="margin-top:6px">${ph.slice(0, 6).map(x => `<span class="ph" data-ph="${esc(x.slice(1, -1))}">${esc(x)}</span>`).join(' ')}</div></div>` : '';
    const d = Store.state.drafts[k];
    $('#wSaved').textContent = d.updated ? 'Đã lưu ' + fmtDate(d.updated).slice(-5) : '';
    // thanh dưới
    $('#dWords').textContent = `${words} từ` + (ctx.mode === 'para' ? '' : ` / ${ctx.target.join('–')}`);
    $('#dPeer').textContent = bodies.length ? `PEER ${okAll}/${bodies.length * 4}` : '';
    if (!$('#wIssuesCard').hidden) Write.issues(false);
  },

  /* ---------- soát lỗi ---------- */
  issues(show) {
    const P = Write.partsOf(), ks = Write.ctx.mode === 'para' ? [Write.ctx.part] : Write.PARTS;
    const list = [];
    ks.forEach(k => { Grammar.scan(P[k] || '').forEach(e => list.push(Object.assign({ part: k }, e))); });
    const ph = (Write.cur.dr.text.match(/\[[^\]]{2,}\]/g) || []);
    const long = [];
    ks.forEach(k => Text.sentences(P[k] || '').forEach(s => { if (Text.count(s) > 40) long.push({ part: k, text: s.slice(0, 60) + '…', msg: `Câu dài ${Text.count(s)} từ – nên tách thành 2 câu.`, full: s }); }));
    const html = (list.length || ph.length || long.length) ? `<ul class="issues">${list.map(e => `<li><button type="button" class="link" data-issue="${esc(e.part + '|' + e.text)}"><b class="en">${esc(e.text)}</b></button> <span class="tag">${Grader.PART_VI[e.part]}</span><div class="small">${esc(e.msg)}</div></li>`).join('')}
      ${long.map(e => `<li><button type="button" class="link" data-issue="${esc(e.part + '|' + e.full)}"><b class="en">${esc(e.text)}</b></button> <span class="tag">${Grader.PART_VI[e.part]}</span><div class="small">${esc(e.msg)}</div></li>`).join('')}
      ${ph.length ? `<li><b>${ph.length} chỗ trống [ ] chưa thay.</b></li>` : ''}</ul>` : '<p class="small" style="color:var(--ok)">✓ Không thấy lỗi thường gặp ở Phần E. Kiểm tra thêm chính tả, thì và số từ.</p>';
    $('#wIssues').innerHTML = html + '<p class="small muted">Bấm vào lỗi để bôi đen chỗ đó trong bài. Bộ dò chạy trên máy, có thể sót hoặc báo nhầm.</p>';
    $('#wIssuesCard').hidden = false;
    if (show) $('#wIssuesCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },
  locate(key) {
    const [part, ...rest] = key.split('|'), t = rest.join('|');
    const ta = $('#wb-' + part) || $('#wIn'); if (!ta) return;
    const i = ta.value.indexOf(t); if (i < 0) return;
    ta.focus(); ta.setSelectionRange(i, i + t.length);
    const r = ta.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight) ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },

  /* ---------- chấm ---------- */
  grade() {
    const { p, dr, lay } = Write.cur, ctx = Write.ctx;
    if (lay === 'boxes' && ctx.mode === 'full') dr.text = Write.fromBoxes(dr.boxes);
    if (Text.count(dr.text) < 20) { UI.toast('Bài còn quá ngắn để chấm.'); return; }
    if (lay === 'boxes' && ctx.mode === 'full' && dr.boxes.some(x => !x.trim())) UI.toast('Có ô còn trống – checklist sẽ chấm theo các đoạn đã viết.', 3500);
    const r = Grader.rule(dr.text, ctx);
    dr.submitted = true;
    const rec = { id: uid(), qid: p.id, prompt: p.text, type: ctx.typeCode, mode: ctx.mode, part: ctx.part, target: ctx.target, text: dr.text, words: r.words, time: dr.elapsed, date: Date.now(),
      rule: { pct: r.pct, score: r.score, max: r.max, items: r.items.map(i => ({ id: i.id, pts: i.pts, max: i.max, status: i.status, code: i.code })) }, errors: r.errors.map(e => e.code) };
    Store.state.essays.push(rec);
    r.items.filter(i => i.status !== 'pass').forEach(i => { if (!['errors', 'bank', 'lengths'].includes(i.id)) Store.addMistake(i.code); });
    r.errors.forEach(e => Store.addMistake(e.code));
    Store.touch('write'); Store.save();
    Write.lastRec = rec;
    const prev = Write.attempts(p.id).filter(x => x !== rec).map(x => x.rule.pct);
    const delta = ctx.mode === 'full' && prev.length ? r.pct - prev[prev.length - 1] : null;
    const weak = r.items.filter(i => i.status !== 'pass').sort((a, b) => (b.max - b.pts) - (a.max - a.pts)).slice(0, 3);
    $('#wRes').innerHTML = `<section class="card result">
      <div class="res-top"><div class="ring" style="--p:${r.pct}"><b>${r.pct}%</b><span>checklist</span></div>
        <div><h2 style="margin:0">Kết quả bài nộp</h2><p class="muted small" style="margin:4px 0">${r.words} từ · ${dr.elapsed ? Math.round(dr.elapsed / 60) + ' phút' : 'không bấm giờ'}${delta !== null ? ` · ${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% so với lần trước` : ''}</p>
          ${weak.length ? `<div class="small"><b>Ưu tiên sửa:</b> ${weak.map(i => esc(i.label)).join(' · ')}</div>` : '<div class="small" style="color:var(--ok)">Đạt toàn bộ checklist. Thử chấm bằng Claude để xem tiêu chí ngôn ngữ.</div>'}</div></div>
      <div class="row" style="margin:12px 0">${AI.available() ? '<button class="btn pri" id="wAI2">✨ Chấm sâu bằng Claude (gửi bài)</button>' : '<span class="small muted">Muốn chấm theo 4 tiêu chí bằng AI? Bật AI trong <a href="#caidat">Cài đặt</a>.</span>'}
        ${p.q ? '<button class="btn" id="wCmp">So sánh với bài mẫu</button>' : ''}<button class="btn" id="wNew2">Viết lại bản mới</button><a class="btn ghost" href="#history">Lịch sử</a></div>
      <details class="mini" open><summary>Chi tiết checklist</summary>${Grader.ruleHTML(r)}</details></section>`;
    if ($('#wAI2')) $('#wAI2').onclick = () => Write.gradeAI();
    if ($('#wCmp')) $('#wCmp').onclick = () => Write.compare();
    $('#wNew2').onclick = () => Write.reset($('#main'));
    if (dr.help === 'd' || dr.help === 'a') Write.helpBox();
    $('#wRes').scrollIntoView({ behavior: 'smooth' });
  },
  /** Đặt bài của mình cạnh bài mẫu, theo từng đoạn. */
  compare() {
    const { p } = Write.cur, e = D.essays.find(x => x.qid === p.q.id); if (!e) return;
    const mine = Write.partsOf(), sample = Write.toBoxes(e.paras.join('\n\n'));
    UI.modal('So sánh với bài mẫu ' + p.q.id, `<p class="small muted">Từ nối PEER được in đậm trong bài mẫu. Đối chiếu từng đoạn: số từ, câu dẫn, 2 luận điểm, câu khóa.</p>
      ${Write.PARTS.map((k, i) => `<h4>${Grader.PART_VI[k]} <span class="tag">bạn ${Text.count(mine[k] || '')} từ · mẫu ${Text.count(sample[i])} từ</span></h4>
        <div class="cmp"><div><div class="small muted">Bài của bạn</div><p class="en">${esc(mine[k] || '—')}</p></div><div><div class="small muted">Bài mẫu</div><p class="en lk">${Essay.boldLinkers(esc(sample[i]))}</p></div></div>`).join('')}`, { wide: true });
  },
  async gradeAI() {
    const { dr } = Write.cur, ctx = Write.ctx;
    if (Text.count(dr.text) < 40) { UI.toast('Bài còn quá ngắn để chấm bằng AI.'); return; }
    if (!Write.lastRec || Write.lastRec.text !== dr.text) Write.grade();
    const rec = Write.lastRec;
    const box = document.createElement('section'); box.className = 'card'; box.style.marginTop = '16px';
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
