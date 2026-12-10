/* =====================================================================
   vocab.js – Từ vựng: thẻ ghi nhớ 2 mặt, lặp lại ngắt quãng Leitner
   5 hộp, 4 chế độ ôn, danh sách theo bộ, "Từ của tôi" (thêm tay, dán
   hàng loạt, AI gợi ý nghĩa – người dùng sửa trước khi lưu).
   ===================================================================== */
'use strict';
const Vocab = {
  /** Số ngày chờ trước lần ôn tiếp theo, theo hộp 1..5. */
  INTERVALS: [1, 2, 4, 7, 14],
  MODES: [['flash', 'Thẻ EN → VI'], ['type', 'VI → gõ EN'], ['cloze', 'Điền vào câu ví dụ'], ['mcq', 'Trắc nghiệm']],
  tab: 'review',
  session: null,

  /* ---------------- dữ liệu thẻ ---------------- */
  mineCards() {
    return (Store.state.myWords || []).map(w => ({ id: w.id, deck: 'mine', en: w.en, vi: w.vi, ex: w.ex || '', pos: w.pos, ipa: w.ipa, src: 'Từ của tôi' + (w.group ? ' · ' + w.group : ''), status: w.status, group: w.group }));
  },
  allCards() { return D.vocab.concat(Vocab.mineCards()); },
  cardsOf(deck) {
    if (deck === 'mine') return Vocab.mineCards().filter(c => c.status !== 'sẽ học');
    return D.vocab.filter(c => c.deck === deck);
  },
  decks() { return D.decks.concat([{ id: 'mine', name: 'Từ của tôi', desc: 'Chỉ các từ “đang học”' }]); },
  srs(id) { return Store.state.srs[id]; },
  learnedCount() { return Object.values(Store.state.srs).filter(s => s.box >= 2).length; },
  dueCount(decks) {
    const t = todayStr(); let n = 0;
    (decks || Vocab.decks().map(d => d.id)).forEach(d => Vocab.cardsOf(d).forEach(c => { const s = Vocab.srs(c.id); if (s && s.due <= t) n++; }));
    return n;
  },
  grade(card, ok) {
    const st = Store.state.srs[card.id] || (Store.state.srs[card.id] = { box: 0, seen: 0, right: 0, wrong: 0 });
    st.seen++; st.last = Date.now();
    if (ok) { st.right++; st.box = Math.min(5, (st.box || 0) + 1); }
    else { st.wrong++; st.box = 1; }
    const d = new Date(); d.setDate(d.getDate() + (ok ? Vocab.INTERVALS[st.box - 1] : 1)); st.due = todayStr(d);
    Store.touch('srs');
  },

  /* ---------------- câu ví dụ cho chế độ điền chỗ trống ---------------- */
  _corpus: null,
  corpus() {
    if (Vocab._corpus) return Vocab._corpus;
    const out = new Set();
    D.essays.forEach(e => e.paras.forEach(p => Text.sentences(p).forEach(s => out.add(s))));
    const walk = o => {
      if (!o) return;
      if (Array.isArray(o)) return o.forEach(walk);
      if (typeof o === 'object') for (const k in o) {
        const v = o[k];
        if (typeof v === 'string' && /^(en|ex|para)$/.test(k) && v.split(' ').length >= 7 && !/\[/.test(v)) out.add(v);
        else if (typeof v === 'object') walk(v);
      }
    };
    walk([D.vocabGroups, D.banks, D.aspects.aspects, D.vocab.map(c => c.groupEx)]);
    Vocab._corpus = [...out];
    return Vocab._corpus;
  },
  /** Cụm từ gọn để tìm trong câu: bỏ ngoặc, lấy phương án đầu trước dấu “/”. */
  core(en) { return String(en).replace(/\(.*?\)/g, ' ').split(/\s\/\s|\/(?=\s?[A-Za-z])/)[0].replace(/[“”"…:]/g, ' ').replace(/\s+/g, ' ').trim(); },
  clozeRe(phrase) {
    const ws = Vocab.core(phrase).toLowerCase().split(' ').filter(Boolean);
    if (!ws.length || ws.length > 8) return null;
    const escR = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = ws.map((w, i) => {
      if (i === 0 && /^[a-z]{3,}$/.test(w)) { const stem = w.replace(/e$/, '').replace(/y$/, ''); return escR(stem) + '(?:e|es|ed|ing|s|d|y|ies|ied)?'; }
      if (i === ws.length - 1 && /^[a-z]{3,}$/.test(w)) return escR(w) + '(?:s|es)?';
      return escR(w);
    });
    return new RegExp('\\b' + parts.join('\\s+') + '\\b', 'i');
  },
  _clozeCache: {},
  clozeFor(card) {
    if (card.id in Vocab._clozeCache) return Vocab._clozeCache[card.id];
    let res = null;
    const re = Vocab.clozeRe(card.en);
    if (re) {
      const own = [card.ex, card.groupEx && card.groupEx.en].filter(Boolean);
      const pool = own.concat(shuffle(Vocab.corpus()));
      for (const s of pool) { const m = s.match(re); if (m) { res = { sentence: s, answer: m[0], before: s.slice(0, m.index), after: s.slice(m.index + m[0].length) }; break; } }
    }
    Vocab._clozeCache[card.id] = res;
    return res;
  },
  exampleFor(card) {
    if (card.ex) return card.ex;
    if (card.groupEx && Vocab.clozeRe(card.en) && Vocab.clozeRe(card.en).test(card.groupEx.en)) return card.groupEx.en;
    const c = Vocab.clozeFor(card); return c ? c.sentence : '';
  },
  /** So khớp câu trả lời gõ tay với mọi phương án (tách “/”, bỏ ngoặc). */
  check(input, card, extra) {
    const alts = String(card.en).split(/\s\/\s|\//).map(s => s.replace(/\(.*?\)/g, ' ').trim()).filter(Boolean).concat([Vocab.core(card.en)], extra ? [extra] : []);
    const best = Math.max(...alts.map(a => Text.similar(input, a)));
    return { ok: best >= 0.85, exact: best === 1, best };
  },

  /* ---------------- thêm "Từ của tôi" ---------------- */
  addMine(w) {
    const list = Store.state.myWords;
    const en = String(w.en || '').trim(); if (!en) return null;
    const ex = list.find(x => x.en.toLowerCase() === en.toLowerCase());
    if (ex) { if (!ex.vi && w.vi) ex.vi = w.vi; Store.save(); return ex; }
    const item = { id: 'mine:' + uid(), en, vi: (w.vi || '').trim(), pos: w.pos || '', ipa: w.ipa || '', ex: (w.ex || '').trim(), group: (w.group || 'Chung').trim(), status: w.status || 'đang học', created: Date.now() };
    list.push(item); Store.save(); Lookup.build();
    return item;
  },

  /* ---------------- giao diện ---------------- */
  render(root, param) {
    if (['review', 'list', 'mine'].includes(param)) Vocab.tab = param;
    root.innerHTML = `<h1>Từ vựng</h1>
      <p class="lead">${D.vocab.length} thẻ từ file (100 cụm Phần F, từ nối, 50 từ đồng nghĩa, 30 cụm thay thế, kho nguyên nhân / lợi ích / bất lợi / giải pháp, từ học thuật, trang trọng ↔ thân mật, từ vựng 12 khía cạnh và 10 đề) + từ của bạn. Ôn theo hộp Leitner: nhớ → lên hộp, quên → về hộp 1.</p>
      <div class="seg" role="tablist" aria-label="Mục từ vựng">
        <button type="button" data-tab="review" aria-pressed="${Vocab.tab === 'review'}">Ôn tập</button>
        <button type="button" data-tab="list" aria-pressed="${Vocab.tab === 'list'}">Danh sách</button>
        <button type="button" data-tab="mine" aria-pressed="${Vocab.tab === 'mine'}">Từ của tôi (${Store.state.myWords.length})</button></div>
      <div id="vBody" style="margin-top:18px"></div>`;
    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('vocab', b.dataset.tab));
    const body = $('#vBody');
    ({ review: Vocab.renderReview, list: Vocab.renderList, mine: Vocab.renderMine })[Vocab.tab](body);
  },

  /* ----- Ôn tập ----- */
  prefs() {
    const s = Store.state.settings;
    if (!s.vocabDecks) s.vocabDecks = ['f100'];
    if (!s.vocabMode) s.vocabMode = 'flash';
    return s;
  },
  boxesHTML(decks) {
    const counts = [0, 0, 0, 0, 0, 0]; let total = 0;
    decks.forEach(d => Vocab.cardsOf(d).forEach(c => { total++; const s = Vocab.srs(c.id); counts[s ? s.box : 0]++; }));
    const max = Math.max(1, ...counts.slice(1));
    return `<div class="boxes" aria-label="Số thẻ trong từng hộp Leitner">${[1, 2, 3, 4, 5].map(b => `<div><b>${counts[b]}</b><i style="height:${Math.round(counts[b] / max * 100)}%"></i>Hộp ${b}</div>`).join('')}</div>
      <p class="small muted">Chưa học: ${counts[0]} / ${total} thẻ. Hộp 1 ôn lại sau 1 ngày, hộp 2: 2 ngày, hộp 3: 4 ngày, hộp 4: 7 ngày, hộp 5: 14 ngày.</p>`;
  },
  renderReview(body) {
    const s = Vocab.prefs();
    const decks = s.vocabDecks.filter(d => Vocab.decks().some(x => x.id === d));
    body.innerHTML = `
      <h3 style="margin-top:0">1. Chọn bộ thẻ</h3>
      <div class="chips" id="deckChips">${Vocab.decks().map(d => `<button type="button" class="chip" data-d="${d.id}" aria-pressed="${decks.includes(d.id)}" title="${esc(d.desc)}">${esc(d.name)} <span class="muted">· ${Vocab.cardsOf(d.id).length}</span></button>`).join('')}</div>
      <h3>2. Chọn cách ôn</h3>
      <div class="seg" role="group" aria-label="Chế độ ôn" id="modeSeg">${Vocab.MODES.map(([k, l]) => `<button type="button" data-m="${k}" aria-pressed="${s.vocabMode === k}">${l}</button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button type="button" class="btn pri" id="startBtn">Bắt đầu ôn (${Vocab.dueCount(decks)} thẻ đến hạn + tối đa ${s.newPerSession} thẻ mới)</button>
        <span class="small muted">Mỗi lượt tối đa ${s.sessionSize} thẻ · đổi trong Cài đặt</span></div>
      <div class="card-stage" style="margin-top:20px"><div id="stage"><div class="empty">Chọn bộ thẻ và bấm “Bắt đầu ôn”. Phím tắt: <kbd>Space</kbd> lật thẻ, <kbd>1</kbd> chưa nhớ, <kbd>2</kbd> nhớ rồi, <kbd>Enter</kbd> kiểm tra.</div></div>
        <aside class="panel"><b>Hộp Leitner (bộ đang chọn)</b>${Vocab.boxesHTML(decks)}</aside></div>`;
    $('#deckChips').onclick = e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const i = s.vocabDecks.indexOf(b.dataset.d);
      if (i >= 0) s.vocabDecks.splice(i, 1); else s.vocabDecks.push(b.dataset.d);
      Store.save(); Vocab.renderReview(body);
    };
    $('#modeSeg').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { s.vocabMode = b.dataset.m; Store.save(); Vocab.renderReview(body); } };
    $('#startBtn').onclick = () => Vocab.start(decks, s.vocabMode);
    if (Vocab.session && Vocab.session.i < Vocab.session.cards.length) Vocab.show();
  },
  start(decks, mode) {
    if (!decks.length) { UI.toast('Hãy chọn ít nhất một bộ thẻ.'); return; }
    const s = Store.state.settings, t = todayStr();
    let pool = []; decks.forEach(d => pool = pool.concat(Vocab.cardsOf(d)));
    if (mode === 'cloze') pool = pool.filter(c => Vocab.clozeFor(c));
    const due = shuffle(pool.filter(c => { const x = Vocab.srs(c.id); return x && x.due <= t; })).sort((a, b) => Vocab.srs(a.id).box - Vocab.srs(b.id).box);
    const fresh = pool.filter(c => !Vocab.srs(c.id)).slice(0, s.newPerSession);
    let cards = due.concat(fresh).slice(0, s.sessionSize);
    if (!cards.length) {
      // Không còn thẻ đến hạn: ôn thêm các thẻ sắp đến hạn nhất
      cards = pool.slice().sort((a, b) => (Vocab.srs(a.id) || {}).due > (Vocab.srs(b.id) || {}).due ? 1 : -1).slice(0, Math.min(10, s.sessionSize));
      if (!cards.length) { UI.toast(mode === 'cloze' ? 'Bộ này chưa có câu ví dụ để điền chỗ trống.' : 'Bộ thẻ trống.'); return; }
      UI.toast('Hôm nay đã ôn hết thẻ đến hạn – ôn thêm vài thẻ sắp đến hạn.');
    }
    Vocab.session = { cards, mode, i: 0, ok: 0, bad: 0, flipped: false, answered: false, wrong: [] };
    Vocab.show();
  },
  show() {
    const S = Vocab.session, stage = $('#stage'); if (!stage) return;
    if (S.i >= S.cards.length) return Vocab.finish();
    const c = S.cards[S.i]; S.flipped = false; S.answered = false;
    const st = Vocab.srs(c.id);
    const meta = `<div class="meta"><span>${S.i + 1}/${S.cards.length} · ${esc(c.src)}</span><span>${st ? 'Hộp ' + st.box : 'Thẻ mới'}</span></div>`;
    const back = () => {
      const ex = Vocab.exampleFor(c);
      return `<div class="back">${esc(c.vi)} ${c.sup ? '<span class="tag sup">bản dịch bổ sung</span>' : ''}</div>
        ${c.pos || c.ipa ? `<div class="small muted">${esc(c.pos || '')} ${esc(c.ipa || '')}</div>` : ''}
        ${ex ? `<div class="ex lk">${esc(ex)}</div>` : ''}`;
    };
    let html = '';
    if (S.mode === 'flash') {
      html = `<div class="fcard" id="fc" tabindex="0" role="button" aria-label="Thẻ: bấm để lật">${meta}<div class="front lk">${esc(c.en)}</div><div id="fcBack" hidden>${back()}</div><div class="small muted" id="fcHint">Bấm thẻ hoặc phím Space để lật</div></div>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="spk" aria-label="Nghe phát âm">🔊 Nghe</button><button class="btn bad" id="no" disabled>1 · Chưa nhớ</button><button class="btn ok" id="yes" disabled>2 · Nhớ rồi</button></div>`;
    } else if (S.mode === 'type') {
      html = `<div class="fcard">${meta}<div class="front" style="font-family:var(--sans);font-size:24px">${esc(c.vi)}</div><div class="small muted">Gõ cụm tiếng Anh tương ứng${c.deck === 'synonyms' ? ' (từ thay thế)' : ''} · gợi ý: bắt đầu bằng “${esc(Vocab.core(c.en).slice(0, 1))}”, ${Text.count(Vocab.core(c.en))} từ</div>
        <div class="answer-in"><input id="ans" autocomplete="off" spellcheck="false" aria-label="Câu trả lời tiếng Anh"><button class="btn pri" id="chk">Kiểm tra</button></div><div id="res" style="width:100%"></div></div>`;
    } else if (S.mode === 'cloze') {
      const z = Vocab.clozeFor(c);
      html = `<div class="fcard">${meta}<div class="ex" style="font-size:20px;color:var(--ink)">${esc(z.before)}<span class="ph">_____</span>${esc(z.after)}</div>
        <div class="small muted">Nghĩa: ${esc(c.vi)} · bắt đầu bằng “${esc(z.answer.slice(0, 1))}”, ${Text.count(z.answer)} từ</div>
        <div class="answer-in"><input id="ans" autocomplete="off" spellcheck="false" aria-label="Từ cần điền"><button class="btn pri" id="chk">Kiểm tra</button></div><div id="res" style="width:100%"></div></div>`;
    } else {
      const same = Vocab.cardsOf(c.deck).filter(x => x.vi !== c.vi);
      const others = (same.length >= 3 ? same : D.vocab.filter(x => x.vi !== c.vi));
      const opts = shuffle([c.vi, ...pick([...new Set(others.map(x => x.vi))], 3)]);
      html = `<div class="fcard" style="cursor:default">${meta}<div class="front lk">${esc(c.en)}</div><div class="q" style="width:100%;border:0;padding:0;background:none"><div class="opts">${opts.map((o, i) => `<button type="button" class="opt" data-v="${esc(o)}">${i + 1}. ${esc(o)}</button>`).join('')}</div><div id="res"></div></div></div>`;
    }
    stage.innerHTML = html + `<p class="small muted" style="text-align:center">Đúng ${S.ok} · Sai ${S.bad} · <button class="btn sm ghost" id="stopS">Dừng lượt ôn</button></p>`;
    $('#stopS').onclick = () => { Vocab.finish(); };
    if (S.mode === 'flash') {
      const flip = () => { if (S.flipped) return; S.flipped = true; $('#fcBack').hidden = false; $('#fcHint').remove(); $('#no').disabled = $('#yes').disabled = false; $('#yes').focus(); };
      $('#fc').onclick = e => { if (!e.target.closest('.lk') || !S.flipped) flip(); };
      $('#fc').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); flip(); } };
      $('#spk').onclick = () => UI.speak(c.en);
      $('#no').onclick = () => Vocab.answer(false);
      $('#yes').onclick = () => Vocab.answer(true);
      S.flip = flip;
      $('#fc').focus({ preventScroll: true });
    } else if (S.mode === 'mcq') {
      stage.querySelectorAll('.opt').forEach(o => o.onclick = () => {
        if (S.answered) return;
        const ok = o.dataset.v === c.vi;
        stage.querySelectorAll('.opt').forEach(x => { if (x.dataset.v === c.vi) x.classList.add('right'); });
        if (!ok) o.classList.add('wrong');
        Vocab.answerShow(ok, c);
      });
    } else {
      const inp = $('#ans'); inp.focus({ preventScroll: true });
      const go = () => {
        if (S.answered) { Vocab.next(); return; }
        const v = inp.value.trim(); if (!v) return;
        const z = S.mode === 'cloze' ? Vocab.clozeFor(c) : null;
        const r = Vocab.check(v, c, z && z.answer);
        inp.setAttribute('aria-invalid', String(!r.ok));
        Vocab.answerShow(r.ok, c, r.ok && !r.exact ? 'Gần đúng – lưu ý chính tả: ' : '', z ? z.answer : c.en);
      };
      $('#chk').onclick = go;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    }
  },
  /** Hiện đáp án + nút "Tiếp" (chế độ gõ / trắc nghiệm). */
  answerShow(ok, c, note = '', answer) {
    const S = Vocab.session; S.answered = true; S.lastOk = ok;
    Vocab.grade(c, ok); ok ? S.ok++ : (S.bad++, S.wrong.push(c));
    const ex = Vocab.exampleFor(c);
    $('#res').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✓ Đúng' : '✗ Chưa đúng'} – ${note}<b>${esc(answer || c.en)}</b>: ${esc(c.vi)}
      ${ex ? `<span class="why en lk" style="font-size:15px">${esc(ex)}</span>` : ''}</div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm" id="spk2">🔊</button><button class="btn pri" id="nxt">Tiếp (Enter)</button></div>`;
    $('#spk2').onclick = () => UI.speak(answer || c.en);
    $('#nxt').onclick = () => Vocab.next(); $('#nxt').focus({ preventScroll: true });
  },
  answer(ok) { const S = Vocab.session; const c = S.cards[S.i]; Vocab.grade(c, ok); ok ? S.ok++ : (S.bad++, S.wrong.push(c)); Vocab.next(); },
  next() { Vocab.session.i++; Vocab.show(); },
  finish() {
    const S = Vocab.session; if (!S) return; Vocab.session = null;
    const stage = $('#stage'); if (!stage) return;
    stage.innerHTML = `<div class="panel"><h3 style="margin-top:0">Xong lượt ôn</h3><p>Đúng <b>${S.ok}</b> · Sai <b>${S.bad}</b> · Đã xem ${S.ok + S.bad}/${S.cards.length} thẻ.</p>
      ${S.wrong.length ? `<p>Các thẻ cần ôn lại (đã về hộp 1):</p><ul>${S.wrong.map(c => `<li><b class="lk">${esc(c.en)}</b>: ${esc(c.vi)}</li>`).join('')}</ul>` : '<p class="muted">Không có thẻ sai. Tốt lắm!</p>'}
      <div class="row"><button class="btn pri" id="again">Ôn tiếp</button><a class="btn" href="#home">Về trang chủ</a></div></div>`;
    $('#again').onclick = () => Vocab.renderReview($('#vBody'));
    Store.save();
  },
  keys(e) {
    const S = Vocab.session;
    if (!S || Router.current !== 'vocab' || $('#modalBg')) return;
    const typing = e.target.closest && e.target.closest('input, textarea, select');
    if (S.mode === 'flash' && !typing) {
      if (e.key === ' ' && !S.flipped) { e.preventDefault(); S.flip && S.flip(); }
      else if (S.flipped && (e.key === '1' || e.key === '2')) Vocab.answer(e.key === '2');
    } else if (S.mode === 'mcq' && !typing && !S.answered && /^[1-4]$/.test(e.key)) {
      const o = $$('#stage .opt')[+e.key - 1]; o && o.click();
    } else if (S.answered && e.key === 'Enter' && !typing && e.target.id !== 'nxt') { e.preventDefault(); Vocab.next(); }
  },

  /* ----- Danh sách ----- */
  renderList(body) {
    const s = Vocab.prefs();
    const deck = s.listDeck || 'f100';
    body.innerHTML = `<div class="row"><label class="f" style="flex:1;min-width:220px">Bộ thẻ<select id="lDeck">${Vocab.decks().map(d => `<option value="${d.id}" ${d.id === deck ? 'selected' : ''}>${esc(d.name)} (${Vocab.cardsOf(d.id).length})</option>`).join('')}<option value="*" ${deck === '*' ? 'selected' : ''}>Tất cả</option></select></label>
      <label class="f" style="flex:2;min-width:220px">Tìm (Anh hoặc Việt)<input id="lQ" type="search" placeholder="vd: pressure, tiết kiệm…"></label></div>
      <p class="small muted">Bấm vào cụm tiếng Anh để tra/nghe. <span class="tag sup">bổ sung</span> = nghĩa tiếng Việt do app bổ sung (file gốc chưa có).</p>
      <div class="scroll"><table><thead><tr><th>Tiếng Anh</th><th>Nghĩa</th><th>Nguồn</th><th>Hộp</th><th></th></tr></thead><tbody id="lRows"></tbody></table></div>`;
    const draw = () => {
      const q = Text.norm($('#lQ').value), d = $('#lDeck').value;
      let cards = d === '*' ? Vocab.allCards() : Vocab.cardsOf(d === 'mine' ? 'mine' : d);
      if (d === 'mine') cards = Vocab.mineCards();
      if (q) cards = cards.filter(c => Text.norm(c.en + ' ' + c.vi + ' ' + (c.orig || '') + ' ' + (c.informal || '')).includes(q));
      const shown = cards.slice(0, 300);
      $('#lRows').innerHTML = shown.map(c => { const st = Vocab.srs(c.id); return `<tr><td class="lk"><b>${esc(c.en)}</b></td><td>${esc(c.vi)} ${c.sup ? '<span class="tag sup">bổ sung</span>' : ''}</td><td class="small muted">${esc(c.src)}</td><td>${st ? st.box : '–'}</td>
        <td><button class="btn sm ghost" data-say="${esc(c.en)}" aria-label="Nghe ${esc(c.en)}">🔊</button>${c.deck !== 'mine' ? `<button class="btn sm ghost" data-add="${esc(c.id)}" aria-label="Thêm vào Từ của tôi">＋</button>` : ''}</td></tr>`; }).join('') +
        (cards.length > shown.length ? `<tr><td colspan="5" class="muted">… còn ${cards.length - shown.length} thẻ, hãy gõ để lọc.</td></tr>` : '') +
        (!cards.length ? '<tr><td colspan="5" class="muted">Không có kết quả.</td></tr>' : '');
    };
    $('#lDeck').onchange = () => { s.listDeck = $('#lDeck').value; Store.save(); draw(); };
    $('#lQ').oninput = draw;
    $('#lRows').onclick = e => {
      const a = e.target.closest('[data-say]'); if (a) UI.speak(a.dataset.say);
      const b = e.target.closest('[data-add]');
      if (b) { const c = D.vocab.find(x => x.id === b.dataset.add); Vocab.addMine({ en: c.en, vi: c.vi, ex: Vocab.exampleFor(c), group: (D.decks.find(d => d.id === c.deck) || {}).name }); UI.toast('Đã thêm vào Từ của tôi.'); }
    };
    draw();
  },

  /* ----- Từ của tôi ----- */
  renderMine(body) {
    const list = Store.state.myWords;
    const groups = [...new Set(list.map(w => w.group).filter(Boolean))];
    const ai = AI.available();
    body.innerHTML = `
      <div class="grid2">
        <section class="panel"><h3 style="margin-top:0">Thêm từ</h3>
          <form id="mForm" class="stack-form">
            <label class="f">Từ / cụm tiếng Anh<input id="mEn" required autocomplete="off"></label>
            <label class="f">Nghĩa tiếng Việt<input id="mVi"></label>
            <div class="row"><label class="f" style="flex:1">Loại từ<input id="mPos" placeholder="n / v / adj / phrase"></label><label class="f" style="flex:1">Phiên âm<input id="mIpa" placeholder="/…/"></label></div>
            <label class="f">Câu ví dụ<textarea id="mEx" rows="2"></textarea></label>
            <div class="row"><label class="f" style="flex:1">Nhóm chủ đề<input id="mGroup" list="mGroups" placeholder="vd: Education, Environment"><datalist id="mGroups">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
              <label class="f" style="flex:1">Trạng thái<select id="mStatus"><option>đang học</option><option>sẽ học</option></select></label></div>
            <div class="row"><button class="btn pri" type="submit">Lưu từ</button>${ai ? '<button class="btn" type="button" id="mAI">✨ AI gợi ý nghĩa, loại từ, phiên âm, ví dụ</button>' : ''}</div>
            ${ai ? '<p class="small muted">AI chỉ điền vào ô để bạn sửa – chưa lưu cho đến khi bấm “Lưu từ”. Chỉ từ bạn nhập được gửi đi.</p>' : '<p class="small muted">Bật AI trong Cài đặt để được gợi ý nghĩa tự động.</p>'}
          </form></section>
        <section class="panel"><h3 style="margin-top:0">Dán hàng loạt</h3>
          <p class="small muted">Mỗi dòng một từ: <code>từ | nghĩa</code> (có thể thêm <code>| ví dụ</code>). Dòng chỉ có từ, chưa có nghĩa vẫn thêm được${ai ? ', hoặc nhờ AI gợi ý' : ''}.</p>
          <textarea id="mBulk" rows="7" placeholder="mitigate | giảm nhẹ\nsedentary lifestyle | lối sống ít vận động\nexacerbate"></textarea>
          <div class="row" style="margin-top:8px"><label class="f" style="flex:1">Nhóm<input id="mBulkGroup" list="mGroups" placeholder="Chung"></label>
            <button class="btn" type="button" id="mBulkAdd">Xem trước & thêm</button></div></section>
      </div>
      <h3>Danh sách (${list.length})</h3>
      <div class="row"><label class="f" style="min-width:180px">Lọc nhóm<select id="mFG"><option value="">Tất cả</option>${groups.map(g => `<option>${esc(g)}</option>`).join('')}</select></label>
        <label class="f" style="min-width:160px">Trạng thái<select id="mFS"><option value="">Tất cả</option><option>đang học</option><option>sẽ học</option></select></label>
        <button class="btn sm" id="mStudy">Ôn các từ “đang học”</button></div>
      <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Từ</th><th>Nghĩa</th><th>Nhóm</th><th>Trạng thái</th><th>Hộp</th><th></th></tr></thead><tbody id="mRows"></tbody></table></div>`;
    const draw = () => {
      const g = $('#mFG').value, s = $('#mFS').value;
      const rows = list.filter(w => (!g || w.group === g) && (!s || w.status === s)).slice().reverse();
      $('#mRows').innerHTML = rows.map(w => { const st = Vocab.srs(w.id); return `<tr><td><b class="lk">${esc(w.en)}</b> <span class="small muted">${esc(w.pos || '')} ${esc(w.ipa || '')}</span>${w.ex ? `<div class="small muted lk">${esc(w.ex)}</div>` : ''}</td>
        <td>${esc(w.vi) || '<span class="muted">(chưa có)</span>'}</td><td>${esc(w.group || '')}</td>
        <td><button class="btn sm ghost" data-st="${w.id}" aria-label="Đổi trạng thái">${esc(w.status)}</button></td><td>${st ? st.box : '–'}</td>
        <td class="row" style="gap:4px"><button class="btn sm ghost" data-say="${esc(w.en)}" aria-label="Nghe">🔊</button><button class="btn sm ghost" data-ed="${w.id}" aria-label="Sửa">Sửa</button><button class="btn sm ghost" data-del="${w.id}" aria-label="Xóa">Xóa</button></td></tr>`; }).join('') ||
        '<tr><td colspan="6" class="muted">Chưa có từ nào. Thêm ở trên, hoặc bấm vào bất kỳ chữ tiếng Anh nào trong app → “Thêm vào Từ của tôi”.</td></tr>';
    };
    $('#mFG').onchange = $('#mFS').onchange = draw;
    $('#mStudy').onclick = () => { const s = Vocab.prefs(); s.vocabDecks = ['mine']; Store.save(); Router.go('vocab', 'review'); };
    $('#mForm').onsubmit = e => {
      e.preventDefault();
      const w = Vocab.addMine({ en: $('#mEn').value, vi: $('#mVi').value, pos: $('#mPos').value, ipa: $('#mIpa').value, ex: $('#mEx').value, group: $('#mGroup').value || 'Chung', status: $('#mStatus').value });
      if (w) { UI.toast('Đã lưu “' + w.en + '”.'); Vocab.renderMine(body); $('#mEn').focus(); }
    };
    const aiB = $('#mAI');
    if (aiB) aiB.onclick = async () => {
      const en = $('#mEn').value.trim(); if (!en) { $('#mEn').focus(); return; }
      aiB.disabled = true; aiB.textContent = 'Đang hỏi AI…';
      try {
        const [r] = await AI.suggestWords([en]);
        if (r) { if (!$('#mVi').value) $('#mVi').value = r.vi || ''; if (!$('#mPos').value) $('#mPos').value = r.pos || ''; if (!$('#mIpa').value) $('#mIpa').value = r.ipa || ''; if (!$('#mEx').value) $('#mEx').value = r.ex || ''; UI.toast('AI đã điền gợi ý – kiểm tra rồi bấm Lưu.'); }
      } catch (err) { UI.toast(AI.errMsg(err), 4000); }
      aiB.disabled = false; aiB.textContent = '✨ AI gợi ý nghĩa, loại từ, phiên âm, ví dụ';
    };
    $('#mBulkAdd').onclick = () => Vocab.bulkPreview($('#mBulk').value, $('#mBulkGroup').value || 'Chung', () => Vocab.renderMine(body));
    $('#mRows').onclick = async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.say) UI.speak(t.dataset.say);
      if (t.dataset.st) { const w = list.find(x => x.id === t.dataset.st); w.status = w.status === 'đang học' ? 'sẽ học' : 'đang học'; Store.save(); draw(); }
      if (t.dataset.del) { const w = list.find(x => x.id === t.dataset.del); if (await UI.confirm('Xóa “' + w.en + '” khỏi Từ của tôi?', 'Xóa')) { list.splice(list.indexOf(w), 1); delete Store.state.srs[w.id]; Store.save(); Lookup.build(); Vocab.renderMine(body); } }
      if (t.dataset.ed) Vocab.edit(list.find(x => x.id === t.dataset.ed), () => Vocab.renderMine(body));
    };
    draw();
  },
  edit(w, done) {
    const b = UI.modal('Sửa từ', `<label class="f">Từ<input id="eEn" value="${esc(w.en)}"></label><label class="f">Nghĩa<input id="eVi" value="${esc(w.vi)}"></label>
      <div class="row"><label class="f" style="flex:1">Loại từ<input id="ePos" value="${esc(w.pos || '')}"></label><label class="f" style="flex:1">Phiên âm<input id="eIpa" value="${esc(w.ipa || '')}"></label></div>
      <label class="f">Ví dụ<textarea id="eEx" rows="2">${esc(w.ex || '')}</textarea></label><label class="f">Nhóm<input id="eGr" value="${esc(w.group || '')}"></label>
      <div class="row"><button class="btn pri" id="eSave">Lưu</button></div>`);
    $('#eSave', b).onclick = () => {
      Object.assign(w, { en: $('#eEn', b).value.trim() || w.en, vi: $('#eVi', b).value.trim(), pos: $('#ePos', b).value.trim(), ipa: $('#eIpa', b).value.trim(), ex: $('#eEx', b).value.trim(), group: $('#eGr', b).value.trim() });
      Store.save(); Lookup.build(); UI.closeModal(); done();
    };
  },
  /** Xem trước danh sách dán hàng loạt; cho sửa từng dòng (và nhờ AI) trước khi lưu. */
  bulkPreview(text, group, done) {
    const rows = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
      const [en, vi, ex] = l.split(/\s*[|\t]\s*/);
      return { en: (en || '').trim(), vi: (vi || '').trim(), ex: (ex || '').trim(), pos: '', ipa: '' };
    }).filter(r => r.en);
    if (!rows.length) { UI.toast('Chưa có dòng nào. Mỗi dòng: từ | nghĩa'); return; }
    const ai = AI.available();
    const b = UI.modal('Xem trước ' + rows.length + ' từ', `<p class="small muted">Sửa trực tiếp trong bảng rồi bấm “Lưu tất cả”.${ai ? ' Nút AI chỉ gửi các từ (không gửi gì khác) và chỉ điền ô còn trống.' : ''}</p>
      <div class="scroll"><table><thead><tr><th>Từ</th><th>Nghĩa</th><th>Loại từ</th><th>Phiên âm</th><th>Ví dụ</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr data-i="${i}"><td><input data-k="en" value="${esc(r.en)}" aria-label="Từ"></td><td><input data-k="vi" value="${esc(r.vi)}" aria-label="Nghĩa"></td><td><input data-k="pos" value="" aria-label="Loại từ" style="width:6em"></td><td><input data-k="ipa" value="" aria-label="Phiên âm" style="width:8em"></td><td><input data-k="ex" value="${esc(r.ex)}" aria-label="Ví dụ"></td></tr>`).join('')}
      </tbody></table></div><div class="row" style="margin-top:12px"><button class="btn pri" id="bSave">Lưu tất cả</button>${ai ? '<button class="btn" id="bAI">✨ AI gợi ý ô còn trống</button>' : ''}</div>`, { wide: true });
    const read = () => $$('tr[data-i]', b).map(tr => { const o = {}; $$('input', tr).forEach(i => o[i.dataset.k] = i.value.trim()); return o; });
    $('#bSave', b).onclick = () => {
      let n = 0; read().forEach(r => { if (r.en && Vocab.addMine(Object.assign(r, { group, status: 'đang học' }))) n++; });
      UI.closeModal(); UI.toast('Đã lưu ' + n + ' từ.'); done();
    };
    const aiB = $('#bAI', b);
    if (aiB) aiB.onclick = async () => {
      const cur = read(); const need = cur.filter(r => !r.vi || !r.pos || !r.ex).map(r => r.en);
      if (!need.length) { UI.toast('Các ô đã đủ.'); return; }
      aiB.disabled = true; aiB.textContent = 'Đang hỏi AI…';
      try {
        const res = await AI.suggestWords(need.slice(0, 40));
        $$('tr[data-i]', b).forEach(tr => {
          const en = $('[data-k=en]', tr).value.trim().toLowerCase();
          const r = res.find(x => String(x.en).toLowerCase() === en); if (!r) return;
          ['vi', 'pos', 'ipa', 'ex'].forEach(k => { const inp = $(`[data-k=${k}]`, tr); if (!inp.value && r[k]) { inp.value = r[k]; inp.style.background = 'var(--ph)'; } });
        });
        UI.toast('Đã điền gợi ý (nền vàng) – kiểm tra trước khi lưu.');
      } catch (err) { UI.toast(AI.errMsg(err), 4000); }
      aiB.disabled = false; aiB.textContent = '✨ AI gợi ý ô còn trống';
    };
  }
};
document.addEventListener('keydown', e => Vocab.keys(e));
Views.vocab = { render: Vocab.render };
