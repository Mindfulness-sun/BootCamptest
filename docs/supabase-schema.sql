-- ================================================================
-- MAPULI — Supabase 스키마 (12개 표)
-- 실행: Supabase 대시보드 → SQL Editor → 아래 전체 붙여넣기 → Run
-- 실행 후 Table Editor 에서 12개 표가 생겼는지 눈으로 확인하세요.
-- (CLI 없이 웹 콘솔에서 실행하는 것이 이 킷의 기본 경로입니다.)
-- ================================================================

-- ── B2C 4개 ─────────────────────────────────────
create table if not exists users (
  id          bigint generated always as identity primary key,
  email       text not null,
  name        text not null,
  level       int  not null default 1,
  points      int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists assessments (
  id            bigint generated always as identity primary key,
  user_id       bigint not null,          -- 꼬리표 (FK 제약은 걸지 않음: 정합성은 앱 로직 + soft delete)
  emotion       text,                     -- 감정  ⚠️ 민감정보 (관리자 열람 금지 대상)
  stress_score  int,                      -- 스트레스점수 ⚠️ 민감정보
  burnout_freq  text,
  tension_area  text,
  sleep_quality text,
  type          text default '기본',
  created_at    timestamptz not null default now()
);

create table if not exists recommendations (
  id             bigint generated always as identity primary key,
  assessment_id  bigint not null,
  rec_type       text not null,           -- 개인 콘텐츠 / 기업 프로그램 / 리트릿
  content        text,
  ai_message     text,
  completed      boolean not null default false,
  created_at     timestamptz not null default now()
);

create table if not exists growth (
  id                bigint generated always as identity primary key,
  user_id           bigint not null,
  level             int not null default 1,
  points            int not null default 0,
  seed_school_hours numeric not null default 0,
  updated_at        timestamptz not null default now()
);

-- ── ERP 8개 ─────────────────────────────────────
create table if not exists instructors (
  id             bigint generated always as identity primary key,
  name           text not null,
  specialty      text,
  grade          text,
  hourly_rate    int not null default 0,
  bank_account   text default '미등록',
  merit_points   int not null default 0,
  demerit_points int not null default 0,
  status         text not null default '활성'   -- 승인대기 / 활성
);

create table if not exists assignments (
  id                bigint generated always as identity primary key,
  instructor_id     bigint not null,
  recommendation_id bigint,               -- B2C ↔ ERP 연결키 (신청 '사실'만 넘어옴)
  company           text,
  lecture_at        timestamptz,
  planned_hours     int not null default 2,
  status            text not null default '예정'  -- 예정 / 완료 / 취소
);

create table if not exists attendances (
  id             bigint generated always as identity primary key,
  assignment_id  bigint not null,
  scheduled_date timestamptz,
  check_in_time  timestamptz,
  check_out_time timestamptz,
  gps_check_in   boolean not null default false,  -- 장기: GPS 자동 체크인
  status         text not null default '예정'      -- 예정 / 완료 / 결강
);

create table if not exists attendance_alerts (
  id                  bigint generated always as identity primary key,
  assignment_id       bigint not null,
  instructor_id       bigint not null,
  alert_type          text not null,      -- 3일전 / 3시간전 / 30분전
  scheduled_send_time timestamptz,
  sent                boolean not null default false,  -- 장기: 카카오 알림톡 실발송
  status              text not null default '대기'      -- 대기 / 발송됨
);

create table if not exists quality_evaluations (
  id            bigint generated always as identity primary key,
  assignment_id bigint not null,
  instructor_id bigint not null,
  merit_items   jsonb not null default '[]'::jsonb,
  demerit_items jsonb not null default '[]'::jsonb,
  net_score     int not null default 0
);

create table if not exists settlements (
  id              bigint generated always as identity primary key,
  instructor_id   bigint not null,
  month           text not null,          -- 예: 2026-07
  completed_count int not null default 0,
  base_pay        int not null default 0,
  merit_amount    int not null default 0,
  demerit_amount  int not null default 0,
  pretax          int not null default 0,
  withholding     int not null default 0,
  net_pay         int not null default 0
);

create table if not exists documents (
  id            bigint generated always as identity primary key,
  type          text not null,            -- 견적서 / 제안서 / QR설문
  assignment_id bigint,
  content       text,
  status        text default '작성됨'
);

create table if not exists electronic_approvals (
  id          bigint generated always as identity primary key,
  document_id bigint not null,
  requester   text,
  approver    text,
  status      text not null default '대기',  -- 대기 / 승인 / 반려
  approved_at timestamptz
);

-- ── 인덱스 (검색·조인·걸쇠 컬럼 — N+1 방지) ──────
create index if not exists idx_assessments_user      on assessments(user_id);
create index if not exists idx_recommendations_assmt on recommendations(assessment_id);
create index if not exists idx_growth_user           on growth(user_id);
create index if not exists idx_assignments_instr     on assignments(instructor_id);
create index if not exists idx_assignments_rec       on assignments(recommendation_id);
create index if not exists idx_attendances_assign    on attendances(assignment_id);
create index if not exists idx_alerts_assign         on attendance_alerts(assignment_id);
create index if not exists idx_evals_instr           on quality_evaluations(instructor_id);
create index if not exists idx_settlements_instr     on settlements(instructor_id, month);
create index if not exists idx_documents_assign      on documents(assignment_id);
create index if not exists idx_approvals_doc         on electronic_approvals(document_id);


-- ================================================================
-- 🔒 권한 벽 (RLS) — 공개 배포 '직전'에만 켜세요
--   개발 중에는 RLS 를 끈 채로 두는 게 디버깅에 편합니다(킷 규칙).
--   아래는 남에게 공개하기 전 실행할 정책입니다. 핵심:
--   "관리자도 고객의 감정·스트레스 원본(assessments)은 절대 열람 불가"
--   → 실제 인증(auth) 도입 후, 본인 행만 읽게 하고 ERP(관리자 role)에는
--     assessments SELECT 권한을 아예 주지 않습니다. 신청 '사실'은
--     recommendations/assignments 로만 넘어가고 감정·점수는 넘어가지 않습니다.
-- ================================================================
-- (공개 직전에 아래 주석을 풀고 실행)
--
-- alter table assessments enable row level security;
-- alter table recommendations enable row level security;
-- alter table growth enable row level security;
--
-- -- 고객: 본인 데이터만
-- create policy "own_assessments" on assessments
--   for all using (user_id = (auth.jwt() ->> 'app_user_id')::bigint);
-- create policy "own_growth" on growth
--   for all using (user_id = (auth.jwt() ->> 'app_user_id')::bigint);
--
-- -- ERP(관리자)에는 assessments 접근 정책을 만들지 않는다 → 원천 차단.
-- --   assignments/settlements 등 ERP 표는 관리자 role 정책을 따로 부여.
