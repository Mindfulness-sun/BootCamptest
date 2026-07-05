// 핵심 연결 로직 (두뇌).
// ① 진단 제출 → AI 맞춤처방 3종(개인 콘텐츠·기업 프로그램·리트릿) 생성
// ② 처방 완료 → 포인트 적립 → 레벨·씨앗학교 환산시간 갱신
// ③ '기업 프로그램' 선택 → 강사 배정 + 출결(예정) + 자동알림 3건(3일전/3시간전/30분전) 생성
// AI 메시지는 지금은 규칙 기반 문구다 — 나중에 packages/integrations/ai 로 교체 가능.
import * as db from "./db";
import { ensureSeeded } from "./seed";
import type {
  Assessment,
  Attendance,
  AttendanceAlert,
  Assignment,
  Instructor,
  Recommendation,
  RecType,
} from "./types";

// ── 포인트·레벨 규칙 ─────────────────────────────
// 100 포인트 = 씨앗학교 교육 1시간 후원 환산.
export const POINTS: Record<string, number> = {
  진단완료: 20,
  "개인 콘텐츠": 30,
  "기업 프로그램": 50,
  리트릿: 50,
};
export const LEVEL_NAMES = ["씨앗", "새싹", "줄기", "나무", "숲"];

export function levelOf(points: number): number {
  return Math.floor(points / 100) + 1;
}

export function levelName(level: number): string {
  return LEVEL_NAMES[Math.min(level, LEVEL_NAMES.length) - 1];
}

/** 포인트를 더하고 Users + Growth 를 함께 갱신한다. */
export async function addPoints(userId: number, delta: number): Promise<void> {
  const user = await db.get("users", userId);
  if (user === null) return;
  const points = user.points + delta;
  const level = levelOf(points);
  await db.update("users", userId, { points, level });
  const growthRows = await db.where("growth", (g) => g.user_id === userId);
  const patch = {
    points,
    level,
    seed_school_hours: Math.round(points) / 100,
    updated_at: new Date().toISOString(),
  };
  if (growthRows.length > 0) {
    await db.update("growth", growthRows[0].id, patch);
  } else {
    await db.insert("growth", { user_id: userId, ...patch });
  }
}

// ── ① 진단 → 처방 3종 ───────────────────────────

export interface AssessmentInput {
  emotion: string;
  stress_score: number;
  burnout_freq: string;
  tension_area: string;
  sleep_quality: string;
}

interface Prescription {
  rec_type: RecType;
  content: string;
  ai_message: string;
}

/** 진단 답변을 보고 3종 처방(콘텐츠·문구)을 고르는 규칙. */
export function buildPrescriptions(input: AssessmentInput): Prescription[] {
  const high = input.stress_score >= 7 || input.burnout_freq === "자주" || input.burnout_freq === "매일";

  let personal = "오늘의 마인드풀니스 기초 명상 10분";
  if (input.sleep_quality === "나쁨") personal = "잠들기 전 10분 바디스캔 명상";
  else if (input.tension_area === "목" || input.tension_area === "어깨") personal = `${input.tension_area}·어깨 이완 요가 15분`;
  else if (input.emotion === "불안") personal = "마음을 가라앉히는 4-7-8 호흡 명상 7분";
  else if (input.emotion === "무기력" || input.emotion === "우울") personal = "아침 감사 일기 + 걷기 명상 20분";

  const corporate = high
    ? "찾아가는 번아웃 회복 클래스 (마인드바디소울 전문 강사 파견, 2시간)"
    : "사무실에서 하는 낮은 스트레칭 클래스 (마인드바디소울 전문 강사 파견, 2시간)";

  const retreat = input.stress_score >= 8
    ? "ANIMA 프리미엄 리트릿 — 숲 명상과 1:1 세션, 2박 3일"
    : "ANIMA 원데이 마인드풀 리트릿 — 하루를 비우는 연습";

  const care = input.tension_area === "없음" ? "마음" : `${input.tension_area} 쪽에 쌓인 긴장`;
  return [
    {
      rec_type: "개인 콘텐츠",
      content: personal,
      ai_message: `오늘 "${input.emotion}"이라는 마음을 알아차려 주셔서 고맙습니다. ${care}부터 천천히 풀어봐요. 지금의 나에게 10분만 선물해 주세요.`,
    },
    {
      rec_type: "기업 프로그램",
      content: corporate,
      ai_message: high
        ? `스트레스 ${input.stress_score}점 — 혼자 버티지 않으셔도 됩니다. 일하는 자리로 전문가가 찾아가는 프로그램을 준비했어요.`
        : "지금의 균형을 지키는 게 가장 좋은 예방입니다. 동료들과 함께 쉼표를 찍어보세요.",
    },
    {
      rec_type: "리트릿",
      content: retreat,
      ai_message: "미안함과 고마움을 제대로 느끼려면, 잠시 멈추는 시간이 필요해요. 일상 밖에서 나를 다시 만나보세요.",
    },
  ];
}

// AI 분석 API (외부 API ①) — 키가 있으면 공감 메시지를 AI 문구로 교체하고,
// 키가 없거나 실패·지연되면 규칙 기반 문구를 그대로 쓴다 (데모는 항상 돌아간다).
async function withAiMessages(input: AssessmentInput, prescriptions: Prescription[]): Promise<Prescription[]> {
  try {
    const res = await fetch("/api/prescribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return prescriptions;
    const data = (await res.json()) as { ok?: boolean; messages?: Record<string, string> };
    if (data.ok !== true || data.messages === undefined) return prescriptions;
    const byType: Record<string, string | undefined> = {
      "개인 콘텐츠": data.messages.personal,
      "기업 프로그램": data.messages.corporate,
      리트릿: data.messages.retreat,
    };
    return prescriptions.map((p) => {
      const m = byType[p.rec_type];
      return typeof m === "string" && m.trim() !== "" ? { ...p, ai_message: m.trim() } : p;
    });
  } catch {
    return prescriptions;
  }
}

/** 진단 저장 + 처방 3종 생성(+AI 메시지) + 진단 포인트 적립. 화면2가 제출할 때 부른다. */
export async function submitAssessment(
  userId: number,
  input: AssessmentInput
): Promise<{ assessment: Assessment; recommendations: Recommendation[] }> {
  const prescriptions = await withAiMessages(input, buildPrescriptions(input));
  const assessment = await db.insert("assessments", {
    user_id: userId,
    emotion: input.emotion,
    stress_score: input.stress_score,
    burnout_freq: input.burnout_freq,
    tension_area: input.tension_area,
    sleep_quality: input.sleep_quality,
    type: "기본",
    created_at: new Date().toISOString(),
  });
  const recommendations: Recommendation[] = [];
  for (const p of prescriptions) {
    recommendations.push(
      await db.insert("recommendations", {
        assessment_id: assessment.id,
        rec_type: p.rec_type,
        content: p.content,
        ai_message: p.ai_message,
        completed: false,
        created_at: new Date().toISOString(),
      })
    );
  }
  await addPoints(userId, POINTS["진단완료"]);
  return { assessment, recommendations };
}

/** 가장 최근 진단과 그 처방들. 화면3·4가 쓴다. (없으면 null — 빈 상태 처리용) */
export async function latestPrescription(
  userId: number
): Promise<{ assessment: Assessment; recommendations: Recommendation[] } | null> {
  const mine = await db.where("assessments", (a) => a.user_id === userId);
  if (mine.length === 0) return null;
  const assessment = mine[mine.length - 1];
  const recommendations = await db.where("recommendations", (r) => r.assessment_id === assessment.id);
  return { assessment, recommendations };
}

// ── ②③ 처방 완료 → 포인트 / 기업 프로그램 자동 배정 ──

export interface CorporateBooking {
  assignment: Assignment;
  attendance: Attendance;
  alerts: AttendanceAlert[];
  instructor: Instructor;
}

const ALERT_OFFSETS: Array<{ type: AttendanceAlert["alert_type"]; minutes: number }> = [
  { type: "3일전", minutes: 3 * 24 * 60 },
  { type: "3시간전", minutes: 3 * 60 },
  { type: "30분전", minutes: 30 },
];

/** '기업 프로그램' 선택 시: 배정 → 출결(예정) → 자동알림 3건. 핵심 연결 로직 1번. */
async function createCorporateBooking(rec: Recommendation, company: string): Promise<CorporateBooking> {
  await ensureSeeded();
  // 재시도 안전장치: 같은 처방으로 이미 배정이 있으면 새로 만들지 않고 그대로 돌려준다
  const dup = await db.where("assignments", (a) => a.recommendation_id === rec.id);
  if (dup.length > 0) {
    const prev = dup[0];
    const prevInstructor = await db.get("instructors", prev.instructor_id);
    const prevAttendance = await db.where("attendances", (t) => t.assignment_id === prev.id);
    const prevAlerts = await db.where("attendance_alerts", (l) => l.assignment_id === prev.id);
    if (prevInstructor !== null && prevAttendance.length > 0) {
      return { assignment: prev, attendance: prevAttendance[0], alerts: prevAlerts, instructor: prevInstructor };
    }
  }
  // 승인 대기 중인 강사는 배정에서 제외 (계약 ③ 강사 등록 승인 로직)
  const instructors = (await db.list("instructors")).filter((i) => i.status !== "승인대기");
  if (instructors.length === 0) {
    throw new Error("배정 가능한 강사가 없습니다.");
  }
  const assignments = await db.list("assignments");
  // 배정이 가장 적은 강사에게 (간단한 나눠주기 규칙)
  let instructor = instructors[0];
  let best = Number.MAX_SAFE_INTEGER;
  for (const i of instructors) {
    const count = assignments.filter((a) => a.instructor_id === i.id && a.status !== "취소").length;
    if (count < best) {
      best = count;
      instructor = i;
    }
  }
  // 강의일시: 신청일 + 7일, 오전 10시
  const lecture = new Date();
  lecture.setDate(lecture.getDate() + 7);
  lecture.setHours(10, 0, 0, 0);

  const assignment = await db.insert("assignments", {
    instructor_id: instructor.id,
    recommendation_id: rec.id,
    company,
    lecture_at: lecture.toISOString(),
    planned_hours: 2,
    status: "예정",
  });
  const attendance = await db.insert("attendances", {
    assignment_id: assignment.id,
    scheduled_date: lecture.toISOString(),
    check_in_time: null,
    check_out_time: null,
    gps_check_in: false,
    status: "예정",
  });
  const alerts: AttendanceAlert[] = [];
  for (const o of ALERT_OFFSETS) {
    alerts.push(
      await db.insert("attendance_alerts", {
        assignment_id: assignment.id,
        instructor_id: instructor.id,
        alert_type: o.type,
        scheduled_send_time: new Date(lecture.getTime() - o.minutes * 60000).toISOString(),
        sent: false,
        status: "대기",
      })
    );
  }
  return { assignment, attendance, alerts, instructor };
}

/**
 * 처방 카드의 버튼을 눌렀을 때. 포인트 적립 + (기업 프로그램이면) 배정·출결·알림 자동 생성 후,
 * 완료 표시는 맨 마지막에 기록한다 — 중간에 실패해도 다시 누르면 이어서 처리되도록.
 * 이미 완료한 처방이면 아무것도 하지 않는다 (중복 클릭·중복 적립 방지).
 */
export async function completeRecommendation(
  recId: number,
  userId: number,
  company?: string
): Promise<{ earned: number; booking: CorporateBooking | null } | null> {
  const rec = await db.get("recommendations", recId);
  if (rec === null || rec.completed) return null;
  let booking: CorporateBooking | null = null;
  if (rec.rec_type === "기업 프로그램") {
    booking = await createCorporateBooking(rec, company !== undefined && company.trim() !== "" ? company.trim() : "미정 (영업팀 확인 예정)");
  }
  const earned = POINTS[rec.rec_type] ?? 0;
  await addPoints(userId, earned);
  await db.update("recommendations", recId, { completed: true });
  return { earned, booking };
}
