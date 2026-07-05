"use client";
// 섹션1 강사 목록 (계약 ③④) — 통계 표 + 인라인 승인 + [강사 추가] 폼 펼침
import { useEffect, useState, type FormEvent } from "react";
import { approveInstructor, formatKRW, listInstructorStats, registerInstructor, type InstructorStat } from "../../lib/erp";
import type { Instructor } from "../../lib/types";

const GRADES = ["주니어", "시니어", "마스터"];
const MIN_RATE = 1000; // 시간당단가 하한

const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";
const INPUT = "w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-500";
const BTN_MAIN = "rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40";
const BTN_SUB = "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-40";

function statusBadge(status: Instructor["status"]) {
  const cls = status === "활성" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700";
  return <span className={`rounded-full px-2 py-0.5 text-xs ${cls}`}>{status}</span>;
}

// 누적평가점수 — +면 green, −면 red
function scoreCell(net: number) {
  const cls = net > 0 ? "text-green-700" : net < 0 ? "text-red-600" : "text-gray-500";
  return <span className={cls}>{net > 0 ? `+${net}` : net}점</span>;
}

export default function Instructors() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [rows, setRows] = useState<InstructorStat[]>([]);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [approveFail, setApproveFail] = useState("");
  // 강사 추가 폼
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [grade, setGrade] = useState("주니어");
  const [rate, setRate] = useState("");
  const [account, setAccount] = useState("");
  const [errors, setErrors] = useState<{ name?: string; specialty?: string; rate?: string }>({});
  const [notice, setNotice] = useState("");
  const [failMsg, setFailMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(): Promise<void> {
    setRows(await listInstructorStats());
  }

  // 초기 로딩 — 실패해도 무한 로딩 없이 안내
  useEffect(() => {
    load()
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  // 승인대기 행 인라인 [승인] — 등록 안내 등 이전 메시지도 함께 정리
  async function onApprove(id: number): Promise<void> {
    setApproveFail("");
    setNotice("");
    setApprovingId(id);
    try {
      await approveInstructor(id);
      await load();
    } catch {
      setApproveFail("승인에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setApprovingId(null);
    }
  }

  // 강사 추가 — 잘못 입력이면 인라인 에러, 성공하면 승인대기로 표에 추가
  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setNotice("");
    setFailMsg("");
    setApproveFail("");
    const next: typeof errors = {};
    if (name.trim() === "") next.name = "이름을 입력해 주세요.";
    if (specialty.trim() === "") next.specialty = "전문분야를 입력해 주세요.";
    const rateNum = Number(rate);
    if (rate.trim() === "" || Number.isNaN(rateNum) || rateNum < MIN_RATE) {
      next.rate = "시간당 단가는 1,000원 이상이어야 합니다.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await registerInstructor({
        name: name.trim(),
        specialty: specialty.trim(),
        grade,
        hourly_rate: rateNum,
        bank_account: account.trim(),
      });
      await load();
      setNotice(`"${name.trim()}" 강사가 승인대기로 추가되었습니다 — 승인하면 배정 대상이 됩니다.`);
      setName("");
      setSpecialty("");
      setGrade("주니어");
      setRate("");
      setAccount("");
      setErrors({});
    } catch {
      setFailMsg("등록에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">불러오는 중…</p>;
  }
  if (loadError) {
    return <p className="text-sm text-red-600">불러오지 못했습니다. 새로고침해 주세요.</p>;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold">
        강사 목록 <span className="text-xs text-gray-400">섹션1 · 계약 ③④</span>
      </h2>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">강사 목록·통계</h3>
          <button type="button" onClick={() => setFormOpen(!formOpen)} className={formOpen ? BTN_SUB : BTN_MAIN}>
            {formOpen ? "폼 닫기" : "강사 추가"}
          </button>
        </div>

        {/* 강사 추가 폼 (펼침) */}
        {formOpen && (
          <form onSubmit={onSubmit} className="mt-4 grid gap-3 rounded-md border border-gray-200 bg-gray-50 p-4 md:grid-cols-2">
            <div>
              <label className="text-xs text-gray-500">이름</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
              {errors.name !== undefined && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>
            <div>
              <label className="text-xs text-gray-500">전문분야</label>
              <input value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={INPUT} />
              {errors.specialty !== undefined && <p className="mt-1 text-xs text-red-600">{errors.specialty}</p>}
            </div>
            <div>
              <label className="text-xs text-gray-500">등급</label>
              <select value={grade} onChange={(e) => setGrade(e.target.value)} className={INPUT}>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500">시간당단가 (원)</label>
              <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} className={INPUT} />
              {errors.rate !== undefined && <p className="mt-1 text-xs text-red-600">{errors.rate}</p>}
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-gray-500">계좌</label>
              <input value={account} onChange={(e) => setAccount(e.target.value)} className={INPUT} />
            </div>
            <div className="md:col-span-2">
              <button type="submit" disabled={busy} className={BTN_MAIN}>
                {busy ? "등록 중…" : "등록"}
              </button>
              <p className="mt-2 text-xs text-gray-400">등록되면 승인대기 상태로 표에 추가됩니다 — 승인하면 배정 대상이 됩니다.</p>
              {failMsg !== "" && <p className="mt-2 text-sm text-red-600">{failMsg}</p>}
            </div>
          </form>
        )}
        {notice !== "" && <p className="mt-3 text-sm text-green-700">{notice}</p>}
        {approveFail !== "" && <p className="mt-3 text-sm text-red-600">{approveFail}</p>}

        {/* 통계 표 */}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>이름</th>
                <th className={TH}>전문분야</th>
                <th className={TH}>등급</th>
                <th className={TH}>시간당단가</th>
                <th className={TH}>이번달배정</th>
                <th className={TH}>출결완료</th>
                <th className={TH}>누적평가점수</th>
                <th className={TH}>상태</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className={TD} colSpan={8}>
                    등록된 강사가 없습니다.
                  </td>
                </tr>
              ) : (
                rows.map(({ instructor, monthAssigned, monthCompleted, netScore }) => (
                  <tr key={instructor.id}>
                    <td className={TD}>{instructor.name}</td>
                    <td className={TD}>{instructor.specialty}</td>
                    <td className={TD}>{instructor.grade}</td>
                    <td className={TD}>{formatKRW(instructor.hourly_rate)}</td>
                    <td className={TD}>{monthAssigned}건</td>
                    <td className={TD}>{monthCompleted}건</td>
                    <td className={TD}>{scoreCell(netScore)}</td>
                    <td className={TD}>
                      <span className="flex items-center gap-2">
                        {statusBadge(instructor.status)}
                        {instructor.status === "승인대기" && (
                          <button
                            type="button"
                            onClick={() => onApprove(instructor.id)}
                            disabled={approvingId !== null}
                            className={BTN_SUB}
                          >
                            {approvingId === instructor.id ? "승인 중…" : "승인"}
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
