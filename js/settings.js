/* =====================================================================
   settings.js – Cài đặt: giao diện, AI (API key cá nhân / Claude của
   trang), ôn từ, thang điểm giáo viên, xuất/nhập/xóa dữ liệu.
   Route là #caidat (claude.ai dành riêng #settings).
   ===================================================================== */
'use strict';
const Settings = {
  render(root) {
    const S = Store.state.settings;
    const hasSample = !!AI._sample;
    root.innerHTML = `<h1>Cài đặt</h1>
      <section class="panel"><h2 style="margin-top:0">Giao diện</h2>
        <div class="seg" role="group" aria-label="Chế độ sáng tối" id="thSeg">${[['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']].map(([k, l]) => `<button type="button" data-t="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div></section>

      <section class="panel"><h2 style="margin-top:0">Chấm & giải thích bằng AI (tùy chọn)</h2>
        <div class="notice info"><b>Quyền riêng tư:</b> mọi tính năng chấm theo tiêu chí (lớp 1), từ điển, bản dịch có sẵn đều chạy ngay trong trình duyệt, không gửi gì ra ngoài. Bài viết của bạn <b>chỉ được gửi đi khi bạn bấm một nút AI</b> (ví dụ “Chấm bằng Claude”, “Dịch bằng AI”, “Hỏi đáp”).</div>
        <div class="seg" role="group" aria-label="Nguồn AI" id="aiSeg" style="margin:12px 0">${[['auto', 'Tự động'], ['artifact', 'Claude của trang'], ['key', 'API key cá nhân'], ['off', 'Tắt AI']].map(([k, l]) => `<button type="button" data-ai="${k}" aria-pressed="${S.ai === k}">${l}</button>`).join('')}</div>
        <p class="small">Trạng thái: <b>${esc(document.getElementById('aiState') ? document.getElementById('aiState').textContent : '')}</b>.
          ${hasSample ? 'Trang đang chạy trên claude.ai nên có thể dùng Claude của trang (không cần key; lần đầu claude.ai sẽ hỏi bạn cho phép).' : 'Khi mở file trên máy, cần API key cá nhân để dùng AI. Khi app được mở từ claude.ai, có thể dùng “Claude của trang” mà không cần key.'}</p>
        <details class="box" ${S.apiKey ? 'open' : ''}><summary>API key cá nhân (Anthropic)</summary>
          <div class="notice bad"><b>Cảnh báo bảo mật:</b> key được lưu <b>dạng chữ thường trong bộ nhớ trình duyệt (localStorage) của máy này</b>. Ai dùng chung trình duyệt hoặc tiện ích trình duyệt độc hại có thể đọc được. Không nhập key trên máy dùng chung; nên tạo key riêng cho app này và đặt giới hạn chi tiêu trong Anthropic Console; xóa key khi không dùng. Key <b>không</b> được đưa vào file xuất tiến độ (trừ khi bạn chọn).</div>
          <div class="notice warn"><b>Chi phí:</b> mỗi lần gọi AI được tính tiền vào tài khoản Anthropic của bạn theo số token. Chấm một bài 450–500 từ dùng vài nghìn token đầu vào và đầu ra; dịch một câu rất ít. Opus chấm kỹ nhất nhưng đắt nhất; Haiku rẻ nhất. Xem bảng giá hiện hành trên trang của Anthropic.</div>
          <label class="f">API key<input id="apiKey" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(S.apiKey)}"></label>
          <label class="f">Mô hình<select id="model">${AI.MODELS.map(([k, l]) => `<option value="${k}" ${S.model === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <div class="row"><button class="btn pri" id="saveKey">Lưu key</button><button class="btn" id="testKey">Kiểm tra key</button><button class="btn bad" id="delKey">Xóa key</button><span id="keyOut" class="small"></span></div>
          <p class="small muted">“Kiểm tra key” chỉ gửi một câu chào ngắn, không gửi dữ liệu học của bạn.</p></details></section>

      <section class="panel"><h2 style="margin-top:0">Ôn từ vựng & luyện viết</h2>
        <div class="row"><label class="f">Thẻ mới mỗi lượt<input id="newPer" type="number" min="0" max="50" value="${S.newPerSession}"></label>
          <label class="f">Số thẻ tối đa mỗi lượt<input id="sessSize" type="number" min="5" max="100" value="${S.sessionSize}"></label>
          <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="timerOn" ${S.timer ? 'checked' : ''}> Bật đồng hồ 60 phút khi luyện viết</label></div></section>

      <section class="panel"><h2 style="margin-top:0">Thang điểm của giáo viên</h2>
        <p class="small muted">Điểm AI theo 4 tiêu chí (0–9) được đổi sang thang của môn: điểm = Σ(tiêu chí/9 × trọng số) × thang tối đa / 100. Mặc định thang 10, mỗi tiêu chí 25%.</p>
        <div class="row"><label class="f">Thang tối đa<input id="scMax" type="number" min="1" max="100" value="${S.scale.max}"></label>
          ${['Task Response', 'Coherence & Cohesion', 'Lexical Resource', 'Grammar'].map((n, i) => `<label class="f">${n} (%)<input data-w="${i}" type="number" min="0" max="100" value="${S.scale.w[i]}"></label>`).join('')}</div>
        <label class="f">Ghi chú tiêu chí của giáo viên (nếu có – AI sẽ tham khảo khi chấm)<textarea id="scNote" rows="3">${esc(S.scale.note)}</textarea></label>
        <button class="btn" id="saveScale">Lưu thang điểm</button></section>

      <section class="panel"><h2 style="margin-top:0">Dữ liệu học tập</h2>
        <p class="small muted">Tiến độ được lưu trong trình duyệt này. Xuất ra file để sao lưu hoặc chuyển sang máy khác.</p>
        <div class="row"><button class="btn pri" id="exp">Xuất tiến độ (.json)</button><button class="btn" id="expCopy">Sao chép JSON</button>
          <label class="f" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="expKey"> kèm API key</label></div>
        <div class="row" style="margin-top:10px"><label class="btn" for="impFile">Nhập từ file…</label><input type="file" id="impFile" accept=".json,application/json" hidden>
          <button class="btn" id="impPaste">Dán JSON để nhập</button><button class="btn bad" id="reset">Xóa toàn bộ dữ liệu</button></div></section>
      <p class="small muted">Dữ liệu học lấy từ “${esc(D.meta.title)}”. Các bản dịch có nhãn <span class="tag sup">bản dịch bổ sung</span> do app thêm, nên đối chiếu lại.</p>`;

    $('#thSeg').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { S.theme = b.dataset.t; Store.save(); Theme.apply(); Settings.render(root); } };
    $('#aiSeg').onclick = e => { const b = e.target.closest('[data-ai]'); if (b) { S.ai = b.dataset.ai; Store.save(); AI.refreshBadge(); Settings.render(root); } };
    $('#saveKey').onclick = () => { S.apiKey = $('#apiKey').value.trim(); S.model = $('#model').value; if (S.apiKey && S.ai === 'off') S.ai = 'auto'; Store.save(); AI.refreshBadge(); UI.toast('Đã lưu.'); Settings.render(root); };
    $('#model').onchange = () => { S.model = $('#model').value; Store.save(); };
    $('#delKey').onclick = () => { S.apiKey = ''; Store.save(); AI.refreshBadge(); UI.toast('Đã xóa key khỏi trình duyệt.'); Settings.render(root); };
    $('#testKey').onclick = async () => {
      const out = $('#keyOut'); const k = $('#apiKey').value.trim();
      if (!k) { out.textContent = 'Chưa nhập key.'; return; }
      const old = S.apiKey, oldAi = S.ai; S.apiKey = k; S.ai = 'key'; out.textContent = 'Đang kiểm tra…';
      try { await AI.text('Trả lời đúng một từ: OK', { maxTokens: 20, system: 'Trả lời ngắn.' }); out.innerHTML = '<span class="tag ok">Key hoạt động</span>'; }
      catch (e) { out.innerHTML = `<span class="tag bad">${esc(AI.errMsg(e))}</span>`; }
      S.apiKey = old; S.ai = oldAi;
    };
    $('#newPer').onchange = () => { S.newPerSession = clamp(+$('#newPer').value || 0, 0, 50); Store.save(); };
    $('#sessSize').onchange = () => { S.sessionSize = clamp(+$('#sessSize').value || 20, 5, 100); Store.save(); };
    $('#timerOn').onchange = () => { S.timer = $('#timerOn').checked; Store.save(); };
    $('#saveScale').onclick = () => {
      const w = $$('[data-w]').map(i => Math.max(0, +i.value || 0)); const sum = w.reduce((a, b) => a + b, 0);
      if (!sum) { UI.toast('Tổng trọng số phải lớn hơn 0.'); return; }
      S.scale = { max: Math.max(1, +$('#scMax').value || 10), w: w.map(x => x * 100 / sum), note: $('#scNote').value.trim() };
      Store.save(); UI.toast(sum !== 100 ? 'Đã lưu (trọng số được chuẩn hóa về tổng 100%).' : 'Đã lưu thang điểm.'); Settings.render(root);
    };
    $('#exp').onclick = () => UI.download('enw493c-tien-do-' + todayStr() + '.json', Store.exportJSON($('#expKey').checked));
    $('#expCopy').onclick = () => UI.copy(Store.exportJSON($('#expKey').checked));
    $('#impFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; Settings.doImport(await f.text()); };
    $('#impPaste').onclick = () => {
      const b = UI.modal('Nhập tiến độ', `<p class="small muted">Dán nội dung file JSON đã xuất. Dữ liệu hiện tại sẽ bị thay thế.</p><textarea id="impTxt" rows="10"></textarea><div class="row"><button class="btn pri" id="impGo">Nhập</button></div>`);
      $('#impGo', b).onclick = () => { UI.closeModal(); Settings.doImport($('#impTxt', b).value); };
    };
    $('#reset').onclick = async () => {
      if (!await UI.confirm('Xóa toàn bộ tiến độ, bài viết, từ của tôi và cài đặt trên trình duyệt này? Không thể hoàn tác (hãy xuất file trước nếu cần).', 'Xóa hết')) return;
      try { localStorage.removeItem(Store.KEY); } catch (e) { /* bỏ qua */ }
      Store.state = Store.defaults(); Store.save(); Theme.apply(); AI.refreshBadge(); Lookup.build(); UI.toast('Đã xóa dữ liệu.'); Router.go('home');
    };
  },
  async doImport(txt) {
    try {
      if (!await UI.confirm('Thay dữ liệu hiện tại bằng dữ liệu trong file?', 'Nhập')) return;
      Store.importJSON(txt); Theme.apply(); AI.refreshBadge(); Lookup.build(); UI.toast('Đã nhập tiến độ.'); Router.go('home');
    } catch (e) { UI.toast('Không nhập được: ' + e.message, 4000); }
  }
};
Views.caidat = { render: Settings.render };
