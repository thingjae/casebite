// 이 브라우저에서 노션 연결 정보를 지운다.
import { clearSession } from '../_notion.js';

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  clearSession(res);
  return res.status(200).json({ ok: true });
}
