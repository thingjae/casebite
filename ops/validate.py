"""세트 JSON 검증. 사용: python3 -I ops/validate.py drafts/2026-12-28.json"""
import json, re, sys
from collections import Counter

DOMS = ["commerce", "fintech", "content", "ai", "saas"]
LEVELS = {"쉬움", "보통", "어려움"}
VAL = {"fact", "official", "interp"}
errs = []

def need(cond, msg):
    if not cond:
        errs.append(msg)

s = json.load(open(sys.argv[1], encoding="utf-8"))
for k in ["id", "date", "title", "common", "domains", "glossary"]:
    need(k in s, f"세트에 {k} 없음")
need(len(s.get("common", [])) == 1, "공통 문항은 1개여야 함")
for d in DOMS:
    need(len(s.get("domains", {}).get(d, [])) == 2, f"{d} 문항은 2개여야 함")
need(set(s.get("domains", {})) == set(DOMS), "분야 키가 다름")
hook = (s.get("common") or [{}])[0].get("hook", "")
need(0 < len(hook) <= 60, f"공통 문항 hook은 1~60자여야 함 (지금 {len(hook)}자)")

qs = s.get("common", []) + [q for d in DOMS for q in s.get("domains", {}).get(d, [])]
ids = [q.get("id") for q in qs]
need(len(ids) == len(set(ids)), f"문항 id 중복: {[i for i, c in Counter(ids).items() if c > 1]}")
answers = Counter()
for q in qs:
    qid = q.get("id", "?")
    for k in ["id", "level", "topic", "prompt", "options", "answer", "explanation", "validity"]:
        need(k in q, f"{qid}: {k} 없음")
    need(q.get("level") in LEVELS, f"{qid}: level 값")
    opts = q.get("options", [])
    need([o.get("id") for o in opts] == list("abcd"), f"{qid}: 보기 id는 a~d")
    ans = q.get("answer")
    need(ans in "abcd" and len(ans or "") == 1, f"{qid}: answer 값")
    answers[ans] += 1
    v = q.get("validity", {})
    need(v.get("level") in VAL, f"{qid}: validity.level")
    need(v.get("why"), f"{qid}: validity.why 없음")
    need(set(v.get("others", {})) == set("abcd") - {ans}, f"{qid}: others는 오답 3개 id")
    need(len(v.get("sources", [])) >= 1 and all(x.get("url", "").startswith("http") for x in v.get("sources", [])), f"{qid}: 출처")
    lens = {o["id"]: len(o.get("text", "")) for o in opts if "id" in o}
    if ans in lens and len(lens) == 4:
        longest_wrong = max(l for i, l in lens.items() if i != ans)
        need(lens[ans] <= longest_wrong * 1.2, f"{qid}: 정답 보기가 너무 김 ({lens[ans]} vs {longest_wrong})")

refs = set(re.findall(r"\{\{(\w+)\}\}", json.dumps(qs, ensure_ascii=False)))
need(not (refs - set(s.get("glossary", {}))), f"glossary 누락: {sorted(refs - set(s.get('glossary', {})))}")
need(max(answers.values()) <= 4, f"정답 몰림: {dict(answers)}")

if errs:
    print("FAIL"); print("\n".join(errs)); sys.exit(1)
print("OK", dict(answers))
