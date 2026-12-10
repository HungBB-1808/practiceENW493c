/* =====================================================================
   ai.js – gọi Claude. Hai cách:
   1) "Claude của trang" (khi app được xuất bản trên claude.ai): capability
      `sample`, không cần API key.
   2) API key cá nhân (khi mở file trên máy): gọi thẳng Messages API từ
      trình duyệt. Key chỉ lưu trong localStorage của máy này.
   Bài viết của người dùng CHỈ được gửi khi họ bấm một nút AI.
   ===================================================================== */
'use strict';
const AI = {
  _sample: null,
  _probe: false,
  API_URL: 'https://api.anthropic.com/v1/messages',
  MODELS: [
    ['claude-opus-5-5', 'Claude Opus 5.5 (mặc định, chấm kỹ nhất)'],
    ['claude-sonnet-5-5', 'Claude Sonnet 5.5 (nhanh, rẻ hơn)'],
    ['claude-haiku-5-5', 'Claude Haiku 5.5 (rẻ nhất)']
  ],
  /** Thử lấy capability `sample` khi chạy trong khung claude.ai. */
  init() {
    try {
      if (window.claude && typeof window.claude.use === 'function') {
        window.claude.use('sample').then(s => { AI._sample = s || null; AI._probe = true; AI.refreshBadge(); if (Router.current) Router.render(); })
          .catch(() => { AI._probe = true; });
      }
    } catch (e) { /* không chạy trong claude.ai */ }
    AI.refreshBadge();
  },
  mode() {
    const pref = Store.state.settings.ai;
    if (pref === 'off') return null;
    if ((pref === 'auto' || pref === 'artifact') && AI._sample) return 'artifact';
    if ((pref === 'auto' || pref === 'key') && Store.state.settings.apiKey) return 'key';
    return null;
  },
  available() { return !!AI.mode(); },
  refreshBadge() {
    const el = document.getElementById('aiState'); if (!el) return;
    const m = AI.mode();
    el.textContent = m === 'artifact' ? 'AI: Claude của trang' : m === 'key' ? 'AI: API key cá nhân' : 'AI: chưa bật (vào Cài đặt)';
    if (typeof Chat !== 'undefined') Chat.sync();
  },
  errMsg(e) {
    if (!e) return 'Lỗi không xác định.';
    if (e.code === 'not_granted') return 'Bạn chưa cho phép trang dùng Claude.';
    if (e.code === 'rate_limited') return 'Đang bị giới hạn tần suất, thử lại sau ít phút.';
    if (e.status === 401) return 'API key không hợp lệ (401). Kiểm tra lại trong Cài đặt.';
    if (e.status === 429) return 'Quá nhiều yêu cầu (429). Thử lại sau.';
    if (e.message && /Failed to fetch|NetworkError/i.test(e.message)) return 'Không kết nối được tới API (mạng hoặc trình duyệt chặn).';
    return 'Lỗi AI: ' + (e.message || e);
  },
  SYSTEM: 'Bạn là giáo viên Academic Writing cho sinh viên Việt Nam ôn thi môn ENW493c (FPT University). Luôn trả lời bằng tiếng Việt (giữ nguyên ví dụ tiếng Anh), ngắn gọn, chính xác, thân thiện. Bám theo khung PEER (Point – Explain – Example – Result) và các template của môn.',

  /** Gọi Messages API bằng key cá nhân. */
  async _fetch({ system, messages, maxTokens = 4000, schema }) {
    const s = Store.state.settings;
    const model = s.model || 'claude-opus-5-5';
    const body = { model, max_tokens: maxTokens, system, messages, output_config: { effort: 'medium' } };
    if (schema) body.output_config.format = { type: 'json_schema', schema };
    const headers = {
      'content-type': 'application/json', 'x-api-key': s.apiKey, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'
    };
    // Dự phòng phía máy chủ khi bị từ chối (refusal) – có thể tắt nếu API không chấp nhận.
    const withFallback = model !== 'claude-haiku-5-5';
    const send = async fb => {
      const h = Object.assign({}, headers); const b = Object.assign({}, body);
      if (fb) { h['anthropic-beta'] = 'server-side-fallback-2026-07-01'; b.fallbacks = 'default'; }
      const r = await fetch(AI.API_URL, { method: 'POST', headers: h, body: JSON.stringify(b) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
      return j;
    };
    let j;
    try { j = await send(withFallback); }
    catch (e) { if (withFallback && e.status === 400 && /fallback|beta/i.test(e.message)) j = await send(false); else throw e; }
    if (j.stop_reason === 'refusal') throw new Error('Claude từ chối yêu cầu này.');
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    if (j.stop_reason === 'max_tokens') console.warn('AI: câu trả lời bị cắt do max_tokens');
    return text;
  },

  /** Hỏi văn bản. prompt: chuỗi hoặc mảng messages [{role, content}]. */
  async text(prompt, { system = AI.SYSTEM, maxTokens = 3000 } = {}) {
    const m = AI.mode(); if (!m) throw new Error('Chưa bật AI.');
    const messages = typeof prompt === 'string' ? [{ role: 'user', content: prompt }] : prompt;
    if (m === 'artifact') {
      // capability sample không nhớ hội thoại: gửi kèm chỉ dẫn hệ thống trong lượt người dùng đầu tiên
      const input = messages.map((x, i) => ({ role: x.role, content: i === 0 && x.role === 'user' ? system + '\n\n' + x.content : x.content }));
      const r = await AI._sample(input, { cache: false });
      return r.text;
    }
    return AI._fetch({ system, messages, maxTokens });
  },

  /** Hỏi và nhận JSON theo schema. */
  async json(prompt, schema, { system = AI.SYSTEM, maxTokens = 8000 } = {}) {
    const m = AI.mode(); if (!m) throw new Error('Chưa bật AI.');
    if (m === 'artifact') {
      const full = system + '\n\n' + prompt + '\n\nChỉ trả về MỘT đối tượng JSON hợp lệ đúng schema sau, không thêm chữ nào khác:\n' + JSON.stringify(schema);
      try { if (typeof AI._sample.json === 'function') return await AI._sample.json(full, { cache: false }); } catch (e) { if (e && e.code) throw e; }
      const r = await AI._sample(full, { cache: false });
      return AI.parseJSON(r.text);
    }
    const txt = await AI._fetch({ system, messages: [{ role: 'user', content: prompt }], maxTokens, schema });
    return AI.parseJSON(txt);
  },
  parseJSON(t) {
    try { return JSON.parse(t); } catch (e) { /* tìm khối JSON */ }
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('AI không trả về JSON hợp lệ.');
  },

  /* ---------- tác vụ dùng chung ---------- */
  async translate(en, ctx = '') {
    const key = 'tr:' + en;
    if (Store.state.aiCache[key]) return Store.state.aiCache[key];
    const vi = await AI.text(`Dịch câu tiếng Anh sau sang tiếng Việt tự nhiên, chính xác (giữ nguyên các [chỗ trống] trong ngoặc vuông nếu có). Chỉ trả về bản dịch.${ctx ? '\nNgữ cảnh: ' + ctx : ''}\n\n"${en}"`, { maxTokens: 800 });
    Store.state.aiCache[key] = vi.trim(); Store.save();
    return vi.trim();
  },
  async explain(en, ctx = '') {
    return AI.text(`Giải thích bằng tiếng Việt cho sinh viên ôn thi Writing:\n1) Câu này có vai trò gì trong bài (theo PEER / template)?\n2) Vì sao câu này đúng hoặc sai, sửa thế nào nếu sai.\n3) Quy tắc ngữ pháp liên quan (thì, modal, to V/V-ing, because/because of…).\n4) Một cách diễn đạt khác học thuật hơn.\n${ctx ? 'Ngữ cảnh: ' + ctx + '\n' : ''}Câu: "${en}"`, { maxTokens: 1500 });
  },
  /** Gợi ý nghĩa, loại từ, phiên âm, ví dụ cho danh sách từ. */
  async suggestWords(list) {
    const schema = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['en', 'vi', 'pos', 'ipa', 'ex'],
      properties: { en: { type: 'string' }, vi: { type: 'string' }, pos: { type: 'string' }, ipa: { type: 'string' }, ex: { type: 'string' } } } } } };
    const r = await AI.json('Với mỗi từ/cụm tiếng Anh dưới đây, cho: nghĩa tiếng Việt ngắn gọn (vi), loại từ (pos, ví dụ n, v, adj, phrase), phiên âm IPA (ipa, để trống nếu là cụm dài), một câu ví dụ học thuật phù hợp bài Writing (ex). Giữ nguyên trường en như đầu vào.\n\n' + list.map(x => '- ' + x).join('\n'), schema, { maxTokens: 4000 });
    return r.items || [];
  }
};
