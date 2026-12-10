/* =====================================================================
   app.js – trang "Tài liệu gốc" và khởi động ứng dụng.
   ===================================================================== */
'use strict';
const Docs = {
  PARTS: [['A', 'A. Tổng quan & chiến thuật', () => D.partA.nodes], ['D', 'D. Paraphrase', () => D.paraphrase.nodes],
    ['E', 'E. Ngữ pháp', () => D.grammar.nodes], ['I', 'I. Lỗi hay gặp & checklist', () => D.partI.nodes]],
  render(root, param) {
    const cur = Docs.PARTS.find(p => p[0] === param) || Docs.PARTS[0];
    root.innerHTML = `<h1>Tài liệu gốc</h1>
      <p class="lead">Nội dung giữ nguyên từ file ôn thi. Bấm vào chữ tiếng Anh để tra nghĩa. Phần B (template), C (12 khía cạnh), F–G (từ vựng) và H (10 đề) có trang luyện riêng.</p>
      <div class="chips">${Docs.PARTS.map(p => `<a class="chip" href="#docs-${p[0]}" aria-pressed="${p === cur}" style="text-decoration:none;color:inherit">${p[1]}</a>`).join('')}</div>
      <article class="doc" style="margin-top:12px">${renderNodes(cur[2]())}</article>`;
  }
};
Views.docs = { render: Docs.render };

/* Trang chưa có (sẽ hoàn thiện ở giai đoạn sau) */
['identify', 'ideas', 'grammar', 'write', 'history'].forEach(k => {
  if (!Views[k]) Views[k] = { render: root => { root.innerHTML = `<h1>${esc((NAV.find(n => n[0] === k) || [])[1])}</h1><div class="empty">Phần này đang được xây dựng.</div>`; } };
});

/* ---------------- Hỏi đáp với AI (chỉ hiện khi đã bật AI) ---------------- */
const Chat = {
  sync() {
    let b = $('#chatFab');
    if (!AI.available()) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.id = 'chatFab'; b.className = 'btn pri fab'; b.type = 'button'; b.setAttribute('aria-label', 'Mở hỏi đáp với AI'); b.textContent = '💬 Hỏi đáp'; b.onclick = Chat.open; document.body.appendChild(b); }
  },
  open() {
    const h = Store.state.chat;
    const b = UI.modal('Hỏi đáp Writing (AI)', `<p class="small muted">Hỏi về dạng bài, template, ngữ pháp, từ vựng… Chỉ nội dung bạn gõ ở đây được gửi cho AI.</p>
      <div class="chat" id="chatLog">${h.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'ai'}">${esc(m.content)}</div>`).join('') || '<div class="msg ai">Chào bạn! Bạn muốn hỏi gì về bài Writing ENW493c?</div>'}</div>
      <form id="chatF" class="row" style="margin-top:10px"><textarea id="chatIn" rows="2" style="flex:1" placeholder="Ví dụ: Khi nào dùng B1 và khi nào dùng B1b?" aria-label="Câu hỏi"></textarea><button class="btn pri" type="submit">Gửi</button></form>
      <div class="row" style="margin-top:6px"><button class="btn sm ghost" type="button" id="chatClr">Xóa hội thoại</button></div>`, { wide: true });
    const log = $('#chatLog', b); log.scrollTop = log.scrollHeight;
    $('#chatClr', b).onclick = () => { Store.state.chat = []; Store.save(); Chat.open(); };
    $('#chatIn', b).onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatF', b).requestSubmit(); } };
    $('#chatF', b).onsubmit = async e => {
      e.preventDefault();
      const q = $('#chatIn', b).value.trim(); if (!q) return;
      $('#chatIn', b).value = '';
      h.push({ role: 'user', content: q });
      log.insertAdjacentHTML('beforeend', `<div class="msg me">${esc(q)}</div><div class="msg ai" id="chatWait">Đang trả lời…</div>`); log.scrollTop = log.scrollHeight;
      try {
        const ans = await AI.text(h.slice(-12).map(m => ({ role: m.role, content: m.content })), { maxTokens: 2000 });
        h.push({ role: 'assistant', content: ans }); if (h.length > 40) h.splice(0, h.length - 40); Store.save();
        $('#chatWait', b).textContent = ans; $('#chatWait', b).removeAttribute('id');
      } catch (err) { h.pop(); $('#chatWait', b).textContent = AI.errMsg(err); $('#chatWait', b).removeAttribute('id'); }
      log.scrollTop = log.scrollHeight;
    };
  }
};

/* ---------------- khởi động ---------------- */
(function boot() {
  Store.load();
  Theme.apply();
  Router.init();
  Lookup.init();
  AI.init();
  ['#themeBtn', '#themeBtnTop'].forEach(s => { const b = $(s); if (b) b.onclick = Theme.toggle; });
  if (!location.hash) history.replaceState(null, '', '#home');
  Router.render();
  Chat.sync();
})();
