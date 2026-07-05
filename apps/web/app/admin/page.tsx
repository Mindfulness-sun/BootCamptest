"use client";
// 화면5 v2 — 마인드바디소울 강사관리 ERP (화이트·그레이 테이블형).
// admin 계정 로그인 시에만 접근. 로그인 직후 데모 시드를 심어 전 섹션이 예시로 차 있게 한다.
// 탭 전환 = 재마운트라 섹션마다 항상 최신 데이터가 보인다.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ensureDemoSeeded, exitAdmin, isAdmin, loginAdmin } from "../../lib/erp";
import Instructors from "../../components/admin/instructors";
import Alerts from "../../components/admin/alerts";
import Attendance from "../../components/admin/attendance";
import Quality from "../../components/admin/quality";
import Settlement from "../../components/admin/settlement";
import Sales from "../../components/admin/sales";
import Qr from "../../components/admin/qr";
import Approvals from "../../components/admin/approvals";
import Integrations from "../../components/admin/integrations";

const TABS = [
  { key: "instructors", no: "섹션1", label: "강사 목록" },
  { key: "alerts", no: "섹션2", label: "출결 알림" },
  { key: "attendance", no: "섹션3", label: "출결 관리" },
  { key: "quality", no: "섹션4", label: "품질평가" },
  { key: "settlement", no: "섹션5", label: "급여정산" },
  { key: "sales", no: "섹션6", label: "견적서" },
  { key: "qr", no: "섹션7", label: "QR설문" },
  { key: "approvals", no: "섹션8", label: "전자결재" },
  { key: "integrations", no: "확장", label: "API 연동·배포" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const INPUT = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-gray-500";

export default function AdminPage() {
  const [phase, setPhase] = useState<"loading" | "gate" | "seeding" | "ready">("loading");
  const [tab, setTab] = useState<TabKey>("instructors");
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [loginError, setLoginError] = useState("");

  // 로그인된 상태면 데모 시드부터 심고 대시보드를 연다
  async function open(): Promise<void> {
    setPhase("seeding");
    try {
      await ensureDemoSeeded();
    } catch {
      // 시드 실패해도 대시보드는 연다 (섹션 빈 상태 문구가 안내)
    }
    setPhase("ready");
  }

  useEffect(() => {
    if (isAdmin()) {
      open();
    } else {
      setPhase("gate");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onLogin(e: React.FormEvent): void {
    e.preventDefault();
    if (loginAdmin(id, pw)) {
      setLoginError("");
      open();
      return;
    }
    // 흔한 실수: 한/영 키가 한글 모드라 admin 이 "ㅁㅇ민"으로 입력되는 경우
    if (/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(id)) {
      setLoginError("아이디가 한글로 입력되고 있어요. 한/영 키를 눌러 영문으로 admin 을 입력해 주세요.");
      return;
    }
    setLoginError("아이디 또는 비밀번호가 맞지 않습니다. (admin / 1234)");
  }

  if (phase === "loading" || phase === "seeding") {
    return (
      <main className="min-h-screen bg-gray-100 p-10 text-sm text-gray-500">
        {phase === "seeding" ? "예시 데이터를 준비하는 중…" : "불러오는 중…"}
      </main>
    );
  }

  // 권한 없음 게이트 — admin 계정 로그인 (권한구조를 여기서 명시)
  if (phase === "gate") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
        <div className="w-full max-w-lg rounded-lg border border-gray-200 bg-white p-8">
          <p className="text-xs font-medium text-gray-400">마인드바디소울 ERP</p>
          <h1 className="mt-1 text-xl font-semibold text-gray-900">관리자 로그인</h1>
          <form onSubmit={onLogin} className="mt-5 space-y-3">
            <input value={id} onChange={(e) => setId(e.target.value)} placeholder="아이디" className={INPUT} />
            <input
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="비밀번호"
              type="password"
              className={INPUT}
            />
            {loginError !== "" && <p className="text-sm text-red-600">{loginError}</p>}
            <button
              type="submit"
              disabled={id.trim() === "" || pw === ""}
              className="w-full rounded-md bg-gray-900 px-3 py-2 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
            >
              로그인
            </button>
          </form>
          <p className="mt-3 text-center text-xs text-gray-400">
            데모 계정: admin / 1234 — 실서비스 전 Supabase 인증으로 교체 (06-decisions.md)
          </p>
          <table className="mt-5 w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500">역할</th>
                <th className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500">열람 범위</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-b border-gray-100 px-3 py-2">고객</td>
                <td className="border-b border-gray-100 px-3 py-2">본인의 진단·처방·성장 기록만</td>
              </tr>
              <tr>
                <td className="border-b border-gray-100 px-3 py-2">
                  강사 <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-500">장기</span>
                </td>
                <td className="border-b border-gray-100 px-3 py-2">본인의 배정·출결·정산만</td>
              </tr>
              <tr>
                <td className="px-3 py-2">관리자</td>
                <td className="px-3 py-2">
                  ERP 전체 — 단 <b>고객의 감정·스트레스 원본 데이터는 절대 열람 불가</b>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 text-center text-sm">
            <Link href="/" className="text-gray-500 underline hover:text-gray-700">
              B2C 화면으로 돌아가기
            </Link>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-base font-semibold">마인드바디소울 — 강사관리 ERP</h1>
            <p className="text-xs text-gray-400">계약서 8항목 반영 · 확장 탭에서 매핑표 확인</p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link href="/" className="rounded-md border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50">
              B2C 화면
            </Link>
            <button
              onClick={() => {
                exitAdmin();
                setId("");
                setPw("");
                setPhase("gate");
              }}
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50"
            >
              로그아웃
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition ${
                tab === t.key ? "bg-gray-900 text-white" : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <span className="mr-1 text-xs opacity-60">{t.no}</span>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <div key={tab} className="page-fade mx-auto max-w-6xl px-4 py-6">
        {tab === "instructors" && <Instructors />}
        {tab === "alerts" && <Alerts />}
        {tab === "attendance" && <Attendance />}
        {tab === "quality" && <Quality />}
        {tab === "settlement" && <Settlement />}
        {tab === "sales" && <Sales />}
        {tab === "qr" && <Qr />}
        {tab === "approvals" && <Approvals />}
        {tab === "integrations" && <Integrations />}
      </div>
    </main>
  );
}
