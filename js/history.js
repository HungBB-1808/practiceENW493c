/* =====================================================================
   history.js – Lịch sử & phân tích: bài đã viết, điểm theo thời gian
   (checklist và 4 tiêu chí AI), tỉ lệ đạt từng mục checklist, lỗi hay
   mắc kèm nút luyện lại, hoạt động 14 ngày gần nhất.
   ===================================================================== */
'use strict';
const History = {
  /** Mã lỗi → trang luyện lại. */
  RETRAIN: {
    sv: ['grammar', 'fix', 'sv'], modal: ['grammar', 'fix', 'modal'], toV: ['grammar', 'fill', 'toV'], because: ['grammar', 'fill', 'because'], tense: ['grammar', 'fill', 'tense'],
    passive: ['grammar', 'voice', ''], article: ['grammar', 'fix', 'article'], wordform: ['grammar', 'fix', 'wordform'], prep: ['grammar', 'fix', 'prep'], informal: ['vocab', 'review', 'formal'],
    repeat: ['vocab', 'review', 'synonyms'], long: ['grammar', 'scan', ''], copy: ['grammar', 'para', ''], paraphrase: ['grammar', 'para', ''], thesis: ['templates', '', ''], peer: ['ideas', '', ''],
    result: ['ideas', '', ''], sameAspect: ['ideas', '', ''], opinion: ['templates', '', ''], structure: ['identify', '', ''], identify: ['identify', '', ''], words: ['write', '', ''], paras: ['write', '', ''],
    newidea: ['templates', '', ''], placeholder: ['write', '', ''], errors: ['grammar', 'scan', '']
  },
  retrain(code) {
    const r = History.RETRAIN[code] || ['grammar', 'scan', ''];
    if (r[0] === 'grammar' && r[2]) Grammar.focus = r[2];
    if (r[0] === 'vocab' && r[2]) { const s = Vocab.prefs(); s.vocabDecks = [r[2]]; Store.save(); }
    Router.go(r[0], r[1]);
  },
  /** Biểu đồ đường SVG đơn giản. series: [{name, color, pts:[[x,y]]}] với y trong [0,yMax]. */
  lineChart(series, yMax, labels, title) {
    const W = 360, H = 220, L = 30, R = 12, T = 14, B = 28;
    const n = Math.max(2, labels.length);
    const X = i => L + (W - L - R) * (n === 1 ? 0.5 : i / (n - 1)), Y = v => T + (H - T - B) * (1 - v / yMax);
    const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${Y(f * yMax)}" y2="${Y(f * yMax)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${Y(f * yMax) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${Math.round(f * yMax * 10) / 10}</text>`).join('');
    const xl = labels.map((l, i) => (labels.length <= 8 || i % Math.ceil(labels.length / 8) === 0) ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--muted)">${esc(l)}</text>` : '').join('');
    const lines = series.map(s => {
      const pts = s.pts.filter(p => p[1] != null);
      return `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" points="${pts.map(([i, v]) => X(i) + ',' + Y(v)).join(' ')}"/>` +
        pts.map(([i, v]) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${s.color}"><title>${esc(s.name)}: ${v}</title></circle>`).join('');
    }).join('');
    const legend = series.length > 1 ? `<div class="row small" style="gap:14px">${series.map(s => `<span><i style="display:inline-block;width:12px;height:3px;background:${s.color};vertical-align:middle"></i> ${esc(s.name)}</span>`).join('')}</div>` : '';
    return `<figure style="margin:0"><svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}${xl}${lines}</svg>${legend}</figure>`;
  },
  render(root) {
    const s = Store.state;
    const es = s.essays.slice().sort((a, b) => a.date - b.date);
    const full = es.filter(e => e.mode === 'full');
    const labels = full.map(e => { const d = new Date(e.date); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1); });
    const COLORS = ['var(--navy)', '#2f9e6f', '#c9822b', '#9b59d0'];
    const crit = [['task_response', 'Task Response'], ['coherence_cohesion', 'Coherence'], ['lexical_resource', 'Lexical'], ['grammar', 'Grammar']];
    const aiEs = full.filter(e => e.ai);
    // tỉ lệ đạt từng mục checklist
    const itemStats = {};
    es.forEach(e => e.rule.items.forEach(i => { const x = itemStats[i.id] || (itemStats[i.id] = { got: 0, max: 0 }); x.got += i.pts; x.max += i.max; }));
    const ITEM_VI = { words: 'Số từ', paras: '4 đoạn', lengths: 'Độ dài đoạn', copy: 'Paraphrase mở bài', thesis: 'Thesis', 'peer-body1': 'PEER Body 1', 'peer-body2': 'PEER Body 2', opinion: 'Ý kiến', structure: 'Cấu trúc dạng bài', newidea: 'Kết bài', aspect: 'Khía cạnh khác nhau', errors: 'Lỗi cơ bản', placeholder: 'Chỗ trống', bank: 'Cụm từ ngân hàng' };
    const mist = Object.entries(s.mistakes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    // hoạt động 14 ngày
    const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = todayStr(d); days.push([pad2(d.getDate()), (s.days[k] || {}).n || 0]); }
    const maxDay = Math.max(1, ...days.map(d => d[1]));
    root.innerHTML = `<h1>Lịch sử & tiến bộ</h1>
      <div class="kpis"><div class="kpi"><b>${es.length}</b><span>lần nộp bài (${full.length} bài đầy đủ)</span></div>
        <div class="kpi"><b>${full.length ? Math.round(full.reduce((a, e) => a + e.rule.pct, 0) / full.length) + '%' : '–'}</b><span>checklist trung bình</span></div>
        <div class="kpi"><b>${aiEs.length ? (aiEs.reduce((a, e) => a + e.ai.course, 0) / aiEs.length).toFixed(1) : '–'}</b><span>điểm AI TB (thang ${s.settings.scale.max})</span></div>
        <div class="kpi"><b>${s.grammar.length + s.paraphrase.length}</b><span>câu ngữ pháp / paraphrase đã làm</span></div></div>
      <div class="grid2">
        <section class="panel"><h2 style="margin-top:0">Điểm checklist theo thời gian</h2>${full.length ? History.lineChart([{ name: 'Checklist %', color: COLORS[0], pts: full.map((e, i) => [i, e.rule.pct]) }], 100, labels, 'Điểm checklist theo từng bài') : '<div class="empty">Chưa có bài đầy đủ nào. Viết bài ở mục Luyện viết.</div>'}</section>
        <section class="panel"><h2 style="margin-top:0">4 tiêu chí (AI, 0–9)</h2>${aiEs.length ? History.lineChart(crit.map(([k, n], j) => ({ name: n, color: COLORS[j], pts: full.map((e, i) => [i, e.ai ? e.ai.bands[k] : null]) })), 9, labels, 'Band AI theo từng tiêu chí') : '<div class="empty">Chưa có bài chấm bằng AI.</div>'}</section>
      </div>
      <div class="grid2" style="margin-top:18px">
        <section class="panel"><h2 style="margin-top:0">Tỉ lệ đạt từng mục checklist</h2>${Object.keys(itemStats).length ? Object.entries(itemStats).sort((a, b) => a[1].got / a[1].max - b[1].got / b[1].max).map(([k, v]) => { const pct = v.got / v.max * 100; return `<div class="meter" style="grid-template-columns:9.5em minmax(0,1fr) 3em"><span>${esc(ITEM_VI[k] || k)}</span>${UI.bar(pct, pct >= 80 ? 'ok' : pct < 50 ? 'bad' : 'warn')}<span class="n">${Math.round(pct)}%</span></div>`; }).join('') : '<div class="empty">Chưa có dữ liệu.</div>'}</section>
        <section class="panel"><h2 style="margin-top:0">Lỗi hay mắc</h2>${mist.length ? `<div class="scroll"><table><tbody>${mist.slice(0, 12).map(([c, n]) => `<tr><td>${esc(Home.mistakeName(c))}</td><td><span class="tag bad">${n}</span></td><td><button class="btn sm" data-re="${c}">Luyện lại</button></td></tr>`).join('')}</tbody></table></div>
          <button class="btn sm ghost" id="hClrM">Đặt lại bộ đếm lỗi</button>` : '<div class="empty">Chưa ghi nhận lỗi nào.</div>'}</section>
      </div>
      <section class="panel" style="margin-top:18px"><h2 style="margin-top:0">Hoạt động 14 ngày</h2>
        <div class="boxes" style="grid-template-columns:repeat(14,1fr);height:110px" role="img" aria-label="Số hoạt động học mỗi ngày trong 14 ngày">${days.map(([d, n]) => `<div title="${n} hoạt động"><b>${n || ''}</b><i style="height:${Math.round(n / maxDay * 100)}%"></i>${d}</div>`).join('')}</div>
        <p class="small muted">Chuỗi hiện tại: ${Store.streak()} ngày. Lộ trình mỗi ngày: 10 phút ôn từ – 10 phút ngữ pháp/paraphrase – 20 phút viết (xem Trang chủ).</p></section>
      <h2>Bài đã nộp</h2>
      ${es.length ? `<div class="scroll"><table><thead><tr><th>Ngày</th><th>Đề</th><th>Dạng</th><th>Số từ</th><th>Checklist</th><th>AI</th><th></th></tr></thead><tbody>${es.slice().reverse().map(e => `<tr><td class="small">${fmtDate(e.date)}</td><td>${esc(e.qid.startsWith('Q') ? e.qid : 'Đề của tôi')}${e.mode === 'para' ? ' · ' + esc(Grader.PART_VI[e.part]) : ''}</td><td>${esc(e.type)}</td><td>${e.words}</td><td>${e.rule.pct}%</td><td>${e.ai ? esc(e.ai.course) + '/' + esc(e.ai.scaleMax) : '–'}</td>
        <td class="row" style="gap:4px"><button class="btn sm ghost" data-view="${e.id}">Xem</button><button class="btn sm ghost" data-del="${e.id}" aria-label="Xóa bài này">Xóa</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Chưa có bài nào.</div>'}`;
    root.querySelectorAll('[data-re]').forEach(b => b.onclick = () => History.retrain(b.dataset.re));
    if ($('#hClrM')) $('#hClrM').onclick = async () => { if (await UI.confirm('Đặt lại bộ đếm lỗi hay mắc về 0?', 'Đặt lại')) { s.mistakes = {}; Store.save(); History.render(root); } };
    root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => History.view(s.essays.find(e => e.id === b.dataset.view)));
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await UI.confirm('Xóa bài này khỏi lịch sử?', 'Xóa')) { s.essays = s.essays.filter(e => e.id !== b.dataset.del); Store.save(); History.render(root); } });
  },
  view(e) {
    const r = Grader.rule(e.text, { prompt: e.prompt, typeCode: e.type, target: e.target, mode: e.mode, part: e.part });
    UI.modal('Bài ngày ' + fmtDate(e.date), `<p class="en small">${esc(e.prompt)}</p>
      <div class="sunk en" style="white-space:pre-wrap;font-size:16px">${esc(e.text)}</div>
      <h3>Checklist</h3>${Grader.ruleHTML(r)}${e.ai && e.ai.full ? '<h3>Chấm bằng Claude</h3>' + Grader.aiHTML(e.ai.full) : ''}
      <div class="row"><button class="btn" id="hvCopy">Sao chép bài</button><button class="btn" id="hvAgain">Viết lại đề này</button></div>`, { wide: true });
    $('#hvCopy').onclick = () => UI.copy(e.text);
    $('#hvAgain').onclick = () => { UI.closeModal(); Router.go('write', e.qid); };
  }
};
Views.history = { render: History.render };
