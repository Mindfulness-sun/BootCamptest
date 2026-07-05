# S5 — ERP 통합 대시보드 v2 (`app/admin/page.tsx` + `components/admin/*.tsx`)

> v2 (2026-07-05, 대표 지시): 관리자 로그인 게이트 · 8섹션 재구성 · 더미 강사 3명 예시 데이터.
> 마인드바디소울 관리자 화면. **화이트·그레이 테이블형**. 데이터·로직은 전부 `lib/erp.ts` + `lib/db.ts` 경유.

## 절대 규칙
- **admin 계정 로그인 시에만 접근** — 셸 게이트가 처리 (데모 계정 admin / 1234, 실서비스 전 Supabase auth 교체).
- **고객 개인 감정·스트레스 원본 데이터 절대 표시 금지** — 어떤 컴포넌트도 `assessments` 표를 조회하지 않는다. B2C 정보는 erp.ts 가 주는 program(추천콘텐츠명)까지만.
- 더미 강사 3명(김마인드·이바디·박소울)과 예시 배정·알림·평가·문서·결재가 `ensureDemoSeeded()` 로 심어져 있어, 모든 섹션이 첫 화면부터 예시로 차 있어야 한다 (빈 상태 문구는 데이터가 진짜 없을 때만).

## ERP 스타일 가이드 (변경 없음 — 표준 gray 계열)
- 패널: `rounded-lg border border-gray-200 bg-white p-5`
- 표: `w-full border-collapse text-sm` / th: `border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500` / td: `border-b border-gray-100 px-3 py-2 align-top`
- 주 버튼: `rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40` · 보조: `rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50`
- 입력·select: `rounded-md border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-500`
- 배지 `rounded-full px-2 py-0.5 text-xs`: 예정/대기 gray-100/600 · 완료/승인/활성 green-100/700 · 발송됨 blue-100/700 · 반려 red-100/700 · 승인대기 amber-100/700 · 장기 gray-200/500
- 섹션 제목 옆 계약 번호 `text-xs text-gray-400`. 금액 `formatKRW`, 날짜 `toLocaleString("ko-KR")` 계열.
- 예외: 알림종류 색상 구분(섹션2)만 🟡🟠🔴 이모지 + amber/orange/red 배지를 쓴다 (대표 지시). 그 외 이모지 금지.

## 컴포넌트 계약 (셸이 import — props 없는 default export, "use client")
| 탭 | 파일 | 섹션 |
|---|---|---|
| 섹션1 강사관리 | `instructors.tsx` | 강사 목록·통계·추가·승인 |
| 섹션2 출결 알림 | `alerts.tsx` (신규) | 3단계 알림 + 시뮬레이션 발송 |
| 섹션3 출결 관리 | `attendance.tsx` (개편) | 출석완료 처리 |
| 섹션4 품질평가 | `quality.tsx` (유지) | 가점·감점 → 정산 반영 |
| 섹션5 급여정산 | `settlement.tsx` (개편) | 명세서 + 카운트업 |
| 섹션6 견적서 | `sales.tsx` (개편) | 견적 자동작성 |
| 섹션7 QR설문 | `qr.tsx` (신규) | 강의완료건별 QR |
| 섹션8 전자결재 | `approvals.tsx` (유지) | 승인/반려 |
| 확장 | `integrations.tsx` (매핑표 갱신) | 계약 ⑥⑦ 구조 |

## erp.ts 신규 API (시그니처 — 반드시 이것만 사용)
- `loginAdmin(id, password): boolean` — admin/1234 데모 검증 후 관리자 플래그 저장
- `ensureDemoSeeded(): Promise<void>` — 더미 데이터 1회 시드 (셸이 로그인 직후 호출 — 섹션은 신경 X)
- `listInstructorStats(): Promise<InstructorStat[]>` — `{ instructor, monthAssigned, monthCompleted, netScore }` (이번 달 배정·출결완료 건수, 누적평가점수 = 누적가점 − 누적감점)
- `listAlertsDetailed(): Promise<AlertDetail[]>` — `{ alert, instructorName, company, lectureAt }` 발송예정시각 오름차순
- `alertMessage(type, instructorName, company, lectureAt): string` — 발송 문구 3종
- `markAlertSent(alertId): Promise<void>` — 시뮬레이션 발송 기록 (sent=true, 발송됨)
- `sweepAlerts(): Promise<number>` — 발송 시각 지난 대기 알림 자동 발송됨 처리 (섹션2 마운트 시 호출)
- `createQuoteDraft({ company, headcount, preferred_at }): Promise<BizDocument>` — 견적서 초안 자동생성 (강사 수 = 인원/20 올림, 강사당 2시간 × 80,000원)
- 기존 유지: `listAssignmentsDetailed`, `completeAttendance`, `getEvaluation`, `saveEvaluation`, `listSettlementsDetailed`, `createDocument`, `listDocumentsDetailed`, `submitApproval`, `listApprovalsDetailed`, `decideApproval`, `MERIT_ITEMS`, `DEMERIT_ITEMS`, `POINT_KRW`, `formatKRW`
- 평가 항목 v2: 가점 = 수업준비 우수 +1 · 고객만족 최고 +2 · 추가강의요청 +1 / 감점 = 지각 −1 · 준비미흡 −1 · 컴플레인 −2 (1점 = 1만원 환산 유지)

## 섹션별 명세

### 섹션1 강사 목록 (`instructors.tsx`)
1. 표: **이름 | 전문분야 | 등급 | 시간당단가 | 이번달배정 | 출결완료 | 누적평가점수 | 상태** — `listInstructorStats()`. 누적평가점수는 +면 green, −면 red 글씨. 승인대기 행은 상태 옆 [승인] 버튼 (`approveInstructor`).
2. **[강사 추가] 버튼** → 누르면 등록 폼 펼침(이름/전문분야/등급 select 주니어·시니어·마스터/시간당단가/계좌) → `registerInstructor` → "승인대기"로 표에 추가 + "승인하면 배정 대상이 됩니다" 안내.
3. 잘못 입력: 이름·전문분야 공백, 단가 1,000원 미만 인라인 에러.

### 섹션2 3단계 출결 알림 (`alerts.tsx` 신규) — 펑크 예방 핵심
1. 마운트 시 `sweepAlerts()` → 처리 N건 안내 (0이면 생략).
2. 표: **강의일시 | 강사명 | 기업명 | 알림종류 | 발송예정시각 | 상태 | 동작** — `listAlertsDetailed()`.
3. 알림종류 색상 구분: 🟡 3일전(amber) · 🟠 3시간전(orange) · 🔴 30분전(red) 배지.
4. 상태 "대기" 행에 **[시뮬레이션 발송]** 버튼 → 화면 중앙 팝업(fixed 오버레이, 라이브러리 금지)에 `alertMessage()` 실제 문구 표시:
   - 3일전: "안녕하세요 [강사명]님, [기업명] 강의가 3일 후 [일시]에 예정되어 있습니다. 확인 부탁드립니다."
   - 3시간전: "[강사명]님, 오늘 [시각]에 시작하는 [기업명] 강의 3시간 전입니다. 이동과 준비 부탁드립니다."
   - 30분전: "[강사명]님, [기업명] 강의 시작 30분 전입니다. 강의장 도착 후 체크인 부탁드립니다."
   팝업 버튼: [발송 처리] → `markAlertSent` → 목록 갱신, [닫기] → 그대로.
5. 빈 상태: "예약된 알림이 없습니다."

### 섹션3 출결 관리 (`attendance.tsx` 개편 — 알림 표는 섹션2로 이동, 여기선 제거)
1. 표: **날짜 | 강사명 | 기업명 | 프로그램 | 상태 | 액션** — `listAssignmentsDetailed()`.
2. 출결 "예정" 행에 **[출석완료 처리]** → `completeAttendance(attendance.id)` → 목록 갱신 + "정산표가 재계산되었습니다 — 섹션5에서 카운트업으로 확인하세요" 안내.
3. 빈 상태: "아직 배정이 없습니다. B2C 화면3에서 기업 프로그램을 신청하면 여기 나타납니다." + /prescription 링크.

### 섹션4 품질평가 (`quality.tsx` — 코드 수정 없음, 항목은 erp.ts 상수에서 자동 반영)
가점(수업준비 우수 +1 · 고객만족 최고 +2 · 추가강의요청 +1) / 감점(지각 −1 · 준비미흡 −1 · 컴플레인 −2) 체크 → 순점수 미리보기 → 저장 시 섹션5 자동 반영.

### 섹션5 복합 강의료 명세서 (`settlement.tsx` 개편)
1. 공식 카드: 기본강의료 = 완료건수 × 2 × 단가 · 세전 = 기본 + 가점 − 감점 · 실지급 = 세전 × 0.967.
2. 표: **강사명 | 년월 | 완료건수 | 기본강의료 | 가점금액 | 감점금액 | 세전금액 | 원천징수(3.3%) | 실지급액(강조)**.
3. **카운트업 애니메이션**: 마운트 시 금액·건수 셀이 0 → 실제 값으로 약 0.7초 카운트업 (requestAnimationFrame, ease-out — setInterval·라이브러리 금지). 출석완료·평가 저장 후 이 탭에 들어올 때마다 카운트업이 보인다 (탭 전환 = 재마운트).
4. 예시 검증(데모 시드가 만들어내는 값): **김마인드 | 4건 | 800,000원 | +20,000원 | −10,000원 | 810,000원 | 26,730원 | 783,270원**.

### 섹션6 영업지원 — 견적서 자동작성 (`sales.tsx` 개편)
1. 입력 폼: **기업명(text) · 인원(number) · 희망일시(datetime-local)** + [견적서 자동작성] → `createQuoteDraft` → 표에 추가.
2. 문서 표: 종류 배지 | 내용 | 상태 배지 | 동작 — `listDocumentsDetailed()`. 견적서·제안서의 "작성됨" 행에 [결재 상신](`submitApproval(doc.id, "운영팀", "대표")` → "섹션8로 넘어갔습니다").
3. 잘못 입력: 기업명 공백·인원 1 미만·일시 미선택이면 버튼 disabled + 인라인 안내.
4. 빈 상태: "생성된 문서가 없습니다."

### 섹션7 QR 만족도 설문 (`qr.tsx` 신규)
1. 대상 = 출결 완료된 강의 (`listAssignmentsDetailed()` 중 attendance 완료). 카드/행: 기업명 · 강사 · 일시.
2. 해당 강의의 QR설문 문서가 없으면 **[QR생성]** → `createDocument("QR설문", assignment.id)` → 갱신. 있으면: 16칸 회색 격자(div grid, QR 모양) + 응답 링크 텍스트 + **"응답 0건"** + "실연동 장기" 배지.
3. 빈 상태: "출결 완료된 강의가 아직 없습니다. 섹션3에서 [출석완료 처리]를 먼저 눌러주세요."

### 섹션8 전자결재 (`approvals.tsx` — 유지, 수정 없음)
문서종류·내용 | 신청자 | 결재자 | 상태 | 결재일시 | [승인]/[반려](대기만) → 승인 시 상태·일시 자동기록, 문서 상태 연동.

### 확장 탭 (`integrations.tsx` — 매핑표만 갱신)
계약 매핑표 행 갱신: ② → "화면5 전체 + 로그인 게이트" · ③ → "게이트 권한구조 + 섹션1 강사 추가·승인 (이메일그룹·게시판 장기)" · ④ → "섹션1~5 (GPS 장기)" · ⑤ → "섹션6~7" · ⑧ → "섹션8". 연동 구조 카드 6개는 유지.

## 데모 시드 (`ensureDemoSeeded()` — 셸이 호출, 1회 플래그 `mbsk:demo_seeded`)
- 강사 3명 보장: 김마인드(마인드풀니스 명상·마스터·100,000) · 이바디(오피스 요가·시니어·80,000) · 박소울(사운드 힐링·주니어·60,000) — 전부 활성
- 김마인드: 이번 달 완료 배정 4건(한빛테크·누리금융·그린바이오·다온컴퍼니, 과거 일시, 출결 완료) + 첫 건 알림 3건 발송됨 + 평가 2건(고객만족 최고 +2 / 지각 −1) → 정산 = 위 예시 수치
- 이바디: +5일 10:00 서울웰니스센터 예정 1건 + 알림 3건 대기
- 박소울: +1일 14:00 미래에듀 예정 1건 + 알림 3건(3일전 시각은 이미 과거 → sweepAlerts 가 발송됨 처리)
- 문서·결재: 견적서 1건(그로우앤컴퍼니 40명 견적 자동작성) → 결재 상신되어 섹션8에 "대기" 1건, QR설문 1건(한빛테크)

## 예외 5종 (화면 전체)
- 권한 없음: 셸 로그인 게이트 (섹션 컴포넌트는 신경 X). 로딩: "불러오는 중…". 실패: 초기 로딩 실패 시 "불러오지 못했습니다. 새로고침해 주세요." / 버튼 실패 시 문구+복구 (`.then` 만 쓰지 말고 catch/finally 필수). 비었을 때: 각 섹션 빈 상태 문구. 잘못 입력: 섹션1·6 폼 검증.
