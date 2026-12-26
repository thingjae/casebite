# 기획 한 입 (casebite)

실제 회사의 제품·사업 결정으로 만든 하루 3문항 기획 퀴즈.

- `public/index.html` 페이지
- `public/sets/index.json`, `public/sets/YYYY-MM-DD.json` 문제 세트 (매일 예약 작업이 추가)
- `api/report.js` 문항 신고 → Google Apps Script → 구글 시트

환경변수: `REPORT_WEBHOOK_URL` (Apps Script 웹 앱 /exec 주소)
