// 노션에서 허락하고 돌아오면 토큰을 받아 기록용 데이터베이스를 준비한다.
import { cfg, tokenRequest, ensureDatabase, readState, clearState, seal } from '../_notion.js';

export default async function handler(req, res) {
  const c = cfg();
  const q = req.query || {};
  const back = code => { res.setHeader('Set-Cookie', clearState()); return res.redirect(302, `/?notion=${code}#records`); };
  if (!c.ok) return back('not_ready');
  if (q.error) return back('denied');
  if (!q.code || !q.state || q.state !== readState(req)) return back('state');
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code: String(q.code), redirect_uri: c.redirect });
    let db = '';
    try { db = await ensureDatabase(t.access_token); }
    catch (e) { if (e.message === 'no_page') return back('no_page'); throw e; }
    const session = { t: t.access_token, r: t.refresh_token || '', db, ws: String(t.workspace_name || '').slice(0, 80) };
    res.setHeader('Set-Cookie', [clearState(), `cb_nt=${seal(session)}; Path=/api/notion; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`]);
    return res.redirect(302, '/?notion=connected#records');
  } catch (e) {
    return back('error');
  }
}
