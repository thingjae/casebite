// 노션 연동 공통 도구. 파일 이름이 _로 시작해서 Vercel이 주소로 열지 않는다.
// 노션 토큰은 서버에 저장하지 않고, 암호화해서 그 사용자의 브라우저 쿠키에만 둔다.
import crypto from 'node:crypto';

export const NV = '2022-06-28';
export const DB_TITLE = '기획 한 입 공부 기록';
const COOKIE = 'cb_nt';
const STATE = 'cb_ns';

export function cfg() {
  const id = process.env.NOTION_CLIENT_ID, secret = process.env.NOTION_CLIENT_SECRET;
  const site = process.env.SITE_URL || 'https://casebite-one.vercel.app';
  return { id, secret, site, redirect: `${site}/api/notion/callback`, ok: !!(id && secret) };
}

const key = () => crypto.createHash('sha256').update('casebite-cookie-v1:' + (process.env.NOTION_CLIENT_SECRET || '')).digest();

export function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}
export function open(s) {
  try {
    const b = Buffer.from(String(s), 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { return null; }
}

export function cookies(req) {
  const out = {};
  for (const p of String(req.headers.cookie || '').split(';')) {
    const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  }
  return out;
}
const bake = (name, val, age) => `${name}=${val}; Path=/api/notion; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export const setSession = (res, obj) => res.setHeader('Set-Cookie', bake(COOKIE, seal(obj), 60 * 60 * 24 * 365));
export const clearSession = res => res.setHeader('Set-Cookie', bake(COOKIE, '', 0));
export const getSession = req => { const v = cookies(req)[COOKIE]; return v ? open(v) : null; };
export const stateCookie = v => bake(STATE, v, 600);
export const readState = req => cookies(req)[STATE] || '';
export const clearState = () => bake(STATE, '', 0);

export async function api(token, path, method = 'GET', body) {
  const r = await fetch('https://api.notion.com/v1' + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': NV, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.code || String(r.status)); e.status = r.status; e.data = data; throw e; }
  return data;
}

export async function tokenRequest(body) {
  const { id, secret } = cfg();
  const r = await fetch('https://api.notion.com/v1/oauth/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'Content-Type': 'application/json', 'Notion-Version': NV },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) { const e = new Error(data.error || String(r.status)); e.status = r.status; throw e; }
  return data;
}

// 사용자가 허락한 페이지 아래에 기록용 데이터베이스를 찾거나 만든다.
export async function ensureDatabase(token) {
  const found = await api(token, '/search', 'POST', { query: DB_TITLE, filter: { property: 'object', value: 'database' }, page_size: 20 });
  const hit = (found.results || []).find(d => !d.archived && (d.title || []).map(t => t.plain_text).join('') === DB_TITLE && d.properties?.['날짜']);
  if (hit) return hit.id;
  const pages = await api(token, '/search', 'POST', { filter: { property: 'object', value: 'page' }, page_size: 50 });
  const list = (pages.results || []).filter(p => !p.archived && p.parent?.type !== 'database_id');
  const parent = list.find(p => p.parent?.type === 'workspace') || list[0];
  if (!parent) { const e = new Error('no_page'); e.status = 400; throw e; }
  const db = await api(token, '/databases', 'POST', {
    parent: { type: 'page_id', page_id: parent.id },
    icon: { type: 'emoji', emoji: '🍋' },
    title: [{ type: 'text', text: { content: DB_TITLE } }],
    properties: {
      '주제': { title: {} },
      '날짜': { date: {} },
      '분야': { select: { options: [] } },
      '맞힌 수': { number: {} },
      '문항 수': { number: {} },
      '틀린 문항': { rich_text: {} },
      '모른 용어': { rich_text: {} },
      '도장': { rich_text: {} },
      '문제 링크': { url: {} },
    },
  });
  return db.id;
}
