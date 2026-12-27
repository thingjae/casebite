// '노션에 저장'을 처음 누르면 노션 허락 화면으로 보낸다.
import crypto from 'node:crypto';
import { cfg, stateCookie } from '../_notion.js';

export default function handler(req, res) {
  const c = cfg();
  if (!c.ok) return res.redirect(302, '/?notion=not_ready');
  const state = crypto.randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', stateCookie(state));
  const u = new URL('https://api.notion.com/v1/oauth/authorize');
  u.searchParams.set('client_id', c.id);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('owner', 'user');
  u.searchParams.set('redirect_uri', c.redirect);
  u.searchParams.set('state', state);
  return res.redirect(302, u.toString());
}
