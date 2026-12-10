/* =====================================================================
   home.js – Trang chủ: số liệu tiến độ, lộ trình 30–45 phút mỗi ngày,
   dạng bài còn yếu, xuất/nhập tiến độ nhanh.
   ===================================================================== */
'use strict';
const Home = {
  /** Điểm trung bình theo dạng bài, gộp từ: nhận diện đề, mini-quiz template, chấm bài lớp 1. */
  typeStats() {
    const st = {}; const add = (code, ok, total) => { if (!code) return; const x = st[code] || (st[code] = { ok: 0, total: 0 }); x.ok += ok; x.total += total; };
    Store.state.identify.forEach(r => add(r.correct, r.ok ? 1 : 0, 1));
    Store.state.quiz.forEach(r => add(r.type, r.score, r.total));
    Store.state.essays.forEach(e => e.rule && add(e.type, e.rule.pct / 100 * 3, 3));
    return st;
  },
  avgScore() {
    const es = Store.state.essays.filter(e => e.rule);
    if (!es.length) return null;
    const rule = Math.round(es.reduce((a, e) => a + e.rule.pct, 0) / es.length);
    const ai = es.filter(e => e.ai && e.ai.course != null);
    return { rule, ai: ai.length ? (ai.reduce((a, e) => a + e.ai.course, 0) / ai.length).toFixed(1) : null, n: es.length };
  },
  render(root) {
    const s = Store.state, t = todayStr(), day = s.days[t] || {};
    const plan = s.plan[t] || (s.plan[t] = {});
    const due = Vocab.dueCount();
    const practiced = new Set(s.essays.map(e => e.qid).concat(s.identify.map(r => r.qid)).filter(Boolean)).size;
    const avg = Home.avgScore();
    const steps = [
      ['srs', '10 phút', 'Ôn từ vựng (thẻ đến hạn)', `${due} thẻ đến hạn`, '#vocab-review', (day.srs || 0) >= 10],
      ['gp', '10 phút', 'Ngữ pháp hoặc paraphrase', 'Sửa câu sai, điền chỗ trống, viết lại câu', '#grammar', (day.grammar || 0) + (day.paraphrase || 0) >= 5],
      ['write', '20 phút', 'Viết 1 đoạn thân bài theo PEER (hoặc cả bài nếu có 60 phút)', 'Chấm ngay bằng checklist', '#write', (day.write || 0) > 0]
    ];
    const stats = Home.typeStats();
    const typeRows = D.templates.map(tp => { const x = stats[tp.code]; return { code: tp.code, pct: x && x.total ? x.ok / x.total * 100 : null, n: x ? x.total : 0 }; });
    const weak = typeRows.filter(r => r.pct !== null).sort((a, b) => a.pct - b.pct).slice(0, 2);
    const mist = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 3);
    // bài đang viết dở gần nhất + đề nên viết tiếp
    const drafts = Object.entries(s.drafts).filter(([, d]) => d.text && d.text.trim() && !d.submitted).sort((a, b) => b[1].updated - a[1].updated);
    const last = drafts[0] ? { pid: drafts[0][0].split(':')[0], d: drafts[0][1], para: drafts[0][0].includes(':para-') } : null;
    const lastP = last && getPrompt(last.pid);
    const unwritten = D.questions.find(q => !s.essays.some(e => e.qid === q.id && e.mode === 'full'));
    root.innerHTML = `
      <header class="hero">
        <div><div class="eyebrow">Ôn thi Writing ENW493c</div><h1>${new Date().getHours() < 12 ? 'Chào buổi sáng' : new Date().getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'} 👋</h1>
          <p class="lead">${esc(D.meta.subtitle)}</p></div>
        <div class="hero-cards">
          ${lastP ? `<a class="card go" href="#write-${esc(last.pid)}"><span class="eyebrow">Đang viết dở</span><b>${esc(lastP.q ? lastP.q.id + '. ' + lastP.q.title : 'Đề của tôi')}</b><span class="small muted">${Text.count(last.d.text)} từ${last.para ? ' · luyện một đoạn' : ''} · lưu ${esc(fmtDate(last.d.updated))}</span><span class="go-btn">Viết tiếp →</span></a>`
            : `<a class="card go" href="#write-${esc((unwritten || D.questions[0]).id)}"><span class="eyebrow">Gợi ý viết</span><b>${esc((unwritten || D.questions[0]).id + '. ' + (unwritten || D.questions[0]).title)}</b><span class="small muted">${esc(typeName((unwritten || D.questions[0]).template))} · ${esc((unwritten || D.questions[0]).wordRange.join('–'))} từ</span><span class="go-btn">Bắt đầu viết →</span></a>`}
          <a class="card go" href="#vocab-review"><span class="eyebrow">Từ vựng</span><b>${due} thẻ đến hạn</b><span class="small muted">${Vocab.learnedCount()} từ / cụm đã nhớ</span><span class="go-btn">Ôn ngay →</span></a>
        </div>
      </header>
      <div class="kpis">
        <div class="kpi"><b>${Vocab.learnedCount()}</b><span>từ / cụm đã nhớ (hộp ≥ 2)</span></div>
        <div class="kpi"><b>${practiced}</b><span>đề đã luyện (/${D.questions.length} đề cũ + đề của bạn)</span></div>
        <div class="kpi"><b>${avg ? avg.rule + '%' : '–'}</b><span>điểm checklist TB${avg && avg.ai ? ` · AI: ${avg.ai}/${s.settings.scale.max}` : ''}</span></div>
        <div class="kpi"><b>${Store.streak()}</b><span>ngày học liên tiếp</span></div>
      </div>
      <div class="grid2">
        <section class="card"><h2 style="margin-top:0">Lộ trình hôm nay (30–45 phút)</h2>
          <ol class="plan" style="padding-left:0;list-style:none;margin:0">${steps.map(([k, time, title, sub, href, auto]) => `
            <li style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)">
              <input type="checkbox" data-p="${k}" ${plan[k] || auto ? 'checked' : ''} aria-label="Đánh dấu xong: ${esc(title)}" style="margin-top:5px">
              <div style="flex:1"><b>${esc(title)}</b> <span class="tag">${time}</span><div class="small muted">${esc(sub)}</div></div>
              <a class="btn sm" href="${href}">Bắt đầu</a></li>`).join('')}</ol>
          <p class="small muted">Mục tự đánh dấu khi bạn làm đủ trong ngày; cũng có thể tự tích.</p></section>
        <section class="card"><h2 style="margin-top:0">Dạng bài cần luyện thêm</h2>
          ${weak.length ? `<p>Yếu nhất: ${weak.map(w => `<a href="#templates-${w.code}"><b>${esc(typeName(w.code))}</b></a> (${Math.round(w.pct)}%)`).join(', ')}.</p>` : '<p class="muted">Chưa có dữ liệu. Làm mini-quiz ở Template, bài nhận diện đề hoặc viết một bài để app biết dạng nào bạn còn yếu.</p>'}
          ${typeRows.map(r => `<div class="row" style="gap:8px;margin:6px 0"><span style="width:12em" class="small">${esc(typeName(r.code))}</span><div style="flex:1">${r.pct === null ? '<span class="small muted">chưa luyện</span>' : UI.bar(r.pct, r.pct >= 80 ? 'ok' : r.pct < 50 ? 'bad' : 'warn')}</div></div>`).join('')}
          ${mist.length ? `<h3>Lỗi hay mắc</h3><ul>${mist.map(([c, n]) => `<li>${esc(Home.mistakeName(c))} <span class="tag bad">${n} lần</span></li>`).join('')}</ul><a class="btn sm" href="#history">Xem & luyện lại</a>` : ''}
        </section>
      </div>
      <h2>Đi nhanh</h2>
      <div class="grid3">
        ${[['templates', 'Học template 7 mẫu', 'Mẫu 450–500 và 350–400 từ, chỗ trống bấm để xem điền gì'],
           ['identify', 'Nhận diện đề trong 1 phút', '10 đề đã ra + đề bạn dán vào'],
           ['ideas', 'Tìm ý theo 12 khía cạnh', 'Main idea → Explanation → Example → Result'],
           ['grammar', 'Ngữ pháp & Paraphrase', 'Sửa lỗi hay gặp, viết lại câu theo 4 cách'],
           ['write', 'Viết bài có đồng hồ', 'Đếm từ từng đoạn, chấm checklist ngay'],
           ['docs', 'Tài liệu gốc', 'Phần A, D, E, I của file ôn thi']].map(([h, t, d]) => `<a class="card quick" href="#${h}"><span class="qi">${svg(h)}</span><span><b>${t}</b><span class="small muted">${d}</span></span></a>`).join('')}
      </div>
      <h2>Sao lưu tiến độ</h2>
      <div class="row"><button class="btn" id="hExp">Xuất tiến độ (.json)</button><a class="btn ghost" href="#caidat">Nhập / cài đặt khác</a></div>`;
    root.querySelectorAll('[data-p]').forEach(c => c.onchange = () => { plan[c.dataset.p] = c.checked; Store.save(); });
    $('#hExp').onclick = () => UI.download('enw493c-tien-do-' + todayStr() + '.json', Store.exportJSON(false));
  },
  /** Tên tiếng Việt của mã lỗi (dùng chung với grader/grammar). */
  MISTAKES: {
    sv: 'Chủ ngữ – động từ không hòa hợp', modal: 'Sau modal (can/should…) dùng V nguyên mẫu', article: 'Thiếu / thừa mạo từ', informal: 'Từ thân mật, viết tắt',
    repeat: 'Lặp từ nhiều lần', long: 'Câu quá dài', copy: 'Chép nguyên đề ở mở bài', thesis: 'Thiếu thesis / quan điểm ở mở bài', peer: 'Body thiếu bước PEER',
    opinion: 'Thiếu ý kiến ở Body 2 / Kết bài', words: 'Số từ chưa đạt', paras: 'Không đủ 4 đoạn', newidea: 'Thêm ý mới ở kết bài', sameAspect: 'Hai luận điểm trùng khía cạnh',
    tense: 'Sai thì động từ', toV: 'Nhầm to V / V-ing', because: 'Nhầm because / because of', passive: 'Sai câu bị động', identify: 'Nhận diện sai dạng đề', result: 'Result lặp lại Main idea',
    paraphrase: 'Paraphrase còn chép nhiều', wordform: 'Sai loại từ', placeholder: 'Còn sót [chỗ trống] của mẫu'
  },
  mistakeName(c) { return Home.MISTAKES[c] || c; }
};
Views.home = { render: Home.render };
