/* =====================================================================
   core.js – tiện ích chung, lưu trữ (localStorage), giao diện (toast,
   modal, popover), tra từ khi bấm vào chữ, router theo #hash.
   ===================================================================== */
'use strict';
const D = window.DATA;
const Views = {};

/* ---------------------------------------------------------- helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = (a, n) => shuffle(a).slice(0, n);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pad2 = n => String(n).padStart(2, '0');
/** Ngày địa phương dạng YYYY-MM-DD (không dùng toISOString để tránh lệch múi giờ). */
function todayStr(d = new Date()) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function fmtDate(ts) { const d = new Date(ts); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function typeName(code) { const t = D.typeInfo[code]; return t ? code + ' · ' + t.short : code; }

/* ---------------------------------------------------------- text tools */
const Text = {
  WORD_RE: /[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g,
  /** Đếm từ: chuỗi chữ/số, cho phép dấu nháy và gạch nối bên trong (work-life = 1 từ). */
  count(s) { return (String(s || '').match(Text.WORD_RE) || []).length; },
  words(s) { return (String(s || '').toLowerCase().match(Text.WORD_RE) || []); },
  sentences(s) { return String(s || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=["“A-Z\[])/).filter(Boolean); },
  paragraphs(s) { return String(s || '').split(/\n\s*\n|\r?\n/).map(x => x.trim()).filter(Boolean); },
  norm(s) { return String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' \-]/g, ' ').replace(/\s+/g, ' ').trim(); },
  STOP: new Set('a an the and or but of to in on at for with by from as is are was were be been being it its this that these those there their they them he she his her we our you your i my me not no do does did can could may might should must will would have has had which who whom whose what when where why how than then so such also very more most many much some any each every both either one two into about over after before through during while if because although though however therefore'.split(' ')),
  content(s) { return Text.words(s).filter(w => !Text.STOP.has(w) && w.length > 2); },
  /** Dạng gốc gần đúng để tra từ điển (plans → plan, studies → study, planned → plan…). */
  lemmas(w) {
    w = w.toLowerCase().replace(/[’']s$/, '');
    const c = [w];
    const add = x => { if (x && x.length > 1 && !c.includes(x)) c.push(x); };
    if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('es')) add(w.slice(0, -2));
    if (w.endsWith('s')) add(w.slice(0, -1));
    if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('ed')) { add(w.slice(0, -2)); add(w.slice(0, -1)); if (/(.)\1ed$/.test(w)) add(w.slice(0, -3)); }
    if (w.endsWith('ing')) { add(w.slice(0, -3)); add(w.slice(0, -3) + 'e'); if (/(.)\1ing$/.test(w)) add(w.slice(0, -4)); }
    if (w.endsWith('ly')) { add(w.slice(0, -2)); if (w.endsWith('ily')) add(w.slice(0, -3) + 'y'); }
    if (w.endsWith('er')) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
    if (w.endsWith('est')) add(w.slice(0, -3));
    return c;
  },
  /** Độ giống nhau 0..1 theo khoảng cách Levenshtein. */
  similar(a, b) {
    a = Text.norm(a); b = Text.norm(b);
    if (!a && !b) return 1;
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return 1 - d[m][n] / Math.max(m, n);
  },
  /** Chuỗi từ liên tiếp dài nhất trùng giữa hai câu (để kiểm tra chép đề). */
  longestCommonRun(a, b) {
    const x = Text.words(a), y = Text.words(b);
    let best = 0, prev = new Array(y.length + 1).fill(0);
    for (let i = 1; i <= x.length; i++) {
      const cur = new Array(y.length + 1).fill(0);
      for (let j = 1; j <= y.length; j++) if (x[i - 1] === y[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) best = cur[j]; }
      prev = cur;
    }
    return { run: best, ratio: x.length ? best / x.length : 0 };
  },
  /** Bọc [placeholder] bằng span tô vàng (đầu vào đã escape). */
  markPh(htmlEscaped, attrs = '') {
    return htmlEscaped.replace(/\[([^\]]+)\]/g, (m, p) => `<span class="ph" tabindex="0" role="button" data-ph="${p}" ${attrs} aria-label="Chỗ trống: ${p}. Bấm để xem gợi ý">[${p}]</span>`);
  }
};

/* ---------------------------------------------------------- storage */
const Store = {
  KEY: 'enw493c.v1',
  state: null,
  defaults() {
    return {
      v: 1, created: Date.now(),
      settings: { theme: 'auto', ai: 'auto', apiKey: '', model: 'claude-opus-5-5', timer: true, newPerSession: 10, sessionSize: 20,
        scale: { max: 10, w: [25, 25, 25, 25], note: '' }, translateMode: 'off', bilingual: false },
      days: {}, srs: {}, myWords: [], quiz: [], identify: [], grammar: [], paraphrase: [], ideas: {}, drafts: {},
      essays: [], mistakes: {}, plan: {}, chat: [], customPrompts: [], aiCache: {}
    };
  },
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(Store.KEY) || 'null'); } catch (e) { s = null; }
    const d = Store.defaults();
    if (!s || typeof s !== 'object') s = d;
    for (const k in d) if (!(k in s)) s[k] = d[k];
    for (const k in d.settings) if (!(k in s.settings)) s.settings[k] = d.settings[k];
    Store.state = s;
    return s;
  },
  save() {
    try { localStorage.setItem(Store.KEY, JSON.stringify(Store.state)); return true; }
    catch (e) { UI.toast('Không lưu được vào trình duyệt (bộ nhớ đầy hoặc bị chặn). Hãy xuất tiến độ ra file.'); return false; }
  },
  /** Ghi nhận một hoạt động học trong ngày (dùng cho chuỗi ngày học). */
  touch(kind, n = 1) {
    const t = todayStr(); const d = Store.state.days[t] || (Store.state.days[t] = { n: 0 });
    d.n += n; d[kind] = (d[kind] || 0) + n; Store.save();
  },
  streak() {
    const days = Store.state.days; let n = 0; const d = new Date();
    if (!days[todayStr(d)]) d.setDate(d.getDate() - 1);
    while (days[todayStr(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  addMistake(code, n = 1) { const m = Store.state.mistakes; m[code] = (m[code] || 0) + n; },
  exportJSON(withKey) {
    const s = JSON.parse(JSON.stringify(Store.state));
    if (!withKey) s.settings.apiKey = '';
    s.exported = new Date().toString();
    return JSON.stringify(s, null, 1);
  },
  importJSON(txt) {
    const s = JSON.parse(txt);
    if (!s || typeof s !== 'object' || !s.settings) throw new Error('File không đúng định dạng tiến độ của app.');
    const keep = Store.state.settings.apiKey;
    Store.state = Object.assign(Store.defaults(), s);
    Store.state.settings = Object.assign(Store.defaults().settings, s.settings);
    if (!Store.state.settings.apiKey) Store.state.settings.apiKey = keep;
    Store.save();
  }
};

/* ---------------------------------------------------------- UI helpers */
const UI = {
  toast(msg, ms = 2600) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), ms);
  },
  /** Hộp thoại tự dựng (khung xem claude.ai chặn alert/confirm). */
  modal(title, html, { wide = false, onClose } = {}) {
    UI.closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modalBg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="${wide ? 'max-width:980px' : ''}">
      <header><h3>${esc(title)}</h3><button type="button" class="btn sm ghost" data-close aria-label="Đóng hộp thoại">✕ Đóng</button></header>
      <div class="mbody">${html}</div></div>`;
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) { UI.closeModal(); onClose && onClose(); } });
    document.body.appendChild(bg);
    const f = bg.querySelector('button, input, textarea, select'); f && f.focus();
    return bg.querySelector('.mbody');
  },
  closeModal() { const m = $('#modalBg'); m && m.remove(); },
  confirm(msg, yes = 'Đồng ý') {
    return new Promise(res => {
      const b = UI.modal('Xác nhận', `<p>${esc(msg)}</p><div class="row"><button class="btn pri" id="cfYes">${esc(yes)}</button><button class="btn" id="cfNo">Hủy</button></div>`, { onClose: () => res(false) });
      $('#cfYes', b).onclick = () => { UI.closeModal(); res(true); };
      $('#cfNo', b).onclick = () => { UI.closeModal(); res(false); };
    });
  },
  pop(x, y, html) {
    UI.closePop();
    const p = document.createElement('div'); p.className = 'pop'; p.id = 'pop'; p.setAttribute('role', 'dialog');
    p.innerHTML = `<button type="button" class="x" aria-label="Đóng">×</button>` + html;
    document.body.appendChild(p);
    const r = p.getBoundingClientRect();
    let left = clamp(x - 20, 12, window.innerWidth - r.width - 12);
    let top = y + 14; if (top + r.height > window.innerHeight - 12) top = Math.max(12, y - r.height - 14);
    p.style.left = left + 'px'; p.style.top = top + 'px';
    p.querySelector('.x').onclick = UI.closePop;
    return p;
  },
  closePop() { const p = $('#pop'); p && p.remove(); },
  speak(text) {
    try {
      const u = new SpeechSynthesisUtterance(String(text).replace(/\[[^\]]*\]/g, ' blank '));
      u.lang = 'en-GB'; u.rate = 0.95; speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { UI.toast('Trình duyệt không hỗ trợ đọc to.'); }
  },
  bar(pct, cls = '') { return `<div class="bar ${cls}" role="img" aria-label="${Math.round(pct)}%"><i style="width:${clamp(pct, 0, 100)}%"></i></div>`; },
  /** Đoạn văn tiếng Anh bật được tra từ + nút Dịch/Giải thích theo câu. */
  enSentences(sentences, { translations = [], ctx = '' } = {}) {
    return sentences.map((s, i) => {
      const vi = translations[i];
      return `<span class="s lk">${Text.markPh(esc(s))}</span> <button type="button" class="tb" data-tr="${esc(s)}" ${vi ? `data-vi="${esc(vi)}"` : ''} data-ctx="${esc(ctx)}" aria-label="Dịch / giải thích câu này">VI</button> `;
    }).join('');
  },
  /** Ghi file: dùng capability downloads khi chạy trên claude.ai, nếu không thì <a download>. */
  async download(filename, text, mime = 'application/json') {
    try {
      const dl = window.claude && window.claude.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 1500))]) : null;
      if (dl) { await dl.save({ filename, data: new Blob([text], { type: mime }) }); UI.toast('Đã gửi yêu cầu tải file.'); return true; }
    } catch (e) { /* thử cách khác */ }
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = filename;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true;
    } catch (e) { return false; }
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); UI.toast('Đã sao chép.'); }
    catch (e) { UI.modal('Sao chép thủ công', `<p class="small muted">Trình duyệt chặn sao chép tự động. Chọn tất cả và sao chép:</p><textarea rows="10" readonly>${esc(text)}</textarea>`); }
  }
};

/* ---------------------------------------------------------- dictionary lookup */
const Lookup = {
  phrases: null,
  build() {
    const list = [];
    const add = (en, vi, src) => {
      const key = Text.norm(String(en).replace(/[“”"…]/g, ' ').replace(/\(.*?\)/g, ' ').replace(/\s\+\s.*$/, '').replace(/\/.*$/, ''));
      if (key.length >= 3) list.push({ key, en, vi, src });
    };
    D.vocab.forEach(c => add(c.en, c.vi, c.src + (c.sup ? ' · bản dịch bổ sung' : '')));
    D.vocab.filter(c => c.orig).forEach(c => add(c.orig, '→ ' + c.en + ' (' + c.vi + ')', c.src));
    (Store.state.myWords || []).forEach(w => add(w.en, w.vi, 'Từ của tôi'));
    list.sort((a, b) => b.key.length - a.key.length);
    Lookup.phrases = list;
  },
  /** Cụm từ trong ngân hàng phủ lên vị trí offset của câu. */
  phrasesAt(text, offset) {
    if (!Lookup.phrases) Lookup.build();
    const low = text.toLowerCase().replace(/[’]/g, "'");
    const out = [];
    for (const p of Lookup.phrases) {
      if (!p.key.includes(' ')) continue;
      let i = low.indexOf(p.key);
      while (i >= 0) {
        const before = i === 0 || /[^a-z]/.test(low[i - 1]), after = !/[a-z]/.test(low[i + p.key.length] || ' ');
        if (before && after && offset >= i && offset <= i + p.key.length) { out.push(p); break; }
        i = low.indexOf(p.key, i + 1);
      }
      if (out.length >= 3) break;
    }
    return out;
  },
  word(w) {
    for (const c of Text.lemmas(w)) {
      if (D.glossary[c]) return { w: c, pos: D.glossary[c][0], vi: D.glossary[c][1] };
    }
    if (!Lookup.phrases) Lookup.build();
    const k = w.toLowerCase(); const p = Lookup.phrases.find(p => p.key === k);
    return p ? { w: k, pos: '', vi: p.vi } : null;
  },
  /** Lấy từ và câu tại điểm bấm. */
  atPoint(x, y) {
    let node, off;
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (!p) return null; node = p.offsetNode; off = p.offset; }
    else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (!r) return null; node = r.startContainer; off = r.startOffset; }
    if (!node || node.nodeType !== 3) return null;
    const t = node.textContent; let a = off, b = off;
    while (a > 0 && /[A-Za-z'’\-]/.test(t[a - 1])) a--;
    while (b < t.length && /[A-Za-z'’\-]/.test(t[b])) b++;
    const word = t.slice(a, b).replace(/^[-']+|[-']+$/g, '');
    if (!word) return null;
    const block = node.parentElement.closest('.s, .lk, p, li, td') || node.parentElement;
    const r = document.createRange(); r.setStart(block, 0); r.setEnd(node, a);
    const offset = r.toString().length;
    return { word, sentence: block.textContent, offset };
  },
  show(x, y, word, sentence, offset) {
    const phrases = sentence ? Lookup.phrasesAt(sentence, offset) : [];
    const multi = word.includes(' ');
    const g = multi ? null : Lookup.word(word);
    const pm = multi ? Lookup.phrases.find(p => p.key === Text.norm(word)) : null;
    let html = `<h4>${esc(word)}</h4>`;
    if (g) html += `<div class="def"><span class="tag">${esc(g.pos)}</span> ${esc(g.vi)} <span class="tag sup" title="Nghĩa từ đơn do app bổ sung, không có trong file">bổ sung</span></div>`;
    if (pm) html += `<div class="def">${esc(pm.vi)} <span class="tag">${esc(pm.src)}</span></div>`;
    if (phrases.length) html += `<div class="small muted" style="margin-top:8px">Cụm có trong ngân hàng của file:</div>` +
      phrases.map(p => `<div class="def"><b>${esc(p.en)}</b>: ${esc(p.vi)} <span class="tag">${esc(p.src)}</span></div>`).join('');
    if (!g && !pm && !phrases.length) html += `<div class="def muted">Chưa có nghĩa trong dữ liệu.${AI.available() ? ' Bấm “Hỏi AI” để tra.' : ''}</div>`;
    html += `<div class="row">
      <button type="button" class="btn sm" data-a="speak">🔊 Nghe</button>
      <button type="button" class="btn sm" data-a="add">+ Thêm vào Từ của tôi</button>
      ${AI.available() ? '<button type="button" class="btn sm" data-a="ai">Hỏi AI</button>' : ''}</div><div class="aiout small"></div>`;
    const p = UI.pop(x, y, html);
    p.querySelector('[data-a=speak]').onclick = () => UI.speak(word);
    p.querySelector('[data-a=add]').onclick = () => {
      const best = pm || phrases[0];
      const useWord = (!multi && phrases[0] && !g) ? phrases[0].en : word;
      Vocab.addMine({ en: useWord, vi: (best && useWord === best.en ? best.vi : g ? g.vi : ''), pos: g ? g.pos : '', ex: sentence || '', group: 'Tra nhanh', status: 'đang học' });
      UI.toast('Đã thêm “' + useWord + '” vào Từ của tôi.');
    };
    const aiB = p.querySelector('[data-a=ai]');
    if (aiB) aiB.onclick = async () => {
      const out = p.querySelector('.aiout'); out.textContent = 'Đang hỏi AI…';
      try {
        out.textContent = await AI.text(`Giải thích ngắn gọn bằng tiếng Việt nghĩa của "${word}" trong câu sau (loại từ, nghĩa trong ngữ cảnh, 1 ví dụ học thuật khác):\n"${sentence}"`, { maxTokens: 600, tag: 'lookup' });
      } catch (e) { out.textContent = AI.errMsg(e); }
    };
  },
  init() {
    document.addEventListener('click', e => {
      if (e.target.closest('#pop')) return;
      const lk = e.target.closest('.lk');
      if (!lk || e.target.closest('.ph, button, a, input, textarea')) { if (!e.target.closest('.ph, .tb')) UI.closePop(); return; }
      const sel = String(window.getSelection() || '').trim();
      if (sel && sel.length < 80 && /[A-Za-z]/.test(sel)) { Lookup.show(e.clientX, e.clientY, sel.replace(/\s+/g, ' '), lk.textContent, 0); return; }
      const hit = Lookup.atPoint(e.clientX, e.clientY);
      if (hit) Lookup.show(e.clientX, e.clientY, hit.word, hit.sentence, hit.offset); else UI.closePop();
    });
    // Bàn phím: chọn chữ rồi nhấn Alt+L để tra
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { UI.closePop(); UI.closeModal(); }
      if (e.altKey && (e.key === 'l' || e.key === 'L')) {
        const s = window.getSelection(); const t = String(s || '').trim();
        if (t && s.rangeCount) { const r = s.getRangeAt(0).getBoundingClientRect(); Lookup.show(r.left, r.bottom, t, s.anchorNode ? s.anchorNode.textContent : '', 0); e.preventDefault(); }
      }
    });
    // Nút VI cạnh câu: hiện bản dịch có sẵn, nếu không thì dùng AI
    document.addEventListener('click', async e => {
      const b = e.target.closest('.tb[data-tr]'); if (!b) return;
      e.stopPropagation();
      const next = b.nextElementSibling;
      if (next && next.classList.contains('vi')) { next.remove(); return; }
      const box = document.createElement('span'); box.className = 'vi';
      b.after(box);
      if (b.dataset.vi) { box.innerHTML = Text.markPh(esc(b.dataset.vi)) + (b.dataset.sup !== '0' ? ' <span class="tag sup">bản dịch bổ sung</span>' : '') + ` <button type="button" class="tb" data-explain="${esc(b.dataset.tr)}">Giải thích</button>`; return; }
      if (!AI.available()) { box.textContent = 'Chưa có bản dịch sẵn. Bật AI trong Cài đặt để dịch câu này.'; return; }
      box.textContent = 'Đang dịch…';
      try { const vi = await AI.translate(b.dataset.tr, b.dataset.ctx); box.innerHTML = esc(vi) + ' <span class="tag sup">AI dịch</span>' + ` <button type="button" class="tb" data-explain="${esc(b.dataset.tr)}">Giải thích</button>`; }
      catch (err) { box.textContent = AI.errMsg(err); }
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-explain]'); if (!b) return;
      e.stopPropagation(); Explain.sentence(b.dataset.explain, b.dataset.ctx || '');
    });
  }
};

/* ---------------------------------------------------------- PEER linkers (A4, F2)
   Bộ từ nối của tài liệu: Body 1 dùng bộ A, Body 2 dùng bộ B. Vẫn nhận các
   từ nối cũ (Firstly, This is because…) để chấm bài viết theo cách khác. */
const PEER = {
  P: ['The first reason is that', 'A second reason is that', 'To start with', 'In addition', 'Firstly', 'Secondly', 'To begin with', 'Furthermore', 'Moreover', 'First and foremost'],
  E: ['The reasoning is simple', 'Put another way', 'This matters because', 'What this means is that', 'This is because', 'In other words', 'This means that', 'This can be explained by the fact that'],
  X: ['This can be seen when', 'A typical case is that', 'One illustration is that', 'Another illustration is that', 'For example', 'For instance', 'A clear example of this is', 'A good example of this is'],
  R: ['The outcome is that', 'In the end', 'Because of this', 'Therefore', 'Over time', 'As a result', 'Consequently'],
  /** Gợi ý ngắn theo bộ A (Body 1) / bộ B (Body 2). */
  hint: {
    P: 'The first reason is that… / A second reason is that… (Body 1) · To start with, / In addition, (Body 2)',
    E: 'The reasoning is simple: … / Put another way, … (Body 1) · This matters because… / What this means is that… (Body 2)',
    X: 'This can be seen when… / A typical case is that… (Body 1) · One illustration is that… / Another illustration is that… (Body 2)',
    R: 'The outcome is that… / In the end, … (Body 1) · Because of this, … / Therefore, … (Body 2)'
  },
  setA: { P: 'The first reason is that', E: 'The reasoning is simple:', X: 'This can be seen when', R: 'The outcome is that' },
  setB: { P: 'To start with,', E: 'This matters because', X: 'One illustration is that', R: 'Because of this,' },
  /** Biểu thức bắt câu mở đầu bằng từ nối loại k. */
  starts(k) { return new RegExp('^(' + PEER[k].map(x => x.replace(/ /g, '\\s+')).join('|') + ')\\b', 'i'); },
  any(k) { return new RegExp('\\b(' + PEER[k].map(x => x.replace(/ /g, '\\s+')).join('|') + ')\\b', 'i'); }
};

/* ---------------------------------------------------------- explain (offline first) */
const Explain = {
  ROLE_VI: {
    P: 'Point (Main Idea) – nêu luận điểm bằng 1 câu. Từ nối: The first reason is that… / A second reason is that… / To start with, / In addition,',
    E: 'Explain – vì sao? Điều đó xảy ra bằng cách nào? Từ nối: The reasoning is simple: / Put another way, / This matters because / What this means is that',
    X: 'Example – ai làm gì, trong tình huống nào? Từ nối: This can be seen when… / A typical case is that… / One illustration is that…',
    R: 'Result – hệ quả cuối cùng, không lặp lại Main Idea. Từ nối: The outcome is that… / In the end, / Because of this, / Therefore,',
    key: 'Câu khóa cuối thân bài (nền tím): chốt lại body và nối sang đoạn tiếp theo.',
    lead: 'Câu dẫn đầu thân bài: giới thiệu nội dung của body (2 luận điểm sẽ trình bày).',
    background: 'Câu 1 của mở bài – paraphrase lại đề (Phần D).',
    thesis: 'Câu 2–3 của mở bài: nêu quan điểm hoặc báo trước nội dung bài.',
    conclusion: 'Conclusion: nhắc lại các ý đã nêu và quan điểm, không thêm ý mới.'
  },
  roleOf(s) {
    for (const k of ['P', 'E', 'X', 'R']) if (PEER.starts(k).test(s)) return k;
    if (/^(In conclusion|To sum up|To conclude|In summary|All things considered|Overall)\b/.test(s)) return 'conclusion';
    return null;
  },
  sentence(en, ctx) {
    const role = Explain.roleOf(en);
    const ph = (en.match(/\[[^\]]+\]/g) || []);
    const g = (typeof Grammar !== 'undefined' && Grammar.hints) ? Grammar.hints(en) : [];
    let html = `<p class="en lk">${Text.markPh(esc(en))}</p>`;
    if (role) html += `<p><b>Vai trò:</b> ${esc(Explain.ROLE_VI[role])}</p>`;
    if (ph.length) html += `<p><b>Chỗ trống cần thay:</b> ${ph.map(p => `<span class="ph">${esc(p)}</span>`).join(' ')} – bấm vào để xem điền gì.</p>`;
    if (g.length) html += `<p><b>Ngữ pháp trong câu (Phần E):</b></p><ul>${g.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    html += `<div class="aiout"></div>`;
    if (AI.available()) html += `<button class="btn sm" id="exAI">Giải thích sâu hơn bằng AI</button>`;
    const b = UI.modal('Giải thích câu', html);
    const btn = $('#exAI', b);
    if (btn) btn.onclick = async () => {
      const out = $('.aiout', b); out.textContent = 'Đang hỏi AI…';
      try { out.innerHTML = '<div class="sunk" style="white-space:pre-wrap">' + esc(await AI.explain(en, ctx)) + '</div>'; }
      catch (e) { out.textContent = AI.errMsg(e); }
    };
  }
};

/* ---------------------------------------------------------- icons (inline SVG) */
const ICON = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  templates: '<path d="M5 3h10l4 4v14H5z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
  identify: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  ideas: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  vocab: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  grammar: '<path d="M4 19l5-14h2l5 14M6.5 13h7M17 7l3 3-3 3"/>',
  write: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  history: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  caidat: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  docs: '<path d="M4 4h7v16H4zM13 4h7v16h-7z"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------------------------------------------------------- router */
const NAV = [
  ['home', 'Trang chủ'], ['templates', 'Template'], ['identify', 'Nhận diện đề'], ['ideas', 'Tìm ý'], ['vocab', 'Từ vựng'],
  ['grammar', 'Ngữ pháp & Paraphrase'], ['write', 'Luyện viết'], ['history', 'Lịch sử'], ['docs', 'Tài liệu gốc'], ['caidat', 'Cài đặt']
];
/** Nhóm menu: học → luyện → theo dõi. */
const NAV_GROUPS = [['', ['home']], ['Học', ['templates', 'identify', 'ideas', 'docs']], ['Luyện', ['write', 'vocab', 'grammar']], ['Theo dõi', ['history', 'caidat']]];
const Router = {
  current: null,
  parse() { const h = (location.hash || '#home').slice(1); const i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; },
  go(name, param) { const h = '#' + name + (param ? '-' + param : ''); if (location.hash === h) Router.render(); else location.hash = h; },
  render() {
    let [name, param] = Router.parse();
    if (!Views[name]) name = 'home';
    Router.current = name;
    UI.closePop();
    const tabOf = { identify: 'templates', ideas: 'templates', docs: 'templates', grammar: 'vocab' }[name] || name;
    $$('#nav a').forEach(a => { if (a.dataset.v === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('#tabbar a').forEach(a => { if (a.dataset.v === tabOf) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const main = $('#main');
    const label = (NAV.find(n => n[0] === name) || [])[1] || '';
    $('#topTitle').textContent = label || 'Ôn thi Writing ENW493c';
    document.title = (label ? label + ' · ' : '') + 'Ôn thi Writing ENW493c';
    $('#side').classList.remove('open');
    if (name !== 'write') document.body.classList.remove('focus');
    try { Views[name].render(main, decodeURIComponent(param || '')); }
    catch (e) { console.error(e); main.innerHTML = `<div class="notice bad">Lỗi khi mở trang: ${esc(e.message)}</div>`; }
    if (Router._focus) main.focus({ preventScroll: true });
    // trên điện thoại hàng tab cuộn ngang: đưa tab đang chọn vào giữa
    $$('#main [role=tablist]').forEach(tl => { const on = tl.querySelector('[aria-pressed=true], [aria-selected=true]'); if (on && tl.scrollWidth > tl.clientWidth) tl.scrollLeft = on.offsetLeft - (tl.clientWidth - on.offsetWidth) / 2 - tl.offsetLeft; });
    window.scrollTo(0, 0);
  },
  init() {
    const lab = k => (NAV.find(n => n[0] === k) || [])[1];
    $('#nav').innerHTML = NAV_GROUPS.map(([g, ks]) => (g ? `<div class="nav-g">${g}</div>` : '') + ks.map(k => `<a href="#${k}" data-v="${k}">${svg(k)}<span>${lab(k)}</span></a>`).join('')).join('');
    $('#tabbar').innerHTML = [['home', 'Trang chủ'], ['templates', 'Học'], ['write', 'Viết'], ['vocab', 'Từ vựng']]
      .map(([k, l]) => `<a href="#${k}" data-v="${k}" class="${k === 'write' ? 'tb-main' : ''}">${svg(k)}<span>${l}</span></a>`).join('')
      + `<button type="button" id="tbMore" aria-label="Mở toàn bộ menu">${svg('more')}<span>Thêm</span></button>`;
    $('#tbMore').onclick = e => { e.stopPropagation(); $('#side').classList.add('open'); };
    window.addEventListener('hashchange', () => { Router._focus = true; Router.render(); });
    $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
    document.addEventListener('click', e => { const s = $('#side'); if (s.classList.contains('open') && !e.target.closest('#side, #menuBtn')) s.classList.remove('open'); });
  }
};

/* ---------------------------------------------------------- theme */
const Theme = {
  apply() {
    const t = Store.state.settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  },
  toggle() {
    const cur = Store.state.settings.theme;
    const dark = cur === 'dark' || (cur === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    Store.state.settings.theme = dark ? 'light' : 'dark'; Store.save(); Theme.apply();
  }
};

/* ---------------------------------------------------------- shared renderers */
/** Hiển thị node tài liệu gốc (bảng, tiêu đề, đoạn) – dùng cho mục tham khảo. */
function renderNodes(nodes) {
  let html = '', list = [];
  const flush = () => { if (list.length) { html += '<ul>' + list.join('') + '</ul>'; list = []; } };
  nodes.forEach((n, i) => {
    if (n.t === 'li') { list.push(`<li>${esc(n.x)}</li>`); return; }
    flush();
    const id = 'n' + i;
    if (n.t === 'h1') html += `<h2 id="${id}">${esc(n.x)}</h2>`;
    else if (n.t === 'h2') html += `<h3 id="${id}">${esc(n.x)}</h3>`;
    else if (n.t === 'h3') html += `<h4 id="${id}">${esc(n.x)}</h4>`;
    else if (n.t === 'p') html += `<p class="lk">${esc(n.x)}</p>`;
    else if (n.t === 'box') html += `<div class="notice info"><b>${esc(n.title)}</b><ul>${n.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    else if (n.t === 'table') {
      const [h, ...rows] = n.rows;
      html += `<div class="scroll"><table><thead><tr>${h.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
        r.length === 1 ? `<tr><td colspan="${h.length}"><b>${esc(r[0])}</b></td></tr>` : `<tr>${r.map(c => `<td class="lk">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
  });
  flush();
  return html;
}

/** Ô chọn đề: 10 đề cũ + đề người dùng đã dán. */
function questionOptions(selected) {
  const qs = D.questions.map(q => `<option value="${q.id}" ${selected === q.id ? 'selected' : ''}>${q.id}. ${esc(q.title)} (${esc(q.template)})</option>`);
  const cs = (Store.state.customPrompts || []).map(c => `<option value="${c.id}" ${selected === c.id ? 'selected' : ''}>Đề của tôi: ${esc(c.text.slice(0, 60))}…</option>`);
  return qs.concat(cs).join('');
}
function getPrompt(id) {
  const q = D.questions.find(q => q.id === id);
  if (q) return { id, text: q.prompt.join(' '), lines: q.prompt, q, typeCode: q.template, wordRange: q.wordRange };
  const c = (Store.state.customPrompts || []).find(c => c.id === id);
  if (c) { const det = Detect.type(c.text); return { id, text: c.text, lines: Text.paragraphs(c.text), custom: true, typeCode: det.code, wordRange: det.words, det }; }
  return null;
}
function addCustomPrompt(text) {
  const id = 'P' + uid();
  Store.state.customPrompts.push({ id, text: text.trim(), created: Date.now() }); Store.save();
  return id;
}

/* ---------------------------------------------------------- detect essay type */
const Detect = {
  /** Nhận dạng dạng đề theo bảng A1 (câu lệnh trong đề). Trả về mã, lý do, từ lệnh tìm thấy, số từ. */
  type(text) {
    const t = ' ' + String(text).toLowerCase().replace(/\s+/g, ' ') + ' ';
    const found = [];
    const has = (re, label) => { const m = t.match(re); if (m) found.push(label || m[0].trim()); return !!m; };
    let code = null, why = '';
    const discuss = has(/discuss (both|these|the two)? ?(these )?views?/, null) || has(/discuss both/, null);
    const opinion = has(/give (your )?(own )?opinion/, null);
    const extent = has(/to what extent do you agree or disagree/, null);
    const agree = !extent && has(/do you agree or disagree/, null);
    const outweigh = has(/outweigh/, null);
    const advdis = has(/advantages and disadvantages/, null);
    const causes = has(/\bcauses?\b|reasons? (behind|for)|why (is|has|are|do)/, null);
    const problems = has(/what problems|\bproblems?\b|\bimpacts?\b|\baffects?\b|\beffects?\b/, null);
    const solutions = has(/solutions?|measures|what can be done|how can (this|these|they|it) be (solved|tackled|addressed)|ways to counter|counter this/, null);
    const twoQ = has(/discussing how .* and whether|\? .*\?|explain(ing)? (how|why) .* and (whether|what|how)/, null);
    if (discuss) { code = 'B2'; why = 'Đề có "Discuss both views (and give your opinion)" → Discussion (B2).'; }
    else if (outweigh) { code = 'B5'; why = 'Đề có "outweigh" → Advantages–Disadvantages Outweigh (B5), phải kết luận phía nào lớn hơn.'; }
    else if (advdis) { code = 'B5'; why = 'Đề có "advantages and disadvantages" (không có outweigh) → dùng khung B5 nhưng không nêu ý kiến.'; }
    else if (extent) { code = 'B1'; why = '"To what extent do you agree or disagree?" → Opinion – Partly agree (B1).'; }
    else if (agree) { code = 'B1b'; why = '"Do you agree or disagree?" → B1 (đồng ý một phần) hoặc B1b (hoàn toàn).'; }
    else if (causes && solutions) { code = 'B3'; why = 'Đề hỏi nguyên nhân (causes/reasons) và giải pháp → Causes & Solutions (B3).'; }
    else if (problems && solutions) { code = 'B4'; why = 'Đề hỏi vấn đề/tác động (problems/impact) và giải pháp → Problems & Solutions (B4).'; }
    else if (twoQ || /whether/.test(t)) { code = 'B6'; why = 'Đề có hai câu hỏi riêng (how… and whether…) → Two-part Question (B6).'; }
    else { code = 'B2'; why = 'Không thấy câu lệnh rõ ràng; hãy tự kiểm tra lại với bảng A1.'; }
    const m = t.match(/(\d{3})\s*[-–]\s*(\d{3})\s*words/);
    const words = m ? [+m[1], +m[2]] : (code === 'B3' || code === 'B6' ? [350, 400] : [450, 500]);
    const wordsGuessed = !m;
    return { code, why, found, words, wordsGuessed, opinion: (opinion || extent || agree || outweigh) };
  }
};
