// 하루치 공부 기록을 사용자 노션 데이터베이스에 한 페이지씩 저장한다.
// 같은 날짜 기록이 이미 있으면 지우고 새로 만들어, 다시 저장하면 최신 기록으로 바뀐다.
import { api, tokenRequest, ensureDatabase, getSession, setSession, clearSession } from '../_notion.js';

const cut = (v, n) => String(v ?? '').slice(0, n);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const rt = s => [{ type: 'text', text: { content: cut(s, 1900) } }];
const link = (title, url) => ({ type: 'text', text: { content: cut(title, 300), link: /^https:\/\//.test(url) ? { url: cut(url, 1000) } : null } });
const p = s => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: rt(s) } });
const li = rich => ({ object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich } });
const h = (n, s) => ({ object: 'block', type: `heading_${n}`, [`heading_${n}`]: { rich_text: rt(s) } });
const sleep = ms => new Promise(r => setTimeout(r, ms));

function clean(r) {
  if (!r || !DATE.test(r.date)) return null;
  const qs = (Array.isArray(r.questions) ? r.questions : []).slice(0, 12).map(q => ({
    dom: cut(q.dom, 40), prompt: cut(q.prompt, 1500), my: cut(q.my, 600), ans: cut(q.ans, 600), ok: !!q.ok,
    expl: cut(q.expl, 1500), src: (Array.isArray(q.src) ? q.src : []).slice(0, 4).map(s => ({ title: cut(s.title, 300), url: cut(s.url, 1000) })),
  }));
  return {
    date: r.date, title: cut(r.title, 200) || r.date, domain: cut(r.domain, 40), stamp: cut(r.stamp, 20),
    url: /^https:\/\/casebite-one\.vercel\.app\//.test(r.url || '') ? cut(r.url, 300) : '',
    questions: qs, terms: (Array.isArray(r.terms) ? r.terms : []).slice(0, 20).map(t => ({ term: cut(t.term, 80), def: cut(t.def, 400) })),
  };
}

function page(db, r) {
  const right = r.questions.filter(q => q.ok).length;
  const wrongNo = r.questions.map((q, i) => q.ok ? null : i + 1).filter(Boolean);
  const children = [];
  r.questions.forEach((q, i) => {
    children.push(h(3, `${i + 1}. ${q.ok ? '✅' : '❌'} ${q.dom ? `[${q.dom}] ` : ''}`));
    children.push(p(q.prompt));
    children.push(li(rt(`내 답: ${q.my || '안 풂'}`)));
    if (!q.ok) children.push(li(rt(`정답: ${q.ans}`)));
    if (q.expl) children.push(li(rt(`해설: ${q.expl}`)));
    for (const s of q.src) children.push(li([{ type: 'text', text: { content: '근거: ' } }, link(s.title, s.url)]));
  });
  if (r.terms.length) {
    children.push(h(3, '모른 용어'));
    for (const t of r.terms) children.push(li(rt(`${t.term}: ${t.def}`)));
  }
  children.push(h(3, '내 생각'));
  children.push(p('(여기에 오늘 배운 점을 적어 보세요)'));
  const props = {
    '주제': { title: rt(r.title) },
    '날짜': { date: { start: r.date } },
    '맞힌 수': { number: right },
    '문항 수': { number: r.questions.length },
    '틀린 문항': { rich_text: rt(wrongNo.length ? wrongNo.map(n => `${n}번`).join(', ') : '없음') },
    '모른 용어': { rich_text: rt(r.terms.map(t => t.term).join(', ')) },
    '도장': { rich_text: rt(r.stamp) },
  };
  if (r.domain) props['분야'] = { select: { name: r.domain.replace(/,/g, ' ') } };
  if (r.url) props['문제 링크'] = { url: r.url };
  return { parent: { database_id: db }, icon: { type: 'emoji', emoji: right === r.questions.length ? '🟩' : '📝' }, properties: props, children: children.slice(0, 95) };
}

async function saveOne(s, r) {
  const old = await api(s.t, `/databases/${s.db}/query`, 'POST', { filter: { property: '날짜', date: { equals: r.date } }, page_size: 10 });
  for (const o of old.results || []) await api(s.t, `/pages/${o.id}`, 'PATCH', { archived: true });
  await api(s.t, '/pages', 'POST', page(s.db, r));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (req.headers['x-requested-with'] !== 'casebite') return res.status(403).json({ ok: false, error: 'origin' });
  let s = getSession(req);
  if (!s?.t) return res.status(401).json({ ok: false, error: 'not_connected' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const records = (Array.isArray(b.records) ? b.records : []).slice(0, 31).map(clean).filter(Boolean);
  if (!records.length) return res.status(400).json({ ok: false, error: 'empty' });
  const saved = [];
  try {
    for (const r of records) {
      try { await saveOne(s, r); }
      catch (e) {
        if (e.status === 401 && s.r) {
          const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: s.r });
          s = { ...s, t: t.access_token, r: t.refresh_token || s.r }; setSession(res, s);
          await saveOne(s, r);
        } else if (e.status === 404 || (e.status === 400 && /database/i.test(e.data?.message || ''))) {
          s = { ...s, db: await ensureDatabase(s.t) }; setSession(res, s);
          await saveOne(s, r);
        } else throw e;
      }
      saved.push(r.date);
      await sleep(350);
    }
    return res.status(200).json({ ok: true, saved });
  } catch (e) {
    if (e.status === 401) { clearSession(res); return res.status(401).json({ ok: false, error: 'not_connected', saved }); }
    if (e.message === 'no_page') return res.status(400).json({ ok: false, error: 'no_page', saved });
    return res.status(502).json({ ok: false, error: 'notion', saved });
  }
}
