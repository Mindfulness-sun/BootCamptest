// 화면5(ERP)의 두뇌. 계약서 8항목의 핵심 로직이 여기 모여 있다.
// ② 출석완료 → Settlements 실시간 재계산 · ③ 품질평가 → 가점/감점 반영 (핵심 연결 로직 2·3번)
//
// ⚠️ 프라이버시 벽 (권한 ③): 관리자는 고객의 감정·스트레스 원본을 절대 볼 수 없다.
// 그래서 이 파일은 assessments 표를 어떤 함수에서도 조회하지 않는다 —
// B2C 쪽 정보는 recommendations 의 추천콘텐츠(프로그램명)까지만 가져온다.
import * as db from "./db";
import { DEMO_INSTRUCTORS, ensureSeeded } from "./seed";
import type {
  Assignment,
  Attendance,
  AttendanceAlert,
  BizDocument,
  DocumentType,
  ElectronicApproval,
  Instructor,
  QualityEvaluation,
  Settlement,
} from "./types";

// ── 급여 규칙 (스펙 확정값) ──────────────────────
export const STANDARD_HOURS = 2; // 표준시간
export const WITHHOLDING_RATE = 0.033; // 원천징수 3.3% (사업소득)
export const POINT_KRW = 10000; // 가점·감점 1점 = 1만원 환산

export interface ScoreItem {
  label: string;
  points: number;
}
// 평가 항목 v2 (2026-07-05 대표 확정)
export const MERIT_ITEMS: ScoreItem[] = [
  { label: "수업준비 우수", points: 1 },
  { label: "고객만족 최고", points: 2 },
  { label: "추가강의요청", points: 1 },
];
export const DEMERIT_ITEMS: ScoreItem[] = [
  { label: "지각", points: 1 },
  { label: "준비미흡", points: 1 },
  { label: "컴플레인", points: 2 },
];

// 장기 확장 (계약 ③⑥ — 이번엔 구조만 열어둠)
export const LONG_TERM_ITEMS = [
  "이메일 그룹화",
  "업무보고 게시판",
  "강사용 모바일 앱 (Android/iOS)",
  "GPS 자동 체크인",
  "카카오 알림톡 실제 발송",
  "결제 API",
];

// ── 관리자 계정 (MVP 데모: admin/1234 — 실서비스 전 Supabase auth 로 교체, 06-decisions.md) ──
const ADMIN_KEY = "mbsk:admin";

export function isAdmin(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ADMIN_KEY) === "1";
}
/** admin 계정 로그인 — 맞으면 관리자 플래그를 저장하고 true (앞뒤 공백·대소문자는 눈감아 준다) */
export function loginAdmin(id: string, password: string): boolean {
  if (id.trim().toLowerCase() === "admin" && password.trim() === "1234") {
    window.localStorage.setItem(ADMIN_KEY, "1");
    return true;
  }
  return false;
}
export function exitAdmin(): void {
  window.localStorage.removeItem(ADMIN_KEY);
}

// ── 공용 도우미 ─────────────────────────────────
export function monthOf(iso: string): string {
  // 저장은 UTC ISO 지만 정산 년월은 한국(로컬) 시간 기준으로 묶는다 — 월초 새벽에 전월로 밀리지 않게
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function formatKRW(n: number): string {
  return n.toLocaleString("ko-KR") + "원";
}
function pointsFor(labels: string[], items: ScoreItem[]): number {
  let sum = 0;
  for (const l of labels) {
    const item = items.find((i) => i.label === l);
    if (item !== undefined) sum += item.points;
  }
  return sum;
}

// ── 섹션1: 강사 목록·통계·등록·승인 (계약 ③④) ────
export async function listInstructors(): Promise<Instructor[]> {
  await ensureSeeded();
  return db.list("instructors");
}

export interface InstructorStat {
  instructor: Instructor;
  monthAssigned: number; // 이번 달 배정 건수
  monthCompleted: number; // 이번 달 출결완료 건수
  netScore: number; // 누적평가점수 = 누적가점 − 누적감점
}

/** 섹션1 표 데이터 — 표마다 한 번씩만 읽어 집계 (N+1 금지) */
export async function listInstructorStats(): Promise<InstructorStat[]> {
  const instructors = await listInstructors();
  const [assignments, attendances] = [await db.list("assignments"), await db.list("attendances")];
  const thisMonth = monthOf(new Date().toISOString());
  return instructors.map((instructor) => {
    const mine = assignments.filter(
      (a) => a.instructor_id === instructor.id && a.status !== "취소" && monthOf(a.lecture_at) === thisMonth
    );
    const ids = mine.map((a) => a.id);
    const completed = attendances.filter((t) => ids.includes(t.assignment_id) && t.status === "완료").length;
    return {
      instructor,
      monthAssigned: mine.length,
      monthCompleted: completed,
      netScore: instructor.merit_points - instructor.demerit_points,
    };
  });
}

export async function registerInstructor(input: {
  name: string;
  specialty: string;
  grade: string;
  hourly_rate: number;
  bank_account: string;
}): Promise<Instructor> {
  return db.insert("instructors", {
    ...input,
    merit_points: 0,
    demerit_points: 0,
    status: "승인대기",
  });
}

export async function approveInstructor(id: number): Promise<void> {
  await db.update("instructors", id, { status: "활성" });
}

// ── 섹션3: 배정·출결·3단계 알림 (계약 ④) ─────────
export interface AssignmentDetail {
  assignment: Assignment;
  instructor: Instructor | null;
  attendance: Attendance | null;
  alerts: AttendanceAlert[];
  program: string; // recommendations.추천콘텐츠 — 여기까지만 (감정·스트레스 원본 금지)
}

/** 배정 목록 + 강사·출결·알림을 한 번에 (N+1 금지: 표마다 한 번씩만 읽는다) */
export async function listAssignmentsDetailed(): Promise<AssignmentDetail[]> {
  const [assignments, instructors, attendances, alerts, recs] = [
    await db.list("assignments"),
    await db.list("instructors"),
    await db.list("attendances"),
    await db.list("attendance_alerts"),
    await db.list("recommendations"),
  ];
  return assignments
    .slice()
    .sort((a, b) => (a.lecture_at < b.lecture_at ? 1 : -1))
    .map((assignment) => {
      const instructor = instructors.find((i) => i.id === assignment.instructor_id) ?? null;
      const attendance = attendances.find((t) => t.assignment_id === assignment.id) ?? null;
      const myAlerts = alerts.filter((l) => l.assignment_id === assignment.id);
      const rec = recs.find((r) => r.id === assignment.recommendation_id);
      return {
        assignment,
        instructor,
        attendance,
        alerts: myAlerts,
        program: rec !== undefined ? rec.content : "기업 웰니스 프로그램",
      };
    });
}

/** 발송 예정 시각이 지난 '대기' 알림을 '발송됨'으로 (알림톡 연동 전 시뮬레이션). 처리 건수 반환 */
export async function sweepAlerts(): Promise<number> {
  const now = new Date().toISOString();
  const due = await db.where("attendance_alerts", (l) => l.status === "대기" && l.scheduled_send_time <= now);
  for (const l of due) {
    await db.update("attendance_alerts", l.id, { sent: true, status: "발송됨" });
  }
  return due.length;
}

// ── 섹션2: 3단계 출결 알림 (펑크 예방 핵심) ───────
export interface AlertDetail {
  alert: AttendanceAlert;
  instructorName: string;
  company: string;
  lectureAt: string; // 강의일시 (ISO)
}

/** 알림 표 데이터 — 발송예정시각 오름차순 */
export async function listAlertsDetailed(): Promise<AlertDetail[]> {
  const [alerts, assignments, instructors] = [
    await db.list("attendance_alerts"),
    await db.list("assignments"),
    await db.list("instructors"),
  ];
  return alerts
    .slice()
    .sort((a, b) => (a.scheduled_send_time < b.scheduled_send_time ? -1 : 1))
    .map((alert) => {
      const assignment = assignments.find((a) => a.id === alert.assignment_id) ?? null;
      const instructor = instructors.find((i) => i.id === alert.instructor_id) ?? null;
      return {
        alert,
        instructorName: instructor !== null ? instructor.name : "미배정",
        company: assignment !== null ? assignment.company : "-",
        lectureAt: assignment !== null ? assignment.lecture_at : alert.scheduled_send_time,
      };
    });
}

/** 카카오 알림톡에 실릴 실제 발송 문구 (알림 종류별로 다르게) */
export function alertMessage(type: AttendanceAlert["alert_type"], instructorName: string, company: string, lectureAt: string): string {
  const dt = new Date(lectureAt);
  const full = dt.toLocaleString("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
  const time = dt.toLocaleString("ko-KR", { hour: "numeric", minute: "2-digit" });
  if (type === "3일전") {
    return `안녕하세요 ${instructorName}님, ${company} 강의가 3일 후 ${full}에 예정되어 있습니다. 확인 부탁드립니다.`;
  }
  if (type === "3시간전") {
    return `${instructorName}님, 오늘 ${time}에 시작하는 ${company} 강의 3시간 전입니다. 이동과 준비 부탁드립니다.`;
  }
  return `${instructorName}님, ${company} 강의 시작 30분 전입니다. 강의장 도착 후 체크인 부탁드립니다.`;
}

/** [시뮬레이션 발송] — 발송 기록 (실발송 연동 시 이 함수 안쪽만 교체) */
export async function markAlertSent(alertId: number): Promise<void> {
  await db.update("attendance_alerts", alertId, { sent: true, status: "발송됨" });
}

/** [출석완료] — 출결 갱신 후 해당 강사·해당 월 정산을 즉시 재계산 (핵심 연결 로직 2번) */
export async function completeAttendance(attendanceId: number): Promise<void> {
  const att = await db.get("attendances", attendanceId);
  if (att === null || att.status === "완료") return;
  const assignment = await db.get("assignments", att.assignment_id);
  if (assignment === null) return;
  const start = new Date(assignment.lecture_at);
  const end = new Date(start.getTime() + STANDARD_HOURS * 3600000);
  await db.update("attendances", attendanceId, {
    check_in_time: start.toISOString(),
    check_out_time: end.toISOString(),
    status: "완료",
  });
  await db.update("assignments", assignment.id, { status: "완료" });
  await recalcSettlement(assignment.instructor_id, monthOf(assignment.lecture_at));
}

// ── 섹션4: 품질평가 (계약 ④, 핵심 연결 로직 3번) ──
export async function getEvaluation(assignmentId: number): Promise<QualityEvaluation | null> {
  const rows = await db.where("quality_evaluations", (q) => q.assignment_id === assignmentId);
  return rows.length > 0 ? rows[0] : null;
}

/** 평가 저장(있으면 수정) → 강사 누적 가점·감점 재집계 → 정산 재계산 */
export async function saveEvaluation(
  assignmentId: number,
  meritLabels: string[],
  demeritLabels: string[]
): Promise<QualityEvaluation> {
  const assignment = await db.get("assignments", assignmentId);
  if (assignment === null) throw new Error("배정을 찾을 수 없습니다.");
  const merit = pointsFor(meritLabels, MERIT_ITEMS);
  const demerit = pointsFor(demeritLabels, DEMERIT_ITEMS);
  const net = merit - demerit;
  const existing = await getEvaluation(assignmentId);
  let saved: QualityEvaluation;
  if (existing !== null) {
    const updated = await db.update("quality_evaluations", existing.id, {
      merit_items: meritLabels,
      demerit_items: demeritLabels,
      net_score: net,
    });
    saved = updated !== null ? updated : existing;
  } else {
    saved = await db.insert("quality_evaluations", {
      assignment_id: assignmentId,
      instructor_id: assignment.instructor_id,
      merit_items: meritLabels,
      demerit_items: demeritLabels,
      net_score: net,
    });
  }
  // 강사 누적은 전체 평가에서 다시 합산 (수정해도 중복 누적이 없게)
  const all = await db.where("quality_evaluations", (q) => q.instructor_id === assignment.instructor_id);
  let meritTotal = 0;
  let demeritTotal = 0;
  for (const q of all) {
    meritTotal += pointsFor(q.merit_items, MERIT_ITEMS);
    demeritTotal += pointsFor(q.demerit_items, DEMERIT_ITEMS);
  }
  await db.update("instructors", assignment.instructor_id, {
    merit_points: meritTotal,
    demerit_points: demeritTotal,
  });
  await recalcSettlement(assignment.instructor_id, monthOf(assignment.lecture_at));
  return saved;
}

// ── 섹션5: 급여정산 — 복합 강의료 (계약 ④) ────────
// 기본강의료 = 출결완료건수 × 2시간 × 시간당단가
// 세전 = 기본 + 가점금액 − 감점금액 · 실지급 = 세전 × (1 − 0.033)
export async function recalcSettlement(instructorId: number, month: string): Promise<Settlement | null> {
  const instructor = await db.get("instructors", instructorId);
  if (instructor === null) return null;
  const myMonthAssignments = await db.where(
    "assignments",
    (a) => a.instructor_id === instructorId && monthOf(a.lecture_at) === month
  );
  const ids = myMonthAssignments.map((a) => a.id);
  const doneAttendances = await db.where(
    "attendances",
    (t) => ids.includes(t.assignment_id) && t.status === "완료"
  );
  const doneIds = doneAttendances.map((t) => t.assignment_id);
  const evals = await db.where("quality_evaluations", (q) => doneIds.includes(q.assignment_id));
  let meritPts = 0;
  let demeritPts = 0;
  for (const q of evals) {
    meritPts += pointsFor(q.merit_items, MERIT_ITEMS);
    demeritPts += pointsFor(q.demerit_items, DEMERIT_ITEMS);
  }
  const completedCount = doneAttendances.length;
  const basePay = completedCount * STANDARD_HOURS * instructor.hourly_rate;
  const meritAmount = meritPts * POINT_KRW;
  const demeritAmount = demeritPts * POINT_KRW;
  const pretax = basePay + meritAmount - demeritAmount;
  const withholding = Math.round(pretax * WITHHOLDING_RATE);
  const patch = {
    completed_count: completedCount,
    base_pay: basePay,
    merit_amount: meritAmount,
    demerit_amount: demeritAmount,
    pretax,
    withholding,
    net_pay: pretax - withholding,
  };
  const existing = await db.where("settlements", (s) => s.instructor_id === instructorId && s.month === month);
  if (existing.length > 0) {
    return db.update("settlements", existing[0].id, patch);
  }
  return db.insert("settlements", { instructor_id: instructorId, month, ...patch });
}

export interface SettlementDetail {
  settlement: Settlement;
  instructor: Instructor | null;
}

export async function listSettlementsDetailed(): Promise<SettlementDetail[]> {
  const [settlements, instructors] = [await db.list("settlements"), await db.list("instructors")];
  return settlements
    .slice()
    .sort((a, b) => (a.month < b.month ? 1 : -1))
    .map((settlement) => ({
      settlement,
      instructor: instructors.find((i) => i.id === settlement.instructor_id) ?? null,
    }));
}

// ── 섹션6·7: 영업지원 문서 — 견적·제안·QR설문 (계약 ⑤) ──

/** 견적서 자동작성 — 기업명·인원·희망일시만 넣으면 초안 생성 (강사 수 = 인원 20명당 1명, 강사당 2시간 × 80,000원) */
export async function createQuoteDraft(input: {
  company: string;
  headcount: number;
  preferred_at: string; // ISO
}): Promise<BizDocument> {
  const instructorCount = Math.max(1, Math.ceil(input.headcount / 20));
  const RATE = 80000; // 견적 기준 단가 (시니어)
  const price = instructorCount * STANDARD_HOURS * RATE;
  const when = new Date(input.preferred_at).toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const content = `${input.company} 견적서 초안 — 인원 ${input.headcount}명 · 희망일시 ${when} · 강사 ${instructorCount}명 × 2시간 × ${formatKRW(RATE)} = 총 ${formatKRW(price)}`;
  return db.insert("documents", { type: "견적서", assignment_id: 0, content, status: "작성됨" });
}

export async function createDocument(type: DocumentType, assignmentId: number): Promise<BizDocument> {
  const assignment = await db.get("assignments", assignmentId);
  if (assignment === null) throw new Error("배정을 찾을 수 없습니다.");
  const instructor = await db.get("instructors", assignment.instructor_id);
  const rec = await db.get("recommendations", assignment.recommendation_id);
  const program = rec !== null ? rec.content : "기업 웰니스 프로그램";
  const instructorName = instructor !== null ? instructor.name : "미배정";
  const price = instructor !== null ? instructor.hourly_rate * STANDARD_HOURS : 0;
  let content = "";
  let status = "작성됨";
  if (type === "견적서") {
    content = `${assignment.company} · ${program} · 강사 ${instructorName} · 견적 ${formatKRW(price)} (표준 2시간)`;
  } else if (type === "제안서") {
    content = `${assignment.company} 맞춤 웰니스 제안 — ${program}. 기대효과: 스트레스 완화·집중력 회복·조직 만족도 향상.`;
  } else {
    content = `만족도 QR설문 · ${assignment.company} · 응답 링크: https://mbsk.kr/s/${assignmentId}`;
    status = "수집중";
  }
  return db.insert("documents", { type, assignment_id: assignmentId, content, status });
}

export interface DocumentDetail {
  doc: BizDocument;
  assignment: Assignment | null;
}

export async function listDocumentsDetailed(): Promise<DocumentDetail[]> {
  const [documents, assignments] = [await db.list("documents"), await db.list("assignments")];
  return documents
    .slice()
    .reverse()
    .map((doc) => ({
      doc,
      assignment: assignments.find((a) => a.id === doc.assignment_id) ?? null,
    }));
}

// ── 섹션8: 전자결재 (계약 ⑧) ─────────────────────
export async function submitApproval(
  documentId: number,
  requester: string,
  approver: string
): Promise<ElectronicApproval> {
  const approval = await db.insert("electronic_approvals", {
    document_id: documentId,
    requester,
    approver,
    status: "대기",
    approved_at: null,
  });
  await db.update("documents", documentId, { status: "결재대기" });
  return approval;
}

export interface ApprovalDetail {
  approval: ElectronicApproval;
  doc: BizDocument | null;
}

export async function listApprovalsDetailed(): Promise<ApprovalDetail[]> {
  const [approvals, documents] = [await db.list("electronic_approvals"), await db.list("documents")];
  return approvals
    .slice()
    .reverse()
    .map((approval) => ({
      approval,
      doc: documents.find((d) => d.id === approval.document_id) ?? null,
    }));
}

export async function decideApproval(approvalId: number, decision: "승인" | "반려"): Promise<void> {
  const approval = await db.get("electronic_approvals", approvalId);
  if (approval === null || approval.status !== "대기") return;
  await db.update("electronic_approvals", approvalId, {
    status: decision,
    approved_at: new Date().toISOString(),
  });
  await db.update("documents", approval.document_id, {
    status: decision === "승인" ? "결재완료" : "반려",
  });
}

// ── 데모 시드 — 더미 강사 3명으로 전 섹션 예시 (브라우저당 1회) ──
// 김마인드 정산이 대표 예시와 일치하도록 설계: 4건 × 2h × 100,000 = 800,000 /
// 가점 +2점(고객만족 최고) = +20,000 / 감점 −1점(지각) = −10,000 → 세전 810,000 → 실지급 783,270
const DEMO_KEY = "mbsk:demo_seeded";

function demoDate(dayOffset: number, hour: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function insertDemoAssignment(
  instructorId: number,
  company: string,
  lecture: Date,
  done: boolean,
  withAlerts: boolean
): Promise<Assignment> {
  const assignment = await db.insert("assignments", {
    instructor_id: instructorId,
    recommendation_id: 0, // 데모 — B2C 미연결
    company,
    lecture_at: lecture.toISOString(),
    planned_hours: STANDARD_HOURS,
    status: done ? "완료" : "예정",
  });
  await db.insert("attendances", {
    assignment_id: assignment.id,
    scheduled_date: lecture.toISOString(),
    check_in_time: done ? lecture.toISOString() : null,
    check_out_time: done ? new Date(lecture.getTime() + STANDARD_HOURS * 3600000).toISOString() : null,
    gps_check_in: false,
    status: done ? "완료" : "예정",
  });
  if (withAlerts) {
    const offsets: Array<{ type: AttendanceAlert["alert_type"]; minutes: number }> = [
      { type: "3일전", minutes: 3 * 24 * 60 },
      { type: "3시간전", minutes: 3 * 60 },
      { type: "30분전", minutes: 30 },
    ];
    for (const o of offsets) {
      const at = new Date(lecture.getTime() - o.minutes * 60000);
      const past = at.getTime() <= Date.now(); // 이미 지난 알림은 발송됨 상태로
      await db.insert("attendance_alerts", {
        assignment_id: assignment.id,
        instructor_id: instructorId,
        alert_type: o.type,
        scheduled_send_time: at.toISOString(),
        sent: past,
        status: past ? "발송됨" : "대기",
      });
    }
  }
  return assignment;
}

// Strict Mode(개발 모드)가 이펙트를 2번 돌려도 시드가 한 번만 돌게 — 진행 중인 약속을 재사용
let demoSeedInFlight: Promise<void> | null = null;

/** 전 섹션이 첫 화면부터 예시로 차 있게 하는 데모 시드. 셸이 관리자 로그인 직후 호출한다. */
export function ensureDemoSeeded(): Promise<void> {
  if (demoSeedInFlight === null) {
    demoSeedInFlight = seedDemo();
  }
  return demoSeedInFlight;
}

async function seedDemo(): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.localStorage.getItem(DEMO_KEY) === "1") return;
  await ensureSeeded();
  // 강사 3명 보장 — 기존 창고에 다른 강사가 있어도 이름으로 찾고 없으면 추가
  const existing = await db.list("instructors");
  const ensureInstructor = async (spec: (typeof DEMO_INSTRUCTORS)[number]): Promise<Instructor> => {
    const found = existing.find((i) => i.name === spec.name);
    if (found !== undefined) return found;
    return db.insert("instructors", {
      ...spec,
      bank_account: "미등록",
      merit_points: 0,
      demerit_points: 0,
      status: "활성",
    });
  };
  const kim = await ensureInstructor(DEMO_INSTRUCTORS[0]);
  const lee = await ensureInstructor(DEMO_INSTRUCTORS[1]);
  const park = await ensureInstructor(DEMO_INSTRUCTORS[2]);

  // 김마인드 — 이번 달 완료 4건 (첫 건만 알림 3건 발송됨 예시)
  const today = new Date().getDate();
  const companies = ["한빛테크", "누리금융", "그린바이오", "다온컴퍼니"];
  const kimDone: Assignment[] = [];
  for (let k = 0; k < 4; k += 1) {
    const lecture = new Date();
    lecture.setDate(Math.max(1, today - (k + 1)));
    lecture.setHours(10 + (k % 2) * 4, 0, 0, 0);
    kimDone.push(await insertDemoAssignment(kim.id, companies[k], lecture, true, k === 0));
  }
  // 평가 예시 → 강사 누적·정산 자동 반영 (핵심 연결 로직 3번 재사용)
  await saveEvaluation(kimDone[0].id, ["고객만족 최고"], []);
  await saveEvaluation(kimDone[1].id, [], ["지각"]);

  // 이바디 — 5일 뒤 예정 (알림 3건 대기) / 박소울 — 내일 14시 예정 (3일전 알림은 이미 지나 발송됨)
  await insertDemoAssignment(lee.id, "서울웰니스센터", demoDate(5, 10), false, true);
  await insertDemoAssignment(park.id, "미래에듀", demoDate(1, 14), false, true);

  // 문서·결재 예시: 견적서 자동작성 → 결재 상신(섹션8 대기 1건), QR설문 1건
  const quote = await createQuoteDraft({
    company: "그로우앤컴퍼니",
    headcount: 40,
    preferred_at: demoDate(10, 10).toISOString(),
  });
  await submitApproval(quote.id, "운영팀", "대표");
  await createDocument("QR설문", kimDone[0].id);

  window.localStorage.setItem(DEMO_KEY, "1");
}
