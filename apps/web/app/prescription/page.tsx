"use client";
// S3 — AI 맞춤처방전. 최근 진단을 근거로 처방 카드 3장(개인 콘텐츠·기업 프로그램·리트릿)을 보여준다.
// 3-2 핵심: 기업 프로그램 신청 확정 시 강사 배정·출결·자동알림 3건이 만들어지고 결과 박스로 보여준다.
import Link from "next/link";
import { useEffect, useState } from "react";
import * as db from "../../lib/db";
import { completeRecommendation, latestPrescription, POINTS } from "../../lib/logic";
import { getCurrentUser } from "../../lib/session";
import type {
  Assessment,
  Assignment,
  AttendanceAlert,
  Instructor,
  Recommendation,
  RecType,
  User,
} from "../../lib/types";

// 처방 유형별 브랜드 배지·버튼 문구
const CARD: Record<RecType, { badge: string; badgeClass: string; button: string }> = {
  "개인 콘텐츠": { badge: "🌱 MAPULI Practice", badgeClass: "bg-peach text-cocoa", button: "지금 시작하기" },
  "기업 프로그램": { badge: "🏢 마인드바디소울", badgeClass: "bg-terra text-white", button: "우리 회사에 신청하기" },
  리트릿: { badge: "🌿 ANIMA", badgeClass: "bg-olive text-white", button: "리트릿 신청하기" },
};

// 기업 프로그램 배정 결과 (신청 직후 반환값 또는 새로고침 후 재조회)
interface BookingInfo {
  assignment: Assignment;
  instructor: Instructor | null;
  alerts: AttendanceAlert[];
}

const BTN_PRIMARY =
  "rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep disabled:opacity-40";
const BTN_SECONDARY = "rounded-full border border-sand bg-white px-5 py-2.5 text-cocoa transition hover:bg-sand";
const CARD_BOX = "rounded-3xl border border-sand bg-white/80 p-6 shadow-sm";

// "7월 11일 (토) 오전 10시 · 2시간" 꼴로
function lectureText(a: Assignment): string {
  const when = new Date(a.lecture_at).toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
  });
  return `강의일시: ${when} · ${a.planned_hours}시간`;
}

// 알림 발송 예정 시각을 "7. 8. 10:00" 꼴로
function alertTime(iso: string): string {
  return new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function PrescriptionPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<{ assessment: Assessment; recommendations: Recommendation[] } | null>(null);
  const [bookings, setBookings] = useState<Record<number, BookingInfo | undefined>>({});
  const [openId, setOpenId] = useState<number | null>(null); // 회사명 입력이 펼쳐진 카드
  const [company, setCompany] = useState("");
  const [companyNotice, setCompanyNotice] = useState(false); // 60자 초과 잘라냄 안내
  const [busyId, setBusyId] = useState<number | null>(null); // 처리 중인 카드
  const [failId, setFailId] = useState<number | null>(null); // 실패한 카드

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);
      if (u !== null) {
        const p = await latestPrescription(u.id);
        setData(p);
        if (p !== null) {
          // 새로고침 후에도 완료된 기업 프로그램의 배정 결과를 되살린다
          const restored: Record<number, BookingInfo> = {};
          for (const rec of p.recommendations) {
            if (rec.rec_type === "기업 프로그램" && rec.completed) {
              const found = await db.where("assignments", (a) => a.recommendation_id === rec.id);
              if (found.length > 0) {
                const assignment = found[0];
                restored[rec.id] = {
                  assignment,
                  instructor: await db.get("instructors", assignment.instructor_id),
                  alerts: await db.where("attendance_alerts", (al) => al.assignment_id === assignment.id),
                };
              }
            }
          }
          setBookings(restored);
        }
      }
      setLoading(false);
    })();
  }, []);

  // 회사명 입력 — 60자 초과는 잘라내고 안내
  function onCompanyChange(value: string) {
    if (value.length > 60) {
      setCompany(value.slice(0, 60));
      setCompanyNotice(true);
    } else {
      setCompany(value);
      setCompanyNotice(false);
    }
  }

  // 처방 실행: 완료 표시 + 포인트 적립. 기업 프로그램이면 배정 결과까지 받는다.
  async function run(rec: Recommendation, companyName?: string) {
    if (user === null || busyId !== null) return;
    setBusyId(rec.id);
    setFailId(null);
    try {
      const result = await completeRecommendation(rec.id, user.id, companyName);
      if (result !== null && result.booking !== null) {
        const b = result.booking;
        setBookings((prev) => ({
          ...prev,
          [rec.id]: { assignment: b.assignment, instructor: b.instructor, alerts: b.alerts },
        }));
      }
      // 이미 완료(null 반환)여도 화면은 완료 상태로 잠근다 — 중복 적립 없음
      setData((prev) =>
        prev === null
          ? prev
          : {
              ...prev,
              recommendations: prev.recommendations.map((r) => (r.id === rec.id ? { ...r, completed: true } : r)),
            }
      );
    } catch {
      setFailId(rec.id);
    }
    setBusyId(null);
  }

  // 로딩: 카드 3장 자리에 뼈대
  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 rounded-3xl bg-sand" />
          ))}
        </div>
      </main>
    );
  }

  // 권한 없음: 미로그인
  if (user === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className={`${CARD_BOX} text-center`}>
          <h1 className="text-2xl font-semibold text-cocoa">로그인이 필요해요</h1>
          <p className="mt-2 text-mocha">처방전은 로그인 후에 볼 수 있어요.</p>
          <Link href="/" className={`${BTN_PRIMARY} mt-6 inline-block`}>
            로그인하러 가기
          </Link>
        </div>
      </main>
    );
  }

  // 비었을 때: 진단이 없음
  if (data === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className={`${CARD_BOX} text-center`}>
          <h1 className="text-2xl font-semibold text-cocoa">아직 진단이 없어요</h1>
          <p className="mt-2 text-mocha">3분이면 충분해요.</p>
          <Link href="/assessment" className={`${BTN_PRIMARY} mt-6 inline-block`}>
            진단하러 가기
          </Link>
        </div>
      </main>
    );
  }

  const a = data.assessment;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-cocoa">{user.name}님을 위한 오늘의 처방전</h1>
      {/* 진단 요약 칩 3개 */}
      <div className="mt-3 flex flex-wrap gap-2 text-sm text-cocoa">
        {[a.emotion, `스트레스 ${a.stress_score}점`, `수면 ${a.sleep_quality}`].map((chip) => (
          <span key={chip} className="rounded-full border border-sand bg-white px-4 py-2">
            {chip}
          </span>
        ))}
      </div>

      <div className="mt-6 space-y-6">
        {data.recommendations.map((rec) => {
          const card = CARD[rec.rec_type];
          const pts = POINTS[rec.rec_type];
          const booking = bookings[rec.id];
          return (
            <article key={rec.id} className={CARD_BOX}>
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${card.badgeClass}`}>
                {card.badge}
              </span>
              <h2 className="mt-3 text-lg font-semibold text-cocoa">{rec.content}</h2>
              <p className="mt-2 border-l-2 border-sand pl-3 text-mocha">“{rec.ai_message}”</p>

              {rec.completed ? (
                <span className="mt-4 inline-block rounded-full bg-sage px-4 py-2 text-sm font-medium text-white">
                  완료 · +{pts}P 적립
                </span>
              ) : rec.rec_type === "기업 프로그램" && openId === rec.id ? (
                // 3-2: 회사명 입력 → 신청 확정
                <div className="mt-4 space-y-2">
                  <input
                    className="w-full rounded-2xl border border-sand bg-white px-4 py-3 outline-none focus:border-terra"
                    placeholder="회사명을 입력해 주세요"
                    value={company}
                    onChange={(e) => onCompanyChange(e.target.value)}
                  />
                  {companyNotice ? (
                    <p className="text-sm text-terra-deep">회사명은 60자까지만 받을 수 있어 넘친 부분을 잘라냈어요.</p>
                  ) : null}
                  <p className="text-sm text-mocha">비워두고 확정하면 “미정 (영업팀 확인 예정)”으로 접수돼요.</p>
                  <button className={BTN_PRIMARY} disabled={busyId !== null} onClick={() => run(rec, company)}>
                    신청 확정
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-terra-deep">+{pts}P</span>
                  <button
                    className={BTN_PRIMARY}
                    disabled={busyId !== null}
                    onClick={() => (rec.rec_type === "기업 프로그램" ? setOpenId(rec.id) : run(rec))}
                  >
                    {card.button}
                  </button>
                </div>
              )}

              {/* 실패: 버튼은 위에서 이미 복구된 상태 */}
              {failId === rec.id ? (
                <p className="mt-2 text-sm text-terra-deep">처리에 실패했어요. 다시 눌러주세요.</p>
              ) : null}

              {/* 3-2: 배정 결과 박스 (새로고침에도 유지) */}
              {rec.completed && rec.rec_type === "기업 프로그램" && booking !== undefined ? (
                <div className="mt-4 space-y-1 rounded-2xl bg-sand p-4 text-sm text-cocoa">
                  {booking.instructor !== null ? (
                    <p className="font-medium">
                      {booking.instructor.name} 강사님 ({booking.instructor.specialty}) 이 배정되었어요
                    </p>
                  ) : null}
                  <p>{lectureText(booking.assignment)}</p>
                  <p>
                    자동 알림 {booking.alerts.length}건이 예약되었어요:{" "}
                    {booking.alerts.map((al) => `${al.alert_type} ${alertTime(al.scheduled_send_time)}`).join(" · ")}
                  </p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className={`${BTN_PRIMARY} inline-block`}>
          내 성장 보기 →
        </Link>
        <Link href="/assessment" className={`${BTN_SECONDARY} inline-block`}>
          다시 진단하기
        </Link>
      </div>
    </main>
  );
}
