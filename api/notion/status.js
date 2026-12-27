// 이 브라우저가 노션에 연결돼 있는지만 알려 준다. 토큰은 돌려주지 않는다.
import { cfg, getSession } from '../_notion.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const s = getSession(req);
  return res.status(200).json({ ready: cfg().ok, connected: !!(s && s.t && s.db), workspace: s?.ws || '' });
}
