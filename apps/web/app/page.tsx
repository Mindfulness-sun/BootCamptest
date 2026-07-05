"use client";
// S1 — 온보딩·로그인. 이름·이메일만으로 3초 만에 시작한다.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser, login } from "../lib/session";
import type { User } from "../lib/types";

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true); // 세션 확인 중 (깜빡임 방지)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null); // 잘못 입력
  const [loginError, setLoginError] = useState<string | null>(null); // 실패
  const [submitting, setSubmitting] = useState(false); // 로그인 처리 중

  // 첫 진입 시 세션 확인 — 렌더 중 localStorage 접근 금지라 useEffect 에서
  useEffect(() => {
    getCurrentUser().then((u) => {
      setUser(u);
      setChecking(false);
    });
  }, []);

  async function handleStart() {
    if (email.includes("@") === false) {
      setEmailError("이메일 형식을 확인해 주세요");
      return;
    }
    setEmailError(null);
    setLoginError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), name.trim());
      router.push("/assessment");
    } catch {
      setLoginError("잠시 문제가 생겼어요. 다시 한번 눌러주세요.");
      setSubmitting(false);
    }
  }

  // 세션 확인 전에는 로딩 표시
  if (checking) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-10">
        <p className="text-mocha">불러오는 중…</p>
      </main>
    );
  }

  const canSubmit = name.trim() !== "" && email.trim() !== "" && submitting === false;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      {/* 브랜드 + 큰 제목 (앱명 MAPULI, 부제 Live Mindfully, Together, 첫 화면 카피) */}
      <div className="flex items-baseline gap-2">
        <p className="text-lg font-semibold tracking-wide text-terra-deep">MAPULI</p>
        <p className="text-sm text-olive">마풀리</p>
      </div>
      <p className="mt-0.5 text-xs font-medium uppercase tracking-widest text-mocha">Live Mindfully, Together</p>
      <h1 className="mt-3 text-2xl font-semibold text-cocoa">당신의 하루를 마음챙김하게 🌿</h1>

      {/* 철학 문구 */}
      <blockquote className="mt-4 border-l-2 border-olive pl-3 text-mocha">
        &ldquo;고마운 건 고마운 줄 알고, 미안한 건 미안한 줄 아는 세상&rdquo;
      </blockquote>

      {/* 3줄 소개 */}
      <ol className="mt-6 space-y-1.5 text-sm text-mocha">
        <li>🍵 AI 상태진단 3분 — 병원 문진표가 아닌 코치와의 티타임처럼</li>
        <li>🌱 나를 위한 맞춤처방 3종</li>
        <li>🎁 수련이 쌓이면 씨앗학교 아이들에게 교육 시간으로</li>
      </ol>

      <div className="mt-8 rounded-3xl border border-sand bg-white/80 p-6 shadow-sm">
        {user !== null ? (
          // 이미 로그인한 경우 — 자동 리다이렉트 없이 선택지만 보여준다
          <div>
            <p className="text-lg font-medium text-cocoa">{user.name}님, 다시 오셨네요.</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link
                href="/assessment"
                className="rounded-full bg-terra px-6 py-3 text-center font-medium text-white transition hover:bg-terra-deep"
              >
                진단 이어가기
              </Link>
              <Link
                href="/dashboard"
                className="rounded-full border border-sand bg-white px-5 py-2.5 text-center text-cocoa transition hover:bg-sand"
              >
                내 대시보드
              </Link>
            </div>
          </div>
        ) : (
          // 로그인 폼
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleStart();
            }}
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="이름"
              className="w-full rounded-2xl border border-sand bg-white px-4 py-3 outline-none focus:border-terra"
            />
            <div>
              <input
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError(null);
                }}
                placeholder="이메일"
                className="w-full rounded-2xl border border-sand bg-white px-4 py-3 outline-none focus:border-terra"
              />
              {emailError !== null ? (
                <p className="mt-1 text-xs text-terra-deep">{emailError}</p>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={canSubmit === false}
              className="w-full rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep disabled:opacity-40"
            >
              {submitting ? "시작하는 중…" : "시작하기"}
            </button>
            {loginError !== null ? (
              <p className="text-center text-xs text-terra-deep">{loginError}</p>
            ) : null}
          </form>
        )}
      </div>

      {/* 푸터 — 비즈니스 3축 */}
      <p className="mt-8 text-center text-xs text-mocha">
        마인드바디소울 · MAPULI · ANIMA
      </p>
      <p className="mt-2 text-center text-xs">
        <Link href="/admin" className="text-mocha underline hover:text-terra-deep">
          관리자 (ERP) 화면으로 →
        </Link>
      </p>
    </main>
  );
}
