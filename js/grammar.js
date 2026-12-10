/* =====================================================================
   grammar.js – Ngữ pháp & Paraphrase (Phần D, E):
   - Bài tập: sửa câu sai, điền chỗ trống, xây câu, chủ động ↔ bị động.
   - Kiểm tra paraphrase theo quy tắc (không chép > 50% liên tiếp, có
     đổi cấu trúc hoặc từ đồng nghĩa) + gợi ý theo 4 cách / 10 cấu trúc.
   - Grammar.scan(): dò lỗi cơ bản trong văn bản (dùng lại khi chấm bài).
   ===================================================================== */
'use strict';
const Grammar = {
  tab: 'fix',
  TABS: [['fix', 'Sửa câu sai'], ['fill', 'Điền chỗ trống'], ['build', 'Xây câu'], ['voice', 'Chủ động → bị động'], ['para', 'Paraphrase'], ['scan', 'Dò lỗi câu của tôi']],
  CODE_VI: { modal: 'Modal + V', sv: 'Chủ ngữ – động từ', wordform: 'Loại từ', tense: 'Thì', toV: 'To V / V-ing', because: 'Because / by / to / despite', prep: 'Giới từ', article: 'Mạo từ / lượng từ', passive: 'Bị động', order: 'Trật tự câu' },

  /* ---------------- dò lỗi cơ bản (offline) ---------------- */
  SING_SUBJ: /\b(technology|the internet|education|it|he|she|this|everyone|everybody|nobody|each person|society|the government|the number of \w+|working from home|studying abroad)\s+(?:also |often |usually |always |still |only )?(help|make|allow|cause|lead|have|do|provide|give|create|play|become|enable|require|mean|seem|offer|bring|affect|depend|need|want|reduce|increase|improve|encourage|prevent|force)\b/gi,
  PLUR_SUBJ: /\b(people|students|employees|children|workers|individuals|they|we|governments|companies|many \w+s|young people|teenagers|parents|citizens)\s+(?:also |often |usually |always |still |only )?(helps|makes|allows|causes|leads|has|does|provides|gives|creates|plays|becomes|enables|requires|means|offers|brings|affects|needs|wants|reduces|increases|improves|encourages)\b/gi,
  MODAL_BAD: /\b(can|could|may|might|should|must|will|would)\s+(not\s+)?(to\s+\w+|\w+(?:ing|ed)\b|(?!this\b|is\b|has\b|was\b|less\b|process\b|focus\b|access\b|address\b|discuss\b|express\b|stress\b|pass\b|miss\b|cross\b|guess\b)\w+s\b)/gi,
  MODAL_OK: new Set(['bring', 'thing', 'sing', 'ring', 'sting', 'swing', 'cling', 'need', 'feed', 'proceed', 'succeed', 'exceed', 'bleed', 'breed', 'speed', 'seed', 'heed', 'shed', 'spread', 'embed', 'wed', 'bed']),
  INFORMAL: [[/\b(don't|can't|won't|isn't|aren't|doesn't|didn't|it's|that's|there's|they're|we're|you're|i'm|shouldn't|wouldn't|couldn't|haven't|hasn't)\b/gi, 'Viết tắt – dùng dạng đầy đủ (do not, cannot, it is…).'],
    [/\b(kids?)\b/gi, 'kids → children / young people'], [/\b(gonna|wanna|gotta)\b/gi, 'Khẩu ngữ – không dùng trong bài học thuật.'], [/\bget a job\b/gi, 'get a job → obtain / secure a job'],
    [/\bbig problem\b/gi, 'big problem → significant / serious problem'], [/\b(stuff|things like that|etc\.?)\b/gi, 'Từ chung chung/thân mật – nêu cụ thể hơn.'], [/\b(cop|cops)\b/gi, 'cop → police officer'],
    [/\ba lot of money\b/gi, 'a lot of money → a substantial amount of money'], [/\b(really|very very|so much)\b/gi, 'Trạng từ khẩu ngữ – thay bằng từ học thuật (significantly, considerably).'], [/\b(you|your)\b/gi, 'Tránh xưng “you” – dùng people / individuals.']],
  /** Trả về danh sách lỗi {code, msg, text, index}. */
  scan(text) {
    const out = [];
    const push = (code, msg, m, idx) => out.push({ code, msg, text: m, index: idx });
    let m;
    const re = (r) => new RegExp(r.source, r.flags.includes('g') ? r.flags : r.flags + 'g');
    for (const r = re(Grammar.SING_SUBJ); (m = r.exec(text));) {
      if (/\b(can|could|may|might|should|must|will|would|to|does|did|not)\s*$/i.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
      if (/^(this|that)$/i.test(m[1]) && /\b(do|have)$/i.test(m[2])) continue;
      push('sv', `Chủ ngữ số ít “${m[1]}” → động từ thêm s/es: “${m[2]}${/(s|sh|ch|x|o)$/.test(m[2]) ? 'es' : m[2] === 'have' ? '' : 's'}”${m[2] === 'have' ? ' (has)' : ''}.`, m[0], m.index);
    }
    for (const r = re(Grammar.PLUR_SUBJ); (m = r.exec(text));) push('sv', `Chủ ngữ số nhiều “${m[1]}” → động từ nguyên mẫu (bỏ s/es).`, m[0], m.index);
    for (const r = re(Grammar.MODAL_BAD); (m = r.exec(text));) {
      const v = m[3].toLowerCase();
      if (v.startsWith('to ')) { push('modal', `Sau “${m[1]}” không dùng “to”: ${m[1]} + V nguyên mẫu.`, m[0], m.index); continue; }
      if (Grammar.MODAL_OK.has(v) || /^(be|been|being)$/.test(v) || v.length < 4) continue;
      if (/s$/.test(v) && !/(ed|ing)$/.test(v) && D.glossary[v] && !D.glossary[v.replace(/e?s$/, '')]) continue;
      if (/ed$/.test(v) && /\bhave$/.test(m[0])) continue;
      push('modal', `Sau “${m[1]}” dùng V nguyên mẫu (không thêm -s/-ed/-ing): “${m[0]}”.`, m[0], m.index);
    }
    [[/\b(spend|spends|spent|spending) (\w+ )?time to \w+/gi, 'toV', 'spend time + V-ing (không dùng to V).'],
     [/\bhave (difficulty|trouble|problems?) to \w+/gi, 'toV', 'have difficulty + V-ing.'],
     [/\b(allows?|enables?|encourages?|forces?) (\w+ )(?!to\b)(\w+) (?=\w)/gi, null, null],
     [/\binstead of [a-z]+(?<!ing)\b(?<!(the|a|an|their|his|her|our|this|that|these|those))\s/gi, 'toV', 'instead of + V-ing.'],
     [/\bby [a-z]+(?<!ing)\s(?=(the|a|an|their|more|new|online|public)\b)/gi, 'toV', 'by + V-ing (bằng cách làm gì).'],
     [/\bbecause of (he|she|they|we|it|people|students|this|there|many|most|some)\s+\w+/gi, 'because', 'Because of + danh từ/V-ing; nếu sau đó là mệnh đề (S + V) hãy dùng because.'],
     [/\bdespite (he|she|they|we|it|people|students|there|many)\s+\w+/gi, 'because', 'Despite + danh từ/V-ing; với mệnh đề dùng although.'],
     [/\baccess to (?=\w)/gi, null, null],
     [/\b(to|can|could|may|should|must|will|they|people|students|we|you|users) access to\b/gi, 'prep', 'access (động từ) + tân ngữ, không có “to”.'],
     [/\bmany (knowledge|information|advice|money|research|equipment|furniture|evidence|homework|traffic|pollution|time)\b/gi, 'article', 'Danh từ không đếm được: dùng much / a lot of / a great deal of.'],
     [/(?<![Tt]he\s)\bInternet\b(?!\s+(technology|access|users?|connection|speed|service))/g, 'article', 'Dùng “the Internet”.'],
     [/\b(many|several|a few|these|those|various|numerous|two|three) (student|employee|worker|country|problem|reason|child|teacher|company|job|person|benefit|advantage|disadvantage|solution|skill|way|opportunity)\b/gi, 'article', 'Sau many / several / these… dùng danh từ số nhiều.'],
     [/\b(can|could|should|must|will|may|might) (?!(implement|supplement|complement|comment|document|experiment|augment|mention|function|question|position|finance|balance|enhance|advance|influence|experience|reference|commence)\b)(\w+(ment|tion|ness|ity|ance|ence))\b/gi, 'wordform', 'Sau modal cần động từ, không dùng danh từ (ví dụ improvement → improve).'],
     [/\b(allows?|allowed|enables?|enabled) (\w+) (access|learn|develop|improve|find|save|work|study|use|get|make|have|reduce|spend|communicate|explore|gain|become|understand)\b/gi, 'toV', 'allow / enable + O + to V.'],
     [/\b(be|been|being|is|are|was|were) (introduce|implement|reduce|use|make|give|take|protect|build|provide|share|create|develop|solve|influence|affect|require|encourage|ban|support)\b/gi, 'passive', 'Bị động: be + V3 (introduced, implemented…).'],
     [/\b(very|so|quite|extremely|really) (benefit|success|importance|harm|danger|convenience|stress|health|difference|effect)\b/gi, 'wordform', 'Sau very / so cần tính từ (beneficial, successful, important…).'],
     [/\ba (?=[aeiou]\w)(?!(university|uniform|union|unique|user|useful|usual|european|one))/gi, 'article', '“a” trước nguyên âm → “an”.'],
     [/\b(people|students|they) (is|was)\b/gi, 'sv', 'Chủ ngữ số nhiều → are/were.'],
     [/\b(he|she|it|this|technology|education|the government) (are|were)\b/gi, 'sv', 'Chủ ngữ số ít → is/was.'],
     [/\b(people|students|employees|children) (are|is) (work|study|learn|live|use|spend|go|play)\b/gi, 'tense', 'Không dùng to be + V nguyên mẫu: “People work…” hoặc “People are working…”.']
    ].forEach(([r, code, msg]) => { if (!code) return; const g = re(r); while ((m = g.exec(text))) push(code, msg, m[0], m.index); });
    // Dấu hiệu hiện tại hoàn thành nhưng dùng quá khứ đơn
    let pos = 0;
    Text.sentences(text).forEach(sen => {
      const at = text.indexOf(sen, pos); pos = at < 0 ? pos : at + sen.length;
      const mk = sen.match(/\b(in recent years|in recent decades|recently|since \d{4}|so far|over the (past|last) (few )?(years|decades))\b/i);
      if (mk && !/\b(has|have|had)\b/i.test(sen)) { const v = sen.match(/\b(\w{3,}ed)\b/); if (v && !/\b(is|are|was|were|be|been)\s+\w+ed\b/i.test(sen)) push('tense', `“${mk[0]}” → dùng hiện tại hoàn thành (have/has + V3) thay cho “${v[1]}”.`, v[1], Math.max(0, at) + sen.indexOf(v[1])); }
    });
    Grammar.INFORMAL.forEach(([r, msg]) => { const g = re(r); while ((m = g.exec(text))) push('informal', msg, m[0], m.index); });
    return out.sort((a, b) => a.index - b.index);
  },
  /** Gợi ý ngữ pháp có trong một câu (dùng cho nút Giải thích). */
  hints(en) {
    const h = [];
    const t = ' ' + en + ' ';
    if (/\b(can|could|may|might|should|must|will)\s+(not\s+)?\w+/i.test(t)) h.push('Modal (can/should/must/may/will) + V nguyên mẫu – không thêm to, s/es, ed (E3.5).');
    if (/\b(help|helps|allow|allows|enable|enables|encourage|encourages)\s+\w+(\s+\w+)?\s+(to\s+)?\w+/i.test(t)) h.push('help + O + (to) V; allow / enable / encourage + O + to V (E3.6).');
    if (/\bspend\w*\s+(\w+\s+)?time\s+\w+ing/i.test(t) || /difficulty\s+\w+ing/i.test(t) || /instead of\s+\w+ing/i.test(t)) h.push('spend time / have difficulty / instead of + V-ing (E3.6).');
    if (/\bby\s+\w+ing\b/i.test(t)) h.push('by + V-ing = bằng cách (E2).');
    if (/\bto\s+(\w+)\b/i.test(t) && /\b(in order )?to\s+(reduce|improve|find|save|protect|develop|support|achieve|help|learn|earn)/i.test(t)) h.push('to + V = để (chỉ mục đích) (E2).');
    if (/\bbecause of|due to\b/i.test(t)) h.push('Because of / due to + N hoặc V-ing (E4).');
    else if (/\bbecause\b/i.test(t)) h.push('Because + S + V (mệnh đề) (E4).');
    if (/\b(although|despite)\b/i.test(t)) h.push('Although + mệnh đề; despite + N / V-ing (E4).');
    if (/\b(is|are|was|were|be|been)\s+\w+ed\b/i.test(t)) h.push('Câu bị động: be + V3 (E4).');
    if (/\b(has|have)\s+(been\s+)?\w+(ed|en)\b/i.test(t)) h.push('Hiện tại hoàn thành: have/has + V3 – mô tả thay đổi đến hiện tại (E3.2).');
    if (/^\s*if\b/i.test(en)) h.push('Điều kiện loại 1: If + hiện tại đơn, S + will/can + V (E4).');
    if (/\b(who|which|that|where|whose)\b/i.test(t)) h.push('Mệnh đề quan hệ: who (người), which (vật), that, where, whose (E4).');
    if (/\b(more|less)\s+\w+\s+than\b|\b\w+er than\b/i.test(t)) h.push('So sánh hơn: more/less + Adj + than; Adj-er + than (E4).');
    if (/\b(lead to|leads to|result in|results in)\b/i.test(t)) h.push('Lead to / result in + N hoặc V-ing (E4).');
    if (/^(Therefore|As a result|Consequently|Because of this|In the end|Put another way),/i.test(en.trim())) h.push('Therefore / Because of this / In the end + dấu phẩy + S + V khi đứng đầu câu (E4).');
    return h;
  },

  /* ---------------- tiện ích so sánh ---------------- */
  canon(s) { return Text.norm(s).replace(/\s+/g, ' ').replace(/\.$/, ''); },
  match(input, answers) {
    const c = Grammar.canon(input);
    let best = 0, bestA = answers[0];
    answers.forEach(a => { const v = c === Grammar.canon(a) ? 1 : Text.similar(c, a); if (v > best) { best = v; bestA = a; } });
    return { ok: best === 1, near: best >= 0.9 && best < 1, best, answer: bestA };
  },
  /** Khác biệt theo từ (LCS) giữa câu người học và đáp án. */
  diff(a, b) {
    const x = String(a).split(/\s+/).filter(Boolean), y = String(b).split(/\s+/).filter(Boolean);
    const n = x.length, m = y.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    const eq = (p, q) => Text.norm(p) === Text.norm(q);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = eq(x[i], y[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0; const out = [];
    while (i < n && j < m) {
      if (eq(x[i], y[j])) { out.push(esc(y[j])); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push(`<del>${esc(x[i++])}</del>`);
      else out.push(`<ins>${esc(y[j++])}</ins>`);
    }
    while (i < n) out.push(`<del>${esc(x[i++])}</del>`);
    while (j < m) out.push(`<ins>${esc(y[j++])}</ins>`);
    return `<span class="diff en" style="font-size:16px">${out.join(' ')}</span>`;
  },
  record(kind, d, ok) {
    Store.state.grammar.push({ kind, code: d.code, q: d.q, ok, date: Date.now() });
    if (!ok) Store.addMistake(d.code === 'order' ? 'wordform' : d.code);
    Store.touch('grammar');
  },

  /* ---------------- giao diện ---------------- */
  render(root, param) {
    if (Grammar.TABS.some(t => t[0] === param)) Grammar.tab = param;
    const g = Store.state.grammar;
    const right = g.filter(x => x.ok).length;
    root.innerHTML = `<h1>Ngữ pháp & Paraphrase</h1>
      <p class="lead">Bài tập lấy từ Phần E (bảng “Lỗi thường gặp”, công thức E2–E4) và Phần D (paraphrase). Mỗi đáp án có giải thích tiếng Việt. Đã làm ${g.length} câu, đúng ${right}.</p>
      <div class="chips" role="tablist">${Grammar.TABS.map(([k, l]) => `<button type="button" class="chip" data-t="${k}" aria-pressed="${Grammar.tab === k}">${l}</button>`).join('')}</div>
      <div id="gBody" style="margin-top:18px"></div>`;
    root.querySelector('.chips').onclick = e => { const b = e.target.closest('[data-t]'); if (b) Router.go('grammar', b.dataset.t); };
    const body = $('#gBody');
    if (Grammar.tab === 'para') return Grammar.renderPara(body);
    if (Grammar.tab === 'scan') return Grammar.renderScan(body);
    Grammar.renderDrills(body, Grammar.tab);
  },
  renderDrills(body, kind) {
    const all = D.grammarDrills.filter(d => d.kind === kind);
    const codes = [...new Set(all.map(d => d.code))];
    const focus = Grammar.focus && codes.includes(Grammar.focus) ? Grammar.focus : '';
    const list = shuffle(all.filter(d => !focus || d.code === focus)).slice(0, 8);
    const intro = { fix: 'Mỗi câu có một lỗi. Gõ lại câu đúng.', fill: 'Chọn từ đúng cho chỗ trống.', build: 'Bấm các cụm theo đúng thứ tự để tạo câu.', voice: 'Viết lại câu ở dạng bị động, giữ nguyên thì và modal.' }[kind];
    body.innerHTML = `<div class="row"><span class="muted">${intro}</span><label class="f" style="margin-left:auto">Chủ đề<select id="gFocus"><option value="">Tất cả (${all.length} câu)</option>${codes.map(c => `<option value="${c}" ${c === focus ? 'selected' : ''}>${esc(Grammar.CODE_VI[c] || c)}</option>`).join('')}</select></label><button class="btn sm" id="gNew">Lượt mới</button></div>
      <div id="gList">${list.map((d, i) => Grammar.drillHTML(d, i)).join('')}</div><div id="gSum"></div>`;
    $('#gFocus').onchange = () => { Grammar.focus = $('#gFocus').value; Grammar.renderDrills(body, kind); };
    $('#gNew').onclick = () => Grammar.renderDrills(body, kind);
    let done = 0, ok = 0;
    const finish = (qEl, d, res, given) => {
      if (qEl.dataset.done) return; qEl.dataset.done = 1; done++; if (res.ok) ok++;
      const showDiff = (kind === 'fix' || kind === 'voice' || kind === 'build') && !res.ok && given;
      $('.out', qEl).innerHTML = `<div class="fb ${res.ok ? 'ok' : 'bad'}">${res.ok ? '✓ Đúng' : res.near ? '≈ Gần đúng (kiểm tra chính tả / dấu câu)' : '✗ Chưa đúng'}
        <span class="why">Đáp án: <b class="en lk" style="font-size:16px">${esc(d.a[0])}</b>${d.a.length > 1 ? ` <span class="small muted">(cũng đúng: ${d.a.slice(1).map(esc).join(' | ')})</span>` : ''}
        ${showDiff ? `<br>So với câu của bạn: ${Grammar.diff(given, res.answer)}` : ''}
        <br>${esc(d.vi)}${d.tr ? `<br><span class="muted">Nghĩa: ${esc(d.tr)}</span>` : ''} <span class="tag ${d.src === 'bổ sung' ? 'sup' : ''}">${d.src === 'bổ sung' ? 'câu bổ sung' : 'Phần ' + esc(d.src)}</span>
        <button type="button" class="tb" data-explain="${esc(d.a[0])}">Giải thích</button></span></div>`;
      Grammar.record(kind, d, res.ok || res.near);
      if (done === list.length) $('#gSum').innerHTML = `<div class="notice ${ok === done ? 'ok' : 'info'}"><b>Kết quả: ${ok}/${done}</b> · <button class="btn sm" id="gAgain">Làm lượt mới</button></div>`, $('#gAgain').onclick = () => Grammar.renderDrills(body, kind);
    };
    $$('#gList .q').forEach(qEl => {
      const d = list[+qEl.dataset.i];
      if (kind === 'fill') {
        qEl.querySelectorAll('.opt').forEach(o => o.onclick = () => {
          if (qEl.dataset.done) return;
          const okk = d.a.includes(o.dataset.v);
          qEl.querySelectorAll('.opt').forEach(x => { if (d.a.includes(x.dataset.v)) x.classList.add('right'); });
          if (!okk) o.classList.add('wrong');
          finish(qEl, Object.assign({}, d, { a: [d.q.replace('___', d.a[0])].concat(d.a.slice(1).map(x => d.q.replace('___', x))) }), { ok: okk });
        });
      } else if (kind === 'build') {
        const chosen = [];
        const area = $('.built', qEl);
        qEl.querySelectorAll('.wbank button').forEach(b => b.onclick = () => { if (qEl.dataset.done) return; chosen.push(b.textContent); b.disabled = true; area.textContent = chosen.join(' '); });
        $('[data-undo]', qEl).onclick = () => { if (qEl.dataset.done || !chosen.length) return; const last = chosen.pop(); const b = [...qEl.querySelectorAll('.wbank button')].reverse().find(x => x.disabled && x.textContent === last); if (b) b.disabled = false; area.textContent = chosen.join(' '); };
        $('[data-chk]', qEl).onclick = () => {
          if (!chosen.length) return;
          let s = chosen.join(' '); s = s.charAt(0).toUpperCase() + s.slice(1); if (!/[.!?]$/.test(s)) s += '.';
          finish(qEl, d, Grammar.match(s, d.a), s);
        };
      } else {
        const inp = $('input', qEl);
        const go = () => { if (!inp.value.trim()) return; finish(qEl, d, Grammar.match(inp.value, d.a), inp.value.trim()); };
        $('[data-chk]', qEl).onclick = go;
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
      }
    });
  },
  drillHTML(d, i) {
    const head = `<b>Câu ${i + 1}.</b> <span class="tag">${esc(Grammar.CODE_VI[d.code] || d.code)}</span>`;
    if (d.kind === 'fill') return `<div class="q" data-i="${i}">${head}<p class="en lk" style="font-size:18px">${esc(d.q).replace('___', '<span class="ph">_____</span>')}</p>
      <div class="opts" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">${shuffle(d.opts).map(o => `<button type="button" class="opt" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="out"></div></div>`;
    if (d.kind === 'build') return `<div class="q" data-i="${i}">${head}<div class="wbank">${shuffle(d.q.split(' / ')).map(w => `<button type="button">${esc(w)}</button>`).join('')}</div>
      <p class="en built" style="font-size:18px;min-height:1.6em;border-bottom:1px dashed var(--line)" aria-live="polite"></p>
      <div class="row"><button class="btn sm" data-undo>↶ Bỏ cụm cuối</button><button class="btn sm pri" data-chk>Kiểm tra</button></div><div class="out"></div></div>`;
    const label = d.kind === 'voice' ? 'Viết lại ở dạng bị động:' : 'Câu sai:';
    return `<div class="q" data-i="${i}">${head}<p><span class="muted">${label}</span> <span class="en lk" style="font-size:18px">${esc(d.q)}</span></p>
      <div class="answer-in" style="max-width:none"><input class="drill-in" autocomplete="off" spellcheck="false" aria-label="Câu trả lời"><button class="btn pri" data-chk>Kiểm tra</button></div><div class="out"></div></div>`;
  },

  /* ---------------- Paraphrase ---------------- */
  paraItems() {
    const items = D.paraphraseItems.map((x, i) => ({ id: 'D' + i, src: x.src, sample: x.sample, method: x.method, from: 'Phần ' + x.from }));
    D.questions.forEach(q => items.push({ id: q.id, src: q.prompt[0], sample: q.paraphrase, method: 'Paraphrase mở bài', from: 'Đề ' + q.id }));
    D.paraphrase.structures.forEach((s, i) => { if (!items.some(x => x.src === s.src)) items.push({ id: 'S' + i, src: s.src, sample: s.para, method: s.group, from: 'Phần D2' }); });
    return items;
  },
  /** Kiểm tra paraphrase theo quy tắc của Phần D. */
  checkPara(src, para) {
    const res = { checks: [], score: 0 };
    const add = (ok, msg, why) => res.checks.push({ ok, msg, why });
    const run = Text.longestCommonRun(para, src);
    const srcN = Text.words(src).length;
    const runRatio = srcN ? run.run / srcN : 0;
    add(runRatio <= 0.5, `Chuỗi từ chép liên tiếp dài nhất: ${run.run}/${srcN} từ của câu gốc (${Math.round(runRatio * 100)}%).`, 'Không chép nguyên hơn 50% câu gốc liên tiếp (Phần D).');
    // đổi cấu trúc
    const sL = src.toLowerCase(), pL = para.toLowerCase();
    const structs = [];
    if (/^it is (widely |generally |commonly )?(believed|argued|thought|accepted)/.test(pL)) structs.push('It is widely believed that…');
    if (/opinions are divided|views differ|there are (differing|different) (views|opinions)/.test(pL)) structs.push('Opinions are divided over whether…');
    if (/an increasing number of|a growing number of|the number of .* (has|is) (increas|grow|ris)/.test(pL)) structs.push('An increasing number of…');
    if (/\b(is|are|was|were|be|been|being)\s+\w+(ed|en)\b/.test(pL) && !/\b(is|are|was|were|be|been)\s+\w+(ed|en)\b/.test(sL)) structs.push('Chủ động → bị động');
    if (/\b(is|are|was|were|be|been)\s+\w+(ed|en)\b/.test(sL) && !/\b(is|are|was|were|be|been)\s+\w+(ed|en)\b/.test(pL)) structs.push('Bị động → chủ động');
    const first = s => (Text.words(s)[0] || '');
    if (first(src) !== first(para) && /^(by|in|as|with|despite|although|because|due|when|since|for|through|over|nowadays|these days)\b/.test(pL)) structs.push('Đổi thứ tự (đưa trạng ngữ/mệnh đề lên đầu)');
    if (/\b(result(s)? from|result(s)? in|lead(s)? to|play(s)? an? (important|significant|crucial|key|vital) role|it is necessary for|rather than|despite|less \w+ than)\b/.test(pL) && !/\b(result(s)? from|result(s)? in|lead(s)? to|plays? an? (important|significant) role|it is necessary for|rather than|despite|less \w+ than)\b/.test(sL)) structs.push('Cấu trúc D2 (cause/effect, role, necessity, contrast, comparison)');
    // từ đồng nghĩa: dùng ngân hàng D3, D4 + "từ của câu gốc bị thay"
    const syns = [];
    D.paraphrase.synonyms.forEach(s => { const o = s.en.toLowerCase(), a = s.alt.toLowerCase(); if (new RegExp('\\b' + o.split(' ')[0]).test(sL) && pL.includes(a.split(/[ /]/)[0])) syns.push(s.en + ' → ' + s.alt); });
    D.paraphrase.phrases.forEach(s => { const o = s.en.toLowerCase(), a = s.alt.toLowerCase().split(' / ')[0]; if (sL.includes(o) && pL.includes(a)) syns.push(s.en + ' → ' + s.alt); });
    const srcC = new Set(Text.content(src)), paraC = Text.content(para);
    const replaced = [...srcC].filter(w => !paraC.some(p => p === w || Text.lemmas(p).includes(w) || Text.lemmas(w).includes(p)));
    const changed = srcC.size ? replaced.length / srcC.size : 0;
    add(structs.length > 0 || syns.length > 0 || changed >= 0.3,
      structs.length || syns.length ? `Đã thay đổi: ${structs.concat(syns).join('; ')}.` : changed >= 0.3 ? `Đã thay ${replaced.length}/${srcC.size} từ nội dung của câu gốc (${replaced.slice(0, 6).join(', ')}…).` : 'Chưa thấy đổi cấu trúc hay dùng từ đồng nghĩa.',
      'Paraphrase phải đổi cấu trúc (D2) hoặc dùng từ đồng nghĩa (D3, D4) – tốt nhất là cả hai.');
    // giữ ý: từ nội dung còn lại
    const kept = srcC.size ? 1 - changed : 1;
    add(kept >= 0.3 || syns.length >= 2, kept < 0.3 ? 'Đổi quá nhiều – kiểm tra xem còn giữ nguyên ý của câu gốc không.' : 'Vẫn giữ các từ khóa chủ đề của câu gốc.', 'Giữ đúng chủ thể, phạm vi và ý chính (Checklist Phần D).');
    // lượng từ, modal, phủ định
    const q = w => new RegExp('\\b' + w + '\\b');
    const warn = [];
    [['some', 'many|most|all'], ['many', 'all|most'], ['most', 'all|some'], ['all', 'some|many|most']].forEach(([a, b]) => { if (q(a).test(sL) && !q(a).test(pL) && new RegExp('\\b(' + b + ')\\b').test(pL)) warn.push(`Đổi “${a}” thành mức khác – làm sai mức độ.`); });
    ['should', 'must', 'can', 'may', 'not', 'never', 'no longer'].forEach(w => { if (q(w).test(sL) && !q(w).test(pL) && !(w === 'not' && /\bno\b|n't|without|instead/.test(pL))) warn.push(`Câu gốc có “${w}” – kiểm tra đã giữ nghĩa này chưa.`); });
    add(!warn.length, warn.length ? warn.join(' ') : 'Giữ đúng lượng từ, modal và phủ định.', 'Some ≠ many ≠ most; should ≠ must ≠ can (D “Không nhầm”).');
    // ngữ pháp cơ bản
    const errs = Grammar.scan(para);
    add(!errs.length, errs.length ? 'Có thể có lỗi: ' + errs.map(e => e.msg).join(' ') : 'Không thấy lỗi ngữ pháp cơ bản.', 'Phần E.');
    add(Text.count(para) >= srcN * 0.6, Text.count(para) < srcN * 0.6 ? 'Câu viết lại ngắn hơn nhiều – có thể mất ý.' : 'Độ dài tương đương câu gốc.', '');
    res.score = res.checks.filter(c => c.ok).length;
    res.structs = structs; res.syns = syns; res.runRatio = runRatio;
    return res;
  },
  /** Gợi ý cách paraphrase theo 4 cách / 10 cấu trúc cho một câu gốc. */
  suggest(src) {
    const s = src.toLowerCase(), out = [];
    const syn = D.paraphrase.synonyms.filter(x => new RegExp('\\b' + x.en.toLowerCase().split(' ')[0] + '\\b').test(s));
    const ph = D.paraphrase.phrases.filter(x => s.includes(x.en.toLowerCase()));
    if (syn.length || ph.length) out.push(['1. Synonyms (D3, D4)', ph.map(x => `${x.en} → ${x.alt}`).concat(syn.map(x => `${x.en} → ${x.alt} (${x.vi})`)).join('; ')]);
    const st = [];
    if (/\b(many|most|some) people (believe|think|argue|say)/.test(s)) st.push('Many people believe that… → It is widely believed that… (D2.1)');
    if (/while others|whereas others|others (believe|think|argue)/.test(s)) st.push('Some… while others… → Opinions are divided over whether… (D2.2)');
    if (/more and more/.test(s)) st.push('More and more + N → An increasing number of + N (D2.3)');
    if (/^it is (important|necessary|essential) to/.test(s)) st.push('It is important to V → V-ing … is important (D2.4)');
    if (/\b(cause|causes|caused)\b/.test(s)) st.push('A causes B → B results from A (D2.5)');
    if (/\bprefer\b/.test(s)) st.push('prefer V-ing to V-ing → prefer to V rather than V (D2.6)');
    if (/more \w+ than/.test(s)) st.push('A is more … than B → B is less … than A (D2.7)');
    if (/\balthough\b/.test(s)) st.push('Although + clause → Despite + N (D2.8)');
    if (/\bneed(s)? to\b/.test(s)) st.push('S need to V → It is necessary for S to V (D2.9)');
    if (/\bis important for\b/.test(s)) st.push('A is important for B → A plays an important role in B (D2.10)');
    if (st.length) out.push(['2. Sentence structure (D2)', st.join('; ')]);
    if (/\b(\w+s|\w+ed)\s+(the|their|many|local|students'?|people'?s?)\b/.test(s) && !/\b(is|are|was|were|been)\s+\w+ed\b/.test(s)) out.push(['3. Active → Passive', 'Đưa tân ngữ lên làm chủ ngữ: O + be + V3 (+ by S), giữ nguyên thì.']);
    if (/\b(by|because|when|if|in|to)\s+\w+/.test(s) && !/^(by|because|when|if|in)\b/.test(s)) out.push(['4. Word order', 'Đưa cụm “by V-ing / because… / in + nơi chốn” lên đầu câu, thêm dấu phẩy.']);
    if (!out.length) out.push(['Gợi ý chung', 'Thử đổi chủ ngữ (người → sự việc), đổi động từ thành danh từ, hoặc dùng bị động.']);
    return out;
  },
  renderPara(body) {
    const items = Grammar.paraItems();
    const cur = Grammar.paraCur || items[0];
    body.innerHTML = `<div class="row"><label class="f" style="flex:1;min-width:260px">Câu gốc<select id="pSel">${items.map(x => `<option value="${x.id}" ${x.id === cur.id ? 'selected' : ''}>${esc(x.from)} · ${esc(x.src.slice(0, 70))}${x.src.length > 70 ? '…' : ''}</option>`).join('')}<option value="__own" ${cur.id === '__own' ? 'selected' : ''}>✎ Câu của tôi…</option></select></label><button class="btn" id="pRand">Ngẫu nhiên</button></div>
      <section class="panel" style="margin-top:12px"><div class="small muted">Câu gốc (${esc(cur.from || 'của bạn')})</div>
        ${cur.id === '__own' ? `<textarea id="pOwn" rows="2" placeholder="Dán câu tiếng Anh cần paraphrase">${esc(cur.src || '')}</textarea>` : `<p class="en lk" style="font-size:18px;margin:6px 0">${esc(cur.src)}</p>`}
        <label class="f" style="margin-top:10px">Câu viết lại của bạn<textarea id="pIn" rows="3" spellcheck="false" placeholder="Viết lại bằng từ đồng nghĩa và/hoặc đổi cấu trúc…">${esc((Store.state.paraDraft || {})[cur.id] || '')}</textarea></label>
        <div class="row"><button class="btn pri" id="pChk">Kiểm tra theo quy tắc</button><button class="btn" id="pSug">Gợi ý cách viết</button>${AI.available() ? '<button class="btn" id="pAI">✨ Chấm sâu bằng AI</button>' : ''}</div>
        <div id="pOut" style="margin-top:12px"></div></section>
      <details class="box" style="margin-top:16px"><summary>4 cách paraphrase (D1) & 10 cấu trúc (D2)</summary>
        <div class="scroll"><table><thead><tr><th>Cách</th><th>Câu gốc</th><th>Viết lại</th></tr></thead><tbody>${D.paraphrase.methods.map(m => `<tr><td><b>${esc(m.method)}</b><div class="small muted">${esc(m.how)}</div></td><td class="lk">${esc(m.src)}</td><td class="lk">${esc(m.para)}</td></tr>`).join('')}
        ${D.paraphrase.structures.map(m => `<tr><td><b>${esc(m.group)}</b><div class="small muted">${esc(m.note || '')}</div></td><td class="lk">${esc(m.src)}</td><td class="lk">${esc(m.para)}</td></tr>`).join('')}</tbody></table></div>
        <h4>Tự kiểm tra</h4><ul>${D.paraphrase.selfCheck.map(x => `<li>${esc(x.replace(/^☐\s*/, ''))}</li>`).join('')}</ul></details>`;
    const getSrc = () => cur.id === '__own' ? ($('#pOwn').value || '').trim() : cur.src;
    $('#pSel').onchange = () => { const v = $('#pSel').value; Grammar.paraCur = v === '__own' ? { id: '__own', src: '', from: '' } : items.find(x => x.id === v); Grammar.renderPara(body); };
    $('#pRand').onclick = () => { Grammar.paraCur = pick(items.filter(x => x.id !== cur.id), 1)[0]; Grammar.renderPara(body); };
    $('#pIn').oninput = () => { (Store.state.paraDraft || (Store.state.paraDraft = {}))[cur.id] = $('#pIn').value; Store.save(); };
    $('#pSug').onclick = () => { const s = getSrc(); if (!s) return; $('#pOut').innerHTML = `<div class="notice info"><b>Gợi ý theo Phần D</b><ul>${Grammar.suggest(s).map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join('')}</ul></div>`; };
    $('#pChk').onclick = () => {
      const s = getSrc(), p = $('#pIn').value.trim(); if (!s || !p) { UI.toast('Cần có câu gốc và câu viết lại.'); return; }
      const r = Grammar.checkPara(s, p);
      const pass = r.checks[0].ok && r.checks[1].ok;
      $('#pOut').innerHTML = `<div class="notice ${pass ? 'ok' : 'bad'}"><b>${pass ? 'Đạt yêu cầu paraphrase' : 'Chưa đạt'}</b> · ${r.score}/${r.checks.length} tiêu chí</div>
        ${r.checks.map(c => `<div class="fb ${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '✗'} ${esc(c.msg)}${c.why ? `<span class="why small">${esc(c.why)}</span>` : ''}</div>`).join('')}
        <p style="margin-top:10px">Phần trùng với câu gốc: ${Grammar.diff(s, p)}</p>
        ${cur.sample ? `<details class="box"><summary>Xem câu mẫu trong file (${esc(cur.from)})</summary><p class="en lk" style="font-size:17px">${esc(cur.sample)}</p><p class="small muted">${esc(cur.method)}</p></details>` : ''}
        ${!pass ? `<div class="notice info"><b>Gợi ý</b><ul>${Grammar.suggest(s).map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join('')}</ul></div>` : ''}`;
      Store.state.paraphrase.push({ src: s, para: p, ok: pass, score: r.score, date: Date.now() });
      if (!pass) Store.addMistake('paraphrase');
      Store.touch('paraphrase');
    };
    const ai = $('#pAI');
    if (ai) ai.onclick = async () => {
      const s = getSrc(), p = $('#pIn').value.trim(); if (!s || !p) { UI.toast('Cần có câu gốc và câu viết lại.'); return; }
      ai.disabled = true; const out = document.createElement('div'); out.className = 'sunk'; out.style.marginTop = '10px'; out.textContent = 'Đang gửi 2 câu này cho AI…'; $('#pOut').appendChild(out);
      try {
        const schema = { type: 'object', additionalProperties: false, required: ['meaning_kept', 'changed_enough', 'grammar_ok', 'band', 'comments', 'better_versions'], properties: {
          meaning_kept: { type: 'boolean' }, changed_enough: { type: 'boolean' }, grammar_ok: { type: 'boolean' }, band: { type: 'number' },
          comments: { type: 'string' }, better_versions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['en', 'method'], properties: { en: { type: 'string' }, method: { type: 'string' } } } } } };
        const r = await AI.json(`Chấm câu paraphrase của sinh viên theo quy tắc môn ENW493c: giữ nguyên nghĩa (chủ thể, mức độ, modal, phủ định), không chép quá 50% câu gốc liên tiếp, có đổi cấu trúc hoặc từ đồng nghĩa, đúng ngữ pháp. band là điểm 0–9. comments: nhận xét tiếng Việt ngắn gọn, chỉ rõ lỗi. better_versions: 2–3 cách viết hay hơn, mỗi cách ghi phương pháp (Synonyms / Sentence structure / Active-Passive / Word order).\n\nCâu gốc: "${s}"\nCâu viết lại: "${p}"`, schema, { maxTokens: 2000 });
        out.innerHTML = `<b>AI nhận xét (ước lượng ${esc(r.band)}/9)</b> <span class="tag ${r.meaning_kept ? 'ok' : 'bad'}">giữ nghĩa</span> <span class="tag ${r.changed_enough ? 'ok' : 'bad'}">đổi đủ</span> <span class="tag ${r.grammar_ok ? 'ok' : 'bad'}">ngữ pháp</span><p>${esc(r.comments)}</p><ul>${r.better_versions.map(v => `<li><span class="en lk">${esc(v.en)}</span> <span class="small muted">(${esc(v.method)})</span></li>`).join('')}</ul>`;
      } catch (e) { out.textContent = AI.errMsg(e); }
      ai.disabled = false;
    };
  },

  /* ---------------- dò lỗi câu tự viết ---------------- */
  renderScan(body) {
    body.innerHTML = `<p class="muted">Dán câu hoặc đoạn bạn viết. App dò các lỗi hay gặp trong Phần E (chủ ngữ – động từ, modal, to V / V-ing, because / because of, mạo từ, từ thân mật). Không gửi đi đâu.</p>
      <textarea id="sIn" rows="6" spellcheck="false" placeholder="Technology help students to access to information. People can develops skills by use the Internet.">${esc(Store.state.scanDraft || '')}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn pri" id="sGo">Dò lỗi</button></div><div id="sOut" style="margin-top:12px"></div>`;
    $('#sIn').oninput = () => { Store.state.scanDraft = $('#sIn').value; Store.save(); };
    $('#sGo').onclick = () => {
      const t = $('#sIn').value; const errs = Grammar.scan(t);
      let html = '', last = 0;
      errs.forEach(e => { if (e.index < last) return; html += esc(t.slice(last, e.index)) + `<mark class="hl-err" title="${esc(e.msg)}">${esc(e.text)}</mark>`; last = e.index + e.text.length; });
      html += esc(t.slice(last));
      $('#sOut').innerHTML = `<div class="sunk en" style="white-space:pre-wrap;font-size:17px">${html}</div>
        ${errs.length ? `<ul>${errs.map(e => `<li><b>${esc(e.text)}</b>: ${esc(e.msg)} <span class="tag">${esc(Home.mistakeName(e.code))}</span></li>`).join('')}</ul>` : '<div class="notice ok">Không thấy lỗi cơ bản nào. (App chỉ dò được lỗi theo mẫu – vẫn nên tự đọc lại.)</div>'}
        <p class="small muted">Các câu: ${Text.sentences(t).map(s => `<button type="button" class="tb" data-explain="${esc(s)}">${esc(s.slice(0, 40))}…</button>`).join(' ')}</p>`;
    };
  }
};
Views.grammar = { render: Grammar.render };
