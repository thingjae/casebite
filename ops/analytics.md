# 기획 한 입 · 이벤트 정의서 (Amplitude)

- 수집 조건: 운영 주소(casebite-one.vercel.app)에서만. 키는 api/config.js 기본값(공개 API Key), 환경변수 `AMPLITUDE_API_KEY`가 있으면 그 값 우선. 프로젝트: proud-forest-725414 (US)
- SDK: Browser SDK 2.55.3을 `public/vendor/`에 직접 둠. 기기 ID는 localStorage, IP 저장 안 함.
- 자동 수집: 유입(UTM·리퍼러), 페이지 조회, 세션, 파일 다운로드. 클릭·폼 자동 수집은 끔.
- 모든 이벤트 공통 속성: `set_id`(세트 날짜), `is_today`(오늘 세트인지)

| 이벤트 | 속성 | 언제 |
|---|---|---|
| Set Opened | source(start·past_list·today_tab·today_button), answered, completed | 세트를 열 때 |
| Domain Selected | domain, first_time | 분야를 고를 때 |
| Question Answered | question_id, position, answered_count, kind(domain·common), domain, is_correct, choice | 보기를 고를 때 |
| Term Marked Unknown | term | 용어를 '모름'으로 처음 표시할 때 |
| Set Completed | correct, total, domain, unknown_terms, seconds | 세 문항을 다 풀었을 때 (세트당 1회) |
| Result Shared | correct, total | 결과 복사를 누를 때마다 |
| Share Link Visited | (utm_source=share_result 자동) | 공유 링크(?from=share&utm_source=share_result)로 들어왔을 때 |
| Stamp Earned | stamps, reason | 풀이로 도장이 늘 때 |
| Share Bonus Earned | | 첫 공유로 보너스 도장을 받을 때 |
| Challenge Completed | stamps | 21칸을 채웠을 때 |
| Challenge Reset | | 도장판을 새로 시작할 때 |
| Record Exported | method(copy_today·copy_all·md·csv), days | 기록 복사·내보내기 |
| Notion Connect Started / Notion Connected / Notion Saved | days | 노션 연동 |
| Question Reported | question_id | 문항 신고 |

사용자 속성: `preferred_domain`, `stamps`, `challenge_done`

## 기본 차트
1. 오늘 세트 퍼널: Set Opened(is_today=true) → Question Answered(answered_count=1) → Question Answered(answered_count=3) → Set Completed → Result Shared
2. 리텐션: 시작 Set Completed → 돌아옴 Set Completed (1·7·14·21일)
3. 공유 고리: Result Shared 수 vs Share Link Visited 수, Share Link Visited 사용자의 Set Completed 전환
4. 문항 품질: Question Answered를 question_id별로, is_correct 비율 / choice 분포
5. 분야: Domain Selected, Set Completed를 domain별로
6. 유입: Set Completed를 utm_source·referrer별로

## 링크 규칙
- 오픈채팅방: `?utm_source=openchat`
- 지인 개인 메시지: `?utm_source=dm`
- 링크드인·스레드: `?utm_source=linkedin` / `?utm_source=threads`
- 결과 공유 글: `?from=share&utm_source=share_result` (자동)

## 대시보드
- 기획 한 입 · 매일 보는 판: https://app.amplitude.com/analytics/proud-forest-725414/dashboard/82n1gphu (차트 6개)
- 2026-12-29 연결 확인 때 테스트 기기 1대가 데이터에 들어감 (utm_source=setup_test, Setup Test 이벤트). 그 브라우저는 이후 수집 제외(opt-out).
