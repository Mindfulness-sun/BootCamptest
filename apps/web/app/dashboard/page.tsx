"use client";
// S4 — 성장·임팩트 대시보드. 내 수련이 레벨·포인트(성장)와 씨앗학교 시간(임팩트)으로 보인다.
import Link from "next/link";
import { useEffect, useState } from "react";
import * as db from "../../lib/db";
import { getCurrentUser } from "../../lib/session";
import { levelName } from "../../lib/logic";
import type { Assessment, Assignment, Growth, Recommendation, User } from "../../lib/types";

// 예약된 기업 클래스 + 강사 이름 묶음
interface ClassInfo {
  assignment: Assignment;
  instructorName: string;
}

// 막대 아래 날짜 표기 (M/D)
function monthDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const CARD = "rounded-3xl border border-sand bg-white/80 p-6 shadow-sm";
const PRIMARY_BTN =
  "inline-block rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep";

export default function DashboardPage() {
  const [status, setStatus] = useState<"loading" | "guest" | "error" | "ready">("loading");
  const [user, setUser] = useState<User | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);

  // 세션 확인 후 내 데이터를 전부 lib 경유로 읽는다 (렌더 중 localStorage 접근 금지)
  useEffect(() => {
    async function load() {
      try {
        const me = await getCurrentUser();
        if (me === null) {
          setStatus("guest");
          return;
        }
        setUser(me);

        const growthRows = await db.where("growth", (g) => g.user_id === me.id);
        setGrowth(growthRows.length > 0 ? growthRows[0] : null);

        const mine = await db.where("assessments", (a) => a.user_id === me.id);
        setAssessments(mine);

        const assessmentIds = mine.map((a) => a.id);
        const myRecs = await db.where("recommendations", (r) => assessmentIds.includes(r.assessment_id));
        setRecs(myRecs);

        const recIds = myRecs.map((r) => r.id);
        const upcoming = await db.where(
          "assignments",
          (a) => recIds.includes(a.recommendation_id) && a.status === "예정"
        );
        const infos: ClassInfo[] = [];
        for (const a of upcoming) {
          const instructor = await db.get("instructors", a.instructor_id);
          infos.push({ assignment: a, instructorName: instructor === null ? "미정" : instructor.name });
        }
        setClasses(infos);
        setStatus("ready");
      } catch {
        setStatus("error");
      }
    }
    load();
  }, []);

  // 로딩: 카드 자리 뼈대
  if (status === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-3xl bg-sand" />
          ))}
        </div>
      </main>
    );
  }

  // 권한 없음: 미로그인
  if (status === "guest") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className={`${CARD} text-center`}>
          <p className="text-2xl font-semibold">로그인이 필요해요</p>
          <p className="mt-2 text-mocha">성장 대시보드는 로그인 후에 볼 수 있어요.</p>
          <Link href="/" className={`${PRIMARY_BTN} mt-6`}>
            로그인하러 가기
          </Link>
        </div>
      </main>
    );
  }

  // 실패: 데이터 읽기 예외
  if (status === "error" || user === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className={`${CARD} text-center`}>
          <p className="text-cocoa">불러오지 못했어요. 새로고침해 주세요.</p>
        </div>
      </main>
    );
  }

  const level = growth !== null ? growth.level : 1;
  const points = growth !== null ? growth.points : 0;
  const hours = growth !== null ? growth.seed_school_hours : 0;
  const progress = points % 100; // 100P 마다 다음 레벨
  const recent = assessments.slice(-7); // 오래된 → 최신
  const doneRecs = recs.filter((r) => r.completed);
  const donePersonal = doneRecs.filter((r) => r.rec_type === "개인 콘텐츠").length;
  const doneCorporate = doneRecs.filter((r) => r.rec_type === "기업 프로그램").length;
  const doneRetreat = doneRecs.filter((r) => r.rec_type === "리트릿").length;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold">성장 대시보드</h1>
      <p className="mt-1 text-mocha">{user.name}님의 수련이 성장과 임팩트로 쌓이고 있어요.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* 1. 성장 카드 */}
        <section className={CARD}>
          <span className="inline-block rounded-full bg-olive-soft px-3 py-1 text-sm font-medium text-olive-deep">
            🌱 Lv.{level} {levelName(level)}
          </span>
          <p className="mt-3 text-4xl font-semibold text-cocoa">
            {points}
            <span className="ml-1 text-base font-medium text-mocha">P</span>
          </p>
          <div className="mt-4 h-2 rounded-full bg-sand">
            <div className="h-2 rounded-full bg-terra" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm text-mocha">다음 레벨까지 {100 - progress}P</p>
        </section>

        {/* 2. 임팩트 카드 (올리브그린 — 자연·성장) */}
        <section className={`${CARD} border-l-4 border-l-olive`}>
          <span className="text-2xl">🌿</span>
          <p className="mt-3 text-cocoa">
            내 수련 {points}포인트가 씨앗학교 아이들의 교육{" "}
            <strong className="text-olive-deep">{hours.toFixed(2)}시간</strong>이 됩니다
          </p>
          <p className="mt-3 text-sm text-mocha">고마운 건 고마운 줄 알고, 미안한 건 미안한 줄 아는 세상</p>
        </section>

        {assessments.length === 0 ? (
          // 비었을 때: 추이·기록 카드 대신 빈 상태
          <section className={`${CARD} text-center sm:col-span-2`}>
            <p className="text-lg font-semibold">첫 진단이 첫 씨앗이에요</p>
            <p className="mt-1 text-mocha">오늘의 마음 상태를 진단하면 성장이 시작돼요.</p>
            <Link href="/assessment" className={`${PRIMARY_BTN} mt-5`}>
              첫 진단 시작하기
            </Link>
          </section>
        ) : (
          <>
            {/* 3. 스트레스 추이 카드 — 최근 7개, div 높이로 막대 그리기 */}
            <section className={CARD}>
              <h2 className="font-semibold">스트레스 추이</h2>
              <div className="mt-4 flex items-end gap-2">
                {recent.map((a, i) => (
                  <div key={a.id} className="flex-1 text-center">
                    <div className="flex h-24 items-end">
                      <div
                        className={`w-full rounded-t-lg ${i === recent.length - 1 ? "bg-terra" : "bg-peach"}`}
                        style={{ height: `${a.stress_score * 10}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-mocha">{monthDay(a.created_at)}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. 기록 카드 */}
            <section className={CARD}>
              <h2 className="font-semibold">기록</h2>
              <p className="mt-3 text-cocoa">
                진단 {assessments.length}회 · 완료한 처방 {doneRecs.length}건
              </p>
              <p className="mt-1 text-sm text-mocha">
                개인 콘텐츠 {donePersonal} · 기업 {doneCorporate} · 리트릿 {doneRetreat}
              </p>
            </section>
          </>
        )}

        {/* 5. 다가오는 기업 클래스 카드 — 있을 때만 */}
        {classes.length > 0 ? (
          <section className={`${CARD} sm:col-span-2`}>
            <h2 className="font-semibold">다가오는 기업 클래스</h2>
            <ul className="mt-3 space-y-2">
              {classes.map((c) => (
                <li key={c.assignment.id} className="rounded-2xl bg-sand/50 px-4 py-3">
                  <p className="font-medium text-cocoa">{c.assignment.company}</p>
                  <p className="text-sm text-mocha">
                    {c.instructorName} 강사 ·{" "}
                    {new Date(c.assignment.lecture_at).toLocaleString("ko-KR", {
                      month: "long",
                      day: "numeric",
                      weekday: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {/* 6. 하단 주 버튼 — 화면4 [체크인] → 화면2 루프 (5단계 전체 연결) */}
      <div className="mt-8 text-center">
        <Link href="/assessment" className={PRIMARY_BTN}>
          오늘 체크인 — 상태 진단하기
        </Link>
      </div>
    </main>
  );
}
