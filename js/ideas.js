/* =====================================================================
   ideas.js – Tìm ý theo 12 khía cạnh (Phần C): app gợi ý khía cạnh hợp
   với đề; người học điền Main idea → Explanation → Example → Result cho
   2 luận điểm mỗi body; "Xem gợi ý" lấy từ dữ liệu của file; cảnh báo
   khi Result lặp lại Main idea hoặc hai luận điểm trùng khía cạnh.
   ===================================================================== */
'use strict';
const Ideas = {
  /** Từ khóa chủ đề của từng khía cạnh (dùng để gợi ý và để kiểm tra trùng khía cạnh khi chấm). */
  KW: {
    money: 'money cost costs pay paid expensive cheap afford financial finance salary salaries income price prices fee fees tuition budget economic spend spending save saving wealth',
    time: 'time hours commute commuting travel travelling busy schedule quickly faster minutes deadline',
    knowledge: 'knowledge learn learning education study studies university knowledge information understand understanding academic school lesson research',
    skills: 'skill skills ability abilities train training experience practice practical teamwork communication independent confidence',
    health: 'health healthy stress mental physical diet food obesity exercise sport disease sleep wellbeing well-being',
    relationships: 'family families friend friends relationship relationships social isolation together cooperate cooperation colleagues bond lonely',
    career: 'job jobs career careers work working employ employment employer employee employees office company companies profession professional promotion workplace graduate',
    productivity: 'productive productivity efficient efficiency performance success successful plan planning compete competition goal goals results achieve',
    technology: 'technology technologies internet online robot robots computer computers digital ai machine machines device devices app apps social media phone',
    environment: 'environment environmental pollution green climate waste nature natural protect protection plastic energy recycle',
    culture: 'culture cultures cultural tradition traditions traditional local foreign country countries abroad western custom customs language culinary heritage',
    society: 'society social community communities government governments public citizens people crime law policy policies equality'
  },
  _kw: null,
  kwSets() {
    if (Ideas._kw) return Ideas._kw;
    Ideas._kw = {};
    for (const k in Ideas.KW) Ideas._kw[k] = new Set(Ideas.KW[k].split(' '));
    return Ideas._kw;
  },
  /** Điểm phù hợp của 12 khía cạnh với một đoạn văn. */
  score(text) {
    const ws = Text.words(text), sets = Ideas.kwSets(), sc = {};
    for (const k in sets) sc[k] = ws.reduce((n, w) => n + (Text.lemmas(w).some(l => sets[k].has(l)) ? 1 : 0), 0);
    return sc;
  },
  /** Khía cạnh chính của một luận điểm (hoặc null nếu không rõ). */
  aspectOf(text) {
    // Chỉ kết luận khi khía cạnh trội rõ (≥ 2 từ khóa và hơn khía cạnh thứ hai)
    const sc = Ideas.score(text); const ks = Object.keys(sc).sort((a, b) => sc[b] - sc[a]);
    return sc[ks[0]] >= 2 && sc[ks[0]] > sc[ks[1]] ? ks[0] : null;
  },
  asp(id) { return D.aspects.aspects.find(a => a.id === id); },
  /** Result có lặp lại Main idea không? */
  repeats(main, result) {
    // Bỏ từ nối và từ quá chung trước khi so sánh
    const skip = new Set(['firstly', 'secondly', 'result', 'consequently', 'furthermore', 'moreover', 'people', 'helps', 'help', 'person', 'individuals', 'begin', 'addition']);
    const cw = s => [...new Set(Text.content(s).filter(w => !skip.has(w)))];
    const a = new Set(cw(main)), b = cw(result);
    if (!a.size || !b.length) return false;
    const shared = b.filter(w => a.has(w) || [...a].some(x => Text.lemmas(x).includes(w) || Text.lemmas(w).includes(x))).length;
    return shared / Math.min(a.size, b.length) >= 0.6 || Text.similar(main, result) >= 0.75;
  },
  blank() { return { aspect: '', pol: 'pos', main: '', explain: '', example: '', result: '' }; },
  data(pid) {
    const all = Store.state.ideas;
    if (!all[pid]) all[pid] = { points: [Ideas.blank(), Ideas.blank(), Ideas.blank(), Ideas.blank()], updated: 0 };
    return all[pid];
  },

  render(root, param) {
    const p = getPrompt(param || Ideas.last || D.questions[0].id) || getPrompt(D.questions[0].id);
    Ideas.last = p.id;
    const info = D.typeInfo[p.typeCode];
    const sc = Ideas.score(p.text);
    const ranked = Object.keys(sc).filter(k => sc[k] > 0).sort((a, b) => sc[b] - sc[a]);
    const sug = new Set(ranked.slice(0, 5));
    const fileAsp = p.q ? [...new Set(p.q.outline.flatMap(o => o.points.flatMap(pt => pt.aspect.split(/\s*,\s*/))))] : [];
    fileAsp.forEach(n => { const a = D.aspects.aspects.find(x => x.en.toLowerCase() === n.toLowerCase()); if (a) sug.add(a.id); });
    const st = Ideas.data(p.id);
    root.innerHTML = `<h1>Tìm ý theo 12 khía cạnh</h1>
      <p class="lead">${esc(D.aspects.intro)}</p>
      <div class="row"><label class="f" style="flex:1;min-width:240px">Chọn đề<select id="iSel">${questionOptions(p.id)}</select></label><button class="btn" id="iPaste">+ Dán đề mới</button></div>
      <section class="panel" style="margin-top:12px"><p class="en lk" style="font-size:17px;margin:0">${p.lines.map(esc).join('<br>')}</p>
        <div class="row small" style="margin-top:8px"><span class="tag navy">${esc(typeName(p.typeCode))}</span><span>Body 1: <b>${esc(info.body1)}</b></span><span>Body 2: <b>${esc(info.body2)}</b></span></div></section>
      <h2>Khía cạnh gợi ý cho đề này</h2>
      <p class="small muted">Viền xanh = app gợi ý (theo từ khóa trong đề${fileAsp.length ? ' và dàn ý trong file: ' + esc(fileAsp.join(', ')) : ''}). Bấm một khía cạnh để xem ý mẫu. Hai luận điểm trong bài không nên trùng khía cạnh.</p>
      <div class="asps" id="aspGrid">${D.aspects.aspects.map(a => `<button type="button" class="asp ${sug.has(a.id) ? 'sug' : ''}" data-a="${a.id}" aria-pressed="false"><b>${esc(a.no)} ${esc(a.en)}</b><br><span class="small">${esc(a.vi)}</span></button>`).join('')}</div>
      <div id="aspInfo"></div>
      <h2>Dàn ý của bạn</h2>
      <div class="grid2" id="pts">${[0, 1, 2, 3].map(i => Ideas.pointHTML(i, st.points[i], i < 2 ? 'Body 1 – ' + info.body1 : 'Body 2 – ' + info.body2)).join('')}</div>
      <div id="iWarn" style="margin-top:12px"></div>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="iCheck">Kiểm tra dàn ý</button>${p.q ? '<button class="btn" id="iFile">Xem dàn ý trong file</button>' : ''}<a class="btn" href="#write-${p.id}">Viết bài từ dàn ý này →</a><button class="btn ghost" id="iClear">Xóa dàn ý</button></div>
      <details class="box" style="margin-top:18px"><summary>Bảng Main idea ↔ Result (C) và cách viết Explanation</summary>
        <div class="scroll"><table><thead><tr><th>Main idea</th><th>Result nên viết</th></tr></thead><tbody>${D.aspects.resultMap.map(r => `<tr><td class="lk">${esc(r.main)}</td><td class="lk">${esc(r.result)}</td></tr>`).join('')}</tbody></table></div>
        <h4>Cấu trúc viết Explanation</h4><ul>${D.aspects.explainStructures.map(x => `<li><span class="lk">${esc(x.en)}</span> – ${esc(x.vi)}</li>`).join('')}</ul></details>`;
    $('#iSel').onchange = () => Router.go('ideas', $('#iSel').value);
    $('#iPaste').onclick = () => { Identify.paste(); };
    $('#aspGrid').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; $$('#aspGrid .asp').forEach(x => x.setAttribute('aria-pressed', String(x === b))); Ideas.showAspect(b.dataset.a); };
    const pts = $('#pts');
    pts.addEventListener('input', e => {
      const el = e.target.closest('[data-f]'); if (!el) return;
      const i = +el.closest('[data-i]').dataset.i; st.points[i][el.dataset.f] = el.value; st.updated = Date.now(); Store.save();
      if (el.dataset.f === 'result' || el.dataset.f === 'main') Ideas.liveWarn(i, st.points[i]);
    });
    pts.addEventListener('change', e => { const el = e.target.closest('select[data-f]'); if (el) { const i = +el.closest('[data-i]').dataset.i; st.points[i][el.dataset.f] = el.value; Store.save(); } });
    pts.addEventListener('click', e => { const b = e.target.closest('[data-hint]'); if (b) e.stopPropagation(); if (b) Ideas.hint(+b.closest('[data-i]').dataset.i, b.dataset.hint, st, b); });
    $('#iCheck').onclick = () => Ideas.check(p, st);
    if ($('#iFile')) $('#iFile').onclick = () => Essay.view(p.q.id);
    $('#iClear').onclick = async () => { if (await UI.confirm('Xóa dàn ý của đề này?', 'Xóa')) { delete Store.state.ideas[p.id]; Store.save(); Ideas.render(root, p.id); } };
    [0, 1, 2, 3].forEach(i => Ideas.liveWarn(i, st.points[i]));
    Store.touch('ideas', 0);
  },
  pointHTML(i, pt, label) {
    const opts = `<option value="">– chọn khía cạnh –</option>` + D.aspects.aspects.map(a => `<option value="${a.id}" ${pt.aspect === a.id ? 'selected' : ''}>${esc(a.no + ' ' + a.en + ' – ' + a.vi)}</option>`).join('');
    const f = (k, l, ph, hint) => `<label class="f"><span><span class="k">${l}</span> ${hint}</span><textarea rows="2" data-f="${k}" placeholder="${esc(ph)}">${esc(pt[k])}</textarea></label>
      <div class="row" style="margin-top:-4px"><button type="button" class="btn sm ghost" data-hint="${k}">Xem gợi ý</button></div>`;
    return `<section class="panel peer-in" data-i="${i}"><b style="color:var(--navy)">Luận điểm ${i % 2 + 1} · ${esc(label)}</b>
      <div class="row"><label class="f" style="flex:2;min-width:180px">Khía cạnh<select data-f="aspect">${opts}</select></label>
        <label class="f" style="flex:1;min-width:120px">Chiều<select data-f="pol"><option value="pos" ${pt.pol === 'pos' ? 'selected' : ''}>Tích cực</option><option value="neg" ${pt.pol === 'neg' ? 'selected' : ''}>Tiêu cực</option></select></label></div>
      ${f('main', 'P', 'Firstly, … helps people save money.', 'Main idea – luận điểm 1 câu')}
      ${f('explain', 'E', 'This is because …', 'Explanation – vì sao?')}
      ${f('example', 'Ex', 'For example, …', 'Example – ai làm gì?')}
      ${f('result', 'R', 'As a result, …', 'Result – hệ quả cuối cùng')}
      <div class="warn-slot"></div></section>`;
  },
  liveWarn(i, pt) {
    const slot = $(`[data-i="${i}"] .warn-slot`); if (!slot) return;
    slot.innerHTML = pt.main && pt.result && Ideas.repeats(pt.main, pt.result)
      ? `<div class="fb bad">⚠ Result đang lặp lại Main idea. Result phải là hệ quả <b>tiếp theo</b> (ví dụ Save money → Reduce financial pressure), không nhắc lại luận điểm.</div>` : '';
  },
  showAspect(id) {
    const a = Ideas.asp(id);
    const two = (arr, lab) => `<h4>${lab}</h4><div class="scroll"><table><thead><tr><th>Tích cực</th><th>Tiêu cực</th></tr></thead><tbody>${arr.map(r => `<tr><td class="lk">${esc(r.pos.en)}<div class="small muted">${esc(r.pos.vi)}</div></td><td class="lk">${esc(r.neg.en)}<div class="small muted">${esc(r.neg.vi)}</div></td></tr>`).join('')}</tbody></table></div>`;
    const one = (arr, lab) => `<h4>${lab}</h4><ul>${arr.map(r => `<li class="lk">${esc(r.en)} <span class="small muted">– ${esc(r.vi)}</span></li>`).join('')}</ul>`;
    $('#aspInfo').innerHTML = `<section class="panel" style="margin-top:12px"><h3 style="margin-top:0">${esc(a.title)}</h3>
      <div class="grid2"><div>${two(a.idea, 'Ý chính (Idea)')}${two(a.main, 'Main idea')}${two(a.result, 'Result')}</div>
      <div>${one(a.explain, 'Explanation')}${one(a.example, 'Example')}
      ${a.peer.map(pe => `<h4>${esc(pe.title)}</h4><ol>${Object.entries(pe.steps).map(([k, v]) => `<li><b>${esc(k)}:</b> <span class="lk">${esc(v)}</span></li>`).join('')}</ol>`).join('')}</div></div></section>`;
  },
  /** Gợi ý cho 1 ô, lấy từ dữ liệu khía cạnh đã chọn (hoặc dàn ý trong file nếu là đề cũ). */
  hint(i, field, st, btn) {
    const pt = st.points[i];
    const a = pt.aspect ? Ideas.asp(pt.aspect) : null;
    const pol = pt.pol || 'pos';
    let items = [];
    if (a) {
      if (field === 'main') items = a.main.map(r => r[pol]).concat(a.idea.map(r => r[pol]));
      if (field === 'result') items = a.result.map(r => r[pol]);
      if (field === 'explain') items = a.explain;
      if (field === 'example') items = a.example;
      const pe = a.peer.find(x => x.polarity === pol);
      if (pe) { const k = { main: 'Main Idea', explain: 'Explanation', example: 'Example', result: 'Result' }[field]; if (pe.steps[k]) items = [{ en: pe.steps[k], vi: 'Câu PEER mẫu trong file' }].concat(items); }
    }
    const p = getPrompt(Ideas.last);
    if (p && p.q) {
      const body = p.q.outline[i < 2 ? 0 : 1];
      const op = body && body.points[i % 2];
      const k = { main: 'main', explain: 'explain', example: 'example', result: 'result' }[field];
      if (op && op[k]) items = [{ en: op[k], vi: 'Dàn ý ' + p.q.id + ' trong file (' + op.aspect + ')' }].concat(items);
    }
    if (field === 'result' && pt.main) {
      const r = D.aspects.resultMap.find(r => Text.similar(r.main, pt.main) > 0.6 || Text.norm(pt.main).includes(Text.norm(r.main)));
      if (r) items.unshift({ en: r.result, vi: 'Theo bảng Main idea ↔ Result' });
    }
    const lead = { main: 'Firstly / Secondly', explain: 'This is because… / This means that…', example: 'For example, / For instance,', result: 'As a result, / Consequently,' }[field];
    const r = btn.getBoundingClientRect();
    const pop = UI.pop(r.left, r.bottom, `<h4>Gợi ý ${esc({ main: 'Main idea', explain: 'Explanation', example: 'Example', result: 'Result' }[field])}</h4>
      <div class="small muted">Từ nối: ${esc(lead)}</div>
      ${items.length ? items.slice(0, 8).map((x, k) => `<div class="def"><button type="button" class="btn sm ghost" data-use="${k}" aria-label="Dùng gợi ý này">＋</button> <span class="lk">${esc(x.en)}</span> <span class="small muted">${esc(x.vi || '')}</span></div>`).join('') : '<div class="def muted">Chọn khía cạnh cho luận điểm này trước để xem gợi ý.</div>'}`);
    pop.querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
      const ta = $(`[data-i="${i}"] [data-f="${field}"]`); const x = items[+b.dataset.use].en;
      ta.value = ta.value ? ta.value.trim() + ' ' + x : x; ta.dispatchEvent(new Event('input', { bubbles: true })); UI.closePop(); ta.focus();
    });
  },
  check(p, st) {
    const out = [];
    const pts = st.points;
    pts.forEach((pt, i) => {
      const name = `Body ${i < 2 ? 1 : 2} – luận điểm ${i % 2 + 1}`;
      const miss = ['main', 'explain', 'example', 'result'].filter(k => !pt[k].trim());
      if (miss.length) out.push(['bad', `${name}: còn thiếu ${miss.map(k => ({ main: 'Main idea', explain: 'Explanation', example: 'Example', result: 'Result' }[k])).join(', ')}.`]);
      if (pt.main && pt.result && Ideas.repeats(pt.main, pt.result)) out.push(['bad', `${name}: Result lặp lại Main idea – hãy viết hệ quả tiếp theo.`]);
      if (pt.example && !/\b(for example|for instance|a clear example|a good example|such as)\b/i.test(pt.example)) out.push(['info', `${name}: Example nên mở đầu bằng “For example,” / “For instance,”.`]);
      if (pt.explain && !/\b(this is because|this means|in other words|because|this can be explained)\b/i.test(pt.explain)) out.push(['info', `${name}: Explanation nên có “This is because…” / “This means that…”.`]);
      if (pt.result && !/\b(as a result|consequently|therefore|thus|this leads to)\b/i.test(pt.result)) out.push(['info', `${name}: Result nên mở đầu bằng “As a result,” / “Consequently,”.`]);
      const guess = pt.main ? Ideas.aspectOf(pt.main + ' ' + pt.result) : null;
      if (pt.aspect && guess && guess !== pt.aspect && Ideas.score(pt.main)[pt.aspect] === 0) out.push(['info', `${name}: bạn chọn khía cạnh ${Ideas.asp(pt.aspect).en} nhưng câu chữ nghiêng về ${Ideas.asp(guess).en}.`]);
    });
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const x = pts[a].aspect || Ideas.aspectOf(pts[a].main), y = pts[b].aspect || Ideas.aspectOf(pts[b].main);
      const sameBody = (a < 2) === (b < 2);
      if (x && x === y && (sameBody || p.typeCode !== 'B2')) out.push(['bad', `Luận điểm ${a + 1} và ${b + 1} cùng khía cạnh ${Ideas.asp(x).en} – hai ý không nên trùng bản chất (Phần A4).`]);
    }
    const ok = !out.some(o => o[0] === 'bad');
    $('#iWarn').innerHTML = `<div class="notice ${ok ? 'ok' : 'bad'}"><b>${ok ? 'Dàn ý ổn – có thể chuyển sang viết bài.' : 'Cần sửa trước khi viết:'}</b></div>` + out.map(([c, m]) => `<div class="fb ${c === 'bad' ? 'bad' : 'ok'}" style="${c === 'info' ? 'background:var(--sunk);color:var(--ink)' : ''}">${esc(m)}</div>`).join('');
    if (out.some(o => /Result lặp/.test(o[1]))) Store.addMistake('result');
    Store.touch('ideas');
  }
};
Views.ideas = { render: Ideas.render };
