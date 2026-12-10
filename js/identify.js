/* =====================================================================
   identify.js – Luyện nhận diện đề (Phần A1–A2): chọn dạng bài, yêu cầu
   nêu ý kiến, gạch chân câu lệnh; chấm ngay và giải thích theo Phần A.
   ===================================================================== */
'use strict';
const Identify = {
  /** Các cụm câu lệnh cần gạch chân (theo bảng A1 và "Từ khóa câu lệnh"). */
  CMD: [
    /discuss (both )?(these |the two )?views?/i, /give (your )?(own )?opinion/i, /to what extent do you agree or disagree/i,
    /do you agree or disagree/i, /do the (advantages|benefits)( of [\w ]+?)? outweigh the (disadvantages|drawbacks)/i, /outweigh/i, /advantages and disadvantages/i, /what are the (main )?(causes|reasons|problems)/i,
    /\b(causes?|reasons? (behind|for))\b/i, /\b(solutions?|measures?)\b/i, /what can be done/i, /how can (this|these|they|it) be (solved|tackled|addressed|countered)/i,
    /\bproblems?\b/i, /\bimpacts?\b/i, /\bwhether\b/i, /discussing how/i, /explain(ing)? (how|why)/i, /\bwhy\b/i, /\bhow\b/i, /give reasons for your answer/i, /include (any )?relevant examples/i
  ],
  /** Khoảng ký tự của câu lệnh trong đề. */
  spans(text) {
    const out = [];
    Identify.CMD.forEach(re => {
      const g = new RegExp(re.source, 'gi'); let m;
      while ((m = g.exec(text))) { out.push([m.index, m.index + m[0].length]); if (!m[0]) g.lastIndex++; }
    });
    return out;
  },
  tokens(text) {
    const t = []; const re = /[A-Za-z0-9'’\-]+/g; let m;
    while ((m = re.exec(text))) t.push({ w: m[0], a: m.index, b: m.index + m[0].length });
    return t;
  },
  answerFor(p) {
    if (p.q) {
      const info = D.typeInfo[p.q.template];
      const det = Detect.type(p.text);
      return { code: p.q.template, alt: p.q.template === 'B1b' ? ['B1'] : p.q.template === 'B1' && /do you agree or disagree/i.test(p.text) && !/to what extent/i.test(p.text) ? ['B1b'] : [],
        opinion: info.opinion === 'depends' ? (det.opinion ? 'required' : 'optional') : (p.q.template === 'B5' && !/outweigh/i.test(p.text) ? 'optional' : info.opinion),
        why: det.why, source: 'Theo dàn bài trong file (' + p.q.typeText + ').' };
    }
    const d = p.det || Detect.type(p.text);
    return { code: d.code, alt: d.code === 'B1b' ? ['B1'] : [], opinion: d.opinion ? 'required' : (D.typeInfo[d.code].opinion === 'required' && d.code !== 'B5' ? 'required' : 'optional'), why: d.why, source: 'Đề tự dán: đáp án do app nhận diện theo bảng A1 – hãy tự kiểm tra lại.' };
  },
  cur: null,
  render(root, param) {
    const qs = D.questions;
    const id = param || Identify.last || qs[0].id;
    const p = getPrompt(id) || getPrompt(qs[0].id);
    Identify.last = p.id;
    const hist = Store.state.identify;
    const done = new Set(hist.filter(r => r.ok).map(r => r.qid));
    root.innerHTML = `<h1>Nhận diện đề</h1>
      <p class="lead">Đọc đề như hướng dẫn A2: tìm câu lệnh → khoanh chủ đề → đếm yêu cầu. Bấm vào các chữ của <b>câu lệnh</b> để gạch chân, chọn dạng bài và yêu cầu nêu ý kiến, rồi bấm “Chấm”.</p>
      <div class="row"><label class="f" style="flex:1;min-width:240px">Chọn đề<select id="idSel">${questionOptions(p.id)}</select></label>
        <button class="btn" id="idRand">Đề ngẫu nhiên</button><button class="btn" id="idPaste">+ Dán đề mới</button></div>
      <p class="small muted">Đã nhận diện đúng ${done.size}/${qs.length} đề cũ. ${qs.map(q => `<span class="tag ${done.has(q.id) ? 'ok' : ''}">${q.id}</span>`).join(' ')}</p>
      <section class="panel" style="margin-top:12px"><div class="small muted">Bấm vào chữ để gạch chân / bỏ gạch chân câu lệnh:</div>
        <div id="idText" class="en" style="font-size:18px;line-height:1.9;margin-top:8px"></div></section>
      <div class="grid2" style="margin-top:16px">
        <div><h3 style="margin-top:0">1. Đề này thuộc dạng nào?</h3><div class="q" style="border:0;padding:0;background:none"><div class="opts" id="idType">${D.templates.map(t => `<button type="button" class="opt" data-v="${t.code}" aria-pressed="false">${esc(typeName(t.code))}</button>`).join('')}</div></div></div>
        <div><h3 style="margin-top:0">2. Có bắt buộc nêu ý kiến không?</h3><div class="q" style="border:0;padding:0;background:none"><div class="opts" id="idOp">
          <button type="button" class="opt" data-v="required">Bắt buộc nêu ý kiến rõ ràng</button><button type="button" class="opt" data-v="optional">Không bắt buộc (chỉ phân tích / đề xuất)</button></div></div>
          <h3>3. Số từ yêu cầu</h3><div class="seg" id="idWords"><button type="button" data-v="350" aria-pressed="false">350–400</button><button type="button" data-v="450" aria-pressed="false">450–500</button></div>
          <div class="row" style="margin-top:16px"><button class="btn pri" id="idCheck">Chấm</button><button class="btn ghost" id="idReset">Làm lại</button></div></div>
      </div>
      <div id="idOut" style="margin-top:16px"></div>
      <details class="box" style="margin-top:18px"><summary>Bảng nhận diện A1 & cặp dạng dễ nhầm</summary>
        <div class="scroll"><table><thead><tr><th>Câu lệnh trong đề</th><th>Dạng bài</th><th>Body 1</th><th>Body 2</th><th>Ý kiến</th></tr></thead><tbody>
        ${D.partA.typeSigns.map(s => `<tr><td class="en lk" style="font-size:15px">${esc(s.sign)}</td><td>${esc(s.type)}</td><td>${esc(s.body1)}</td><td>${esc(s.body2)}</td><td>${esc(s.opinion)}</td></tr>`).join('')}</tbody></table></div>
        <p class="small">${esc(D.partA.typeSignsNote)}</p>
        <ul>${D.partA.confusions.map(c => `<li><b>${esc(c.pair)}:</b> ${esc(c.how)}</li>`).join('')}</ul></details>`;
    const toks = Identify.tokens(p.text);
    const st = Identify.cur = { p, toks, under: new Set(), type: null, op: null, words: null };
    const tx = $('#idText');
    tx.innerHTML = p.lines.map(line => {
      const off = p.text.indexOf(line);
      return '<p style="margin:0 0 6px">' + line.replace(/[A-Za-z0-9'’\-]+/g, (w, i) => { const k = toks.findIndex(t => t.a === off + i); return k < 0 ? esc(w) : `<span class="tok" data-k="${k}" role="button" tabindex="0">${esc(w)}</span>`; }) + '</p>';
    }).join('');
    const toggle = el => { const k = +el.dataset.k; if (st.under.has(k)) st.under.delete(k); else st.under.add(k); el.classList.toggle('under', st.under.has(k)); };
    tx.onclick = e => { const el = e.target.closest('.tok'); if (el) toggle(el); };
    tx.onkeydown = e => { const el = e.target.closest('.tok'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(el); } };
    const choose = (box, key) => box.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; st[key] = b.dataset.v; box.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    choose($('#idType'), 'type'); choose($('#idOp'), 'op'); choose($('#idWords'), 'words');
    $('#idSel').onchange = () => Router.go('identify', $('#idSel').value);
    $('#idRand').onclick = () => { const others = qs.filter(q => q.id !== p.id); Router.go('identify', pick(others, 1)[0].id); };
    $('#idPaste').onclick = () => Identify.paste();
    $('#idReset').onclick = () => Identify.render(root, p.id);
    $('#idCheck').onclick = () => Identify.check();
  },
  paste() {
    const b = UI.modal('Dán đề mới', `<p class="small muted">Dán toàn bộ đề (gồm cả câu lệnh và dòng số từ nếu có). Đề được lưu trong máy để dùng lại ở Tìm ý và Luyện viết.</p>
      <textarea id="pTxt" rows="7" placeholder="Some people think that… Discuss both these views and give your own opinion."></textarea><div class="row"><button class="btn pri" id="pGo">Thêm đề</button></div>`);
    $('#pGo', b).onclick = () => { const t = $('#pTxt', b).value.trim(); if (Text.count(t) < 8) { UI.toast('Đề quá ngắn.'); return; } UI.closeModal(); Router.go('identify', addCustomPrompt(t)); };
  },
  check() {
    const st = Identify.cur; if (!st) return;
    if (!st.type || !st.op) { UI.toast('Hãy chọn dạng bài và yêu cầu nêu ý kiến.'); return; }
    const ans = Identify.answerFor(st.p);
    const typeOk = st.type === ans.code || ans.alt.includes(st.type);
    const opOk = st.op === ans.opinion;
    const wantWords = st.p.wordRange ? st.p.wordRange[0] : 450;
    const wordsOk = !st.words || +st.words === wantWords;
    // Câu lệnh: token thuộc khoảng câu lệnh
    const spans = Identify.spans(st.p.text);
    const inSpan = k => spans.some(([a, b]) => st.toks[k].a >= a && st.toks[k].b <= b);
    const groups = spans.map(([a, b]) => st.toks.map((t, k) => k).filter(k => st.toks[k].a >= a && st.toks[k].b <= b));
    const hit = groups.filter(g => g.length && g.filter(k => st.under.has(k)).length / g.length >= 0.5).length;
    const extra = [...st.under].filter(k => !inSpan(k)).length;
    const cmdOk = groups.length ? hit / groups.length >= 0.6 && extra <= Math.max(4, st.under.size / 2) : true;
    // tô đáp án
    $$('#idText .tok').forEach(el => { const k = +el.dataset.k; if (inSpan(k)) el.classList.add('cmd'); });
    $$('#idType [data-v]').forEach(b => { b.classList.toggle('right', b.dataset.v === ans.code || ans.alt.includes(b.dataset.v)); b.classList.toggle('wrong', b.dataset.v === st.type && !typeOk); });
    $$('#idOp [data-v]').forEach(b => { b.classList.toggle('right', b.dataset.v === ans.opinion); b.classList.toggle('wrong', b.dataset.v === st.op && !opOk); });
    const info = D.typeInfo[ans.code];
    const sign = D.partA.typeSigns.find(s => s.type.includes('(' + ans.code + ')') || (ans.code === 'B1b' && s.type.includes('B1b')));
    const cw = D.partA.commandWords.filter(c => c.phrase.split(/\s*\/\s*/).some(ph => new RegExp(ph.replace(/[?.]/g, '').replace(/\s+/g, '\\s+').replace(/…/g, '.*'), 'i').test(st.p.text)));
    const n = [typeOk, opOk, cmdOk, wordsOk].filter(Boolean).length;
    $('#idOut').innerHTML = `<div class="notice ${n === 4 ? 'ok' : n >= 2 ? 'info' : 'bad'}"><b>Kết quả: ${n}/4</b></div>
      <div class="fb ${typeOk ? 'ok' : 'bad'}">${typeOk ? '✓' : '✗'} Dạng bài: <b>${esc(typeName(ans.code))}</b>${ans.alt.length ? ' (chấp nhận ' + ans.alt.map(typeName).join(', ') + ')' : ''}<span class="why">${esc(ans.why)} ${esc(ans.source)}${sign ? ` Theo A1: <i>${esc(sign.sign)}</i> → Body 1: ${esc(sign.body1)}; Body 2: ${esc(sign.body2)}.` : ''}</span></div>
      <div class="fb ${opOk ? 'ok' : 'bad'}">${opOk ? '✓' : '✗'} Ý kiến: <b>${ans.opinion === 'required' ? 'bắt buộc nêu' : 'không bắt buộc'}</b><span class="why">${ans.code === 'B5' && ans.opinion === 'optional' ? esc(D.partA.typeSignsNote) : info.opinion === 'required' ? 'Dạng này phải có opinion rõ ở mở bài/Body 2 và Conclusion.' : 'Dạng này tập trung phân tích / đưa giải pháp; chỉ nêu ý kiến nếu đề hỏi.'}</span></div>
      <div class="fb ${cmdOk ? 'ok' : 'bad'}">${cmdOk ? '✓' : '✗'} Câu lệnh: gạch đúng ${hit}/${groups.length} cụm${extra ? `, gạch thừa ${extra} chữ không phải câu lệnh` : ''}. Các chữ viền xanh là câu lệnh cần gạch chân.
        <span class="why">${cw.length ? cw.map(c => `<b>${esc(c.phrase)}</b> – ${esc(c.vi)}: ${esc(c.todo)}`).join('<br>') : 'Câu lệnh thường nằm ở câu cuối của đề (A2 bước 1).'}</span></div>
      ${st.words ? `<div class="fb ${wordsOk ? 'ok' : 'bad'}">${wordsOk ? '✓' : '✗'} Số từ: ${wantWords === 350 ? '350–400' : '450–500'} từ<span class="why">${st.p.det && st.p.det.wordsGuessed ? 'Đề không ghi số từ – app đoán theo dạng bài, hãy kiểm tra đề thật.' : 'Theo đề / file (A2 bước 3).'}</span></div>` : ''}
      <div class="row" style="margin-top:12px"><a class="btn" href="#templates-${ans.code}">Xem template ${ans.code}</a><a class="btn" href="#ideas-${st.p.id}">Tìm ý cho đề này →</a><a class="btn pri" href="#write-${st.p.id}">Viết bài đề này →</a></div>`;
    Store.state.identify.push({ qid: st.p.id, correct: ans.code, chosen: st.type, ok: typeOk, opOk, cmdOk, date: Date.now() });
    if (!typeOk) Store.addMistake('identify');
    Store.touch('identify');
  }
};
Views.identify = { render: Identify.render };
