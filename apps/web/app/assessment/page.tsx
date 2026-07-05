"use client";
// S2 — AI 상태진단. 5문항을 한 화면에 하나씩(스텝형) 묻고, 제출하면 처방전으로 이동한다.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../lib/session";
import { submitAssessment } from "../../lib/logic";
import type { AssessmentInput } from "../../lib/logic";
import type { User } from "../../lib/types";

// 칩으로 답하는 4개 필드 (stress_score 만 슬라이더)
type ChipKey = "emotion" | "burnout_freq" | "tension_area" | "sleep_quality";

// 표시용 이모지 — 저장값(칩 텍스트)은 그대로 두고 화면에만 얹는다 (코치와의 티타임 감성)
const CHIP_EMOJI: Record<string, string> = {
  평온: "😌", 불안: "😟", 우울: "😔", 분노: "😤", 무기력: "😮‍💨",
  "거의 없음": "🌤️", 가끔: "⛅", 자주: "🌧️", 매일: "⛈️",
  목: "🧣", 어깨: "💪", 허리: "🪑", 머리: "🧠", 가슴: "🫁", 없음: "✨",
  좋음: "😴", 보통: "🌙", 나쁨: "🥱",
};

const STEPS: Array<{ key: ChipKey | "stress_score"; question: string; chips: string[] }> = [
  { key: "emotion", question: "지금 마음과 가장 가까운 단어는?", chips: ["평온", "불안", "우울", "분노", "무기력"] },
  { key: "stress_score", question: "요즘 스트레스는 몇 점인가요?", chips: [] },
  { key: "burnout_freq", question: "일이 벅차다고 느끼는 날은?", chips: ["거의 없음", "가끔", "자주", "매일"] },
  { key: "tension_area", question: "몸 어디가 가장 뭉쳐 있나요?", chips: ["목", "어깨", "허리", "머리", "가슴", "없음"] },
  { key: "sleep_quality", question: "요즘 잠은 어떤가요?", chips: ["좋음", "보통", "나쁨"] },
];

export default function AssessmentPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false); // 세션 확인이 끝났나
  const [step, setStep] = useState(0);
  // 뒤로 갔다 와도 답이 유지되도록 전부 컴포넌트 state 에 보관
  const [chipAnswers, setChipAnswers] = useState<Record<ChipKey, string | null>>({
    emotion: null,
    burnout_freq: null,
    tension_area: null,
    sleep_quality: null,
  });
  const [stress, setStress] = useState(5); // 슬라이더 기본값 5
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  // 세션 확인 — 렌더 중 localStorage 접근 금지라 useEffect 에서
  useEffect(() => {
    getCurrentUser().then((u) => {
      setUser(u);
      setChecked(true);
    });
  }, []);

  async function handleSubmit() {
    if (user === null) return;
    const { emotion, burnout_freq, tension_area, sleep_quality } = chipAnswers;
    if (emotion === null || burnout_freq === null || tension_area === null || sleep_quality === null) return;
    const input: AssessmentInput = { emotion, stress_score: stress, burnout_freq, tension_area, sleep_quality };
    setSubmitting(true);
    setFailed(false);
    try {
      await submitAssessment(user.id, input);
      router.push("/prescription");
    } catch {
      // 실패: 안내 문구를 띄우고 버튼을 복구한다
      setFailed(true);
      setSubmitting(false);
    }
  }

  // 로딩: 세션 확인 전
  if (!checked) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-mocha">불러오는 중…</p>
      </main>
    );
  }

  // 권한 없음: 미로그인이면 폼 대신 로그인 안내
  if (user === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-3xl border border-sand bg-white/80 p-6 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-cocoa">로그인이 필요해요</h1>
          <p className="mt-2 text-mocha">상태진단을 시작하려면 먼저 로그인해 주세요.</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep"
          >
            로그인하러 가기
          </Link>
        </div>
      </main>
    );
  }

  const cur = STEPS[step];
  const last = step === STEPS.length - 1;
  // 비었을 때: 칩을 안 고르면 못 넘어감 (슬라이더는 기본값이 있어 항상 통과)
  const answered = cur.key === "stress_score" ? true : chipAnswers[cur.key] !== null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      {/* 진행 표시 + 진행바 */}
      <div className="mb-6">
        <p className="mb-2 text-sm text-mocha">
          {step + 1} / {STEPS.length}
        </p>
        <div className="h-2 rounded-full bg-sand">
          <div
            className="h-2 rounded-full bg-terra transition-all"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="rounded-3xl border border-sand bg-white/80 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-cocoa">{cur.question}</h1>

        {cur.key === "stress_score" ? (
          <div className="mt-6">
            <p className="text-center text-6xl">{stress <= 3 ? "😌" : stress <= 6 ? "🙂" : stress <= 8 ? "😰" : "🥵"}</p>
            <p className="mt-1 text-center text-3xl font-semibold text-terra-deep">{stress}</p>
            <input
              type="range"
              min={1}
              max={10}
              value={stress}
              onChange={(e) => setStress(Number(e.target.value))}
              className="mt-4 w-full accent-terra"
            />
            <div className="mt-1 flex justify-between text-sm text-mocha">
              <span>😌 여유</span>
              <span>벅참 🥵</span>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap gap-2">
            {cur.chips.map((chip) => {
              const key = cur.key as ChipKey;
              return (
                <button
                  key={chip}
                  onClick={() => setChipAnswers({ ...chipAnswers, [key]: chip })}
                  className={
                    chipAnswers[key] === chip
                      ? "rounded-full border border-terra bg-peach/50 px-4 py-2 text-cocoa transition"
                      : "rounded-full border border-sand bg-white px-4 py-2 text-cocoa transition hover:border-olive"
                  }
                >
                  <span className="mr-1">{CHIP_EMOJI[chip] ?? ""}</span>
                  {chip}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          {/* [이전] — 1스텝에선 숨김 */}
          {step === 0 ? (
            <span />
          ) : (
            <button
              onClick={() => setStep(step - 1)}
              disabled={submitting}
              className="rounded-full border border-sand bg-white px-5 py-2.5 text-cocoa transition hover:bg-sand disabled:opacity-40"
            >
              이전
            </button>
          )}
          {last ? (
            <button
              onClick={handleSubmit}
              disabled={!answered || submitting}
              className="rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep disabled:opacity-40"
            >
              {submitting ? "AI가 처방전을 쓰는 중…" : "처방전 받기"}
            </button>
          ) : (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!answered}
              className="rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep disabled:opacity-40"
            >
              다음
            </button>
          )}
        </div>
      </div>

      {/* 실패: 카드 아래 안내 */}
      {failed ? <p className="mt-3 text-sm text-terra-deep">저장에 실패했어요. 다시 시도해 주세요.</p> : null}
    </main>
  );
}
