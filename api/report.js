// 문항 신고를 받아 Google Apps Script 웹 앱(REPORT_WEBHOOK_URL)으로 넘긴다.
// 브라우저에는 웹 앱 주소가 드러나지 않는다.
const TYPES = ['정답이 틀림', '사실·출처가 틀림', '문제나 보기가 애매함', '기타'];
const cut = (v, n) => String(v ?? '').slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  const url = process.env.REPORT_WEBHOOK_URL;
  if (!url) return res.status(503).json({ ok: false, error: 'not_configured' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const content = cut(b.content, 2000).trim();
  if (!content) return res.status(400).json({ ok: false, error: 'empty' });
  if (b.website) return res.status(200).json({ ok: true }); // 봇이 채우는 숨은 칸
  const params = new URLSearchParams({
    set: cut(b.set, 20), q: cut(b.q, 20), dom: cut(b.dom, 20),
    type: TYPES.includes(b.type) ? b.type : '기타',
    content, contact: cut(b.contact, 200),
  });
  try {
    if (process.env.REPORT_KEY) params.set('key', process.env.REPORT_KEY);
    const r = await fetch(`${url}${url.includes('?') ? '&' : '?'}${params}`, { redirect: 'follow' });
    const text = (await r.text()).trim();
    if (!r.ok || text !== 'ok') throw new Error(text.slice(0, 40) || String(r.status));
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'upstream' });
  }
}
