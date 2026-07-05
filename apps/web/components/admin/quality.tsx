"use client";
// 섹션4 품질평가 (계약 ④) — 출결 완료 배정에 가점·감점 체크 → saveEvaluation 이
// 강사 누적 점수와 섹션5 정산까지 반영한다 (핵심 연결 로직 3번).
import { useEffect, useRef, useState } from "react";
import {
  DEMERIT_ITEMS,
  MERIT_ITEMS,
  POINT_KRW,
  formatKRW,
  getEvaluation,
  listAssignmentsDetailed,
  saveEvaluation,
} from "../../lib/erp";
import type { AssignmentDetail, ScoreItem } from "../../lib/erp";

// 체크된 라벨들의 점수 합
function sumPoints(labels: string[], items: ScoreItem[]): number {
  let sum = 0;
  for (const item of items) {
    if (labels.includes(item.label)) sum += item.points;
  }
  return sum;
}

export default function Quality() {
  const [loading, setLoading] = useState(true);
  const [targets, setTargets] = useState<AssignmentDetail[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [merits, setMerits] = useState<string[]>([]);
  const [demerits, setDemerits] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selectSeq = useRef(0); // 응답 역전 방지 (Supabase 전환 대비)

  // 평가 대상 = 출결 완료된 배정만
  async function load(): Promise<void> {
    const rows = await listAssignmentsDetailed();
    setTargets(rows.filter((d) => d.attendance !== null && d.attendance.status === "완료"));
  }

  useEffect(() => {
    load()
      .catch(() => setError("불러오지 못했습니다. 새로고침해 주세요."))
      .finally(() => setLoading(false));
  }, []);

  // 배정 선택 → 기존 평가가 있으면 체크 상태 복원 (수정 저장 = upsert, 중복 누적 없음)
  async function select(value: string): Promise<void> {
    setMessage("");
    setError("");
    const seq = ++selectSeq.current;
    if (value === "") {
      setSelectedId(null);
      setMerits([]);
      setDemerits([]);
      return;
    }
    const id = Number(value);
    setSelectedId(id);
    const existing = await getEvaluation(id);
    if (seq !== selectSeq.current) return; // 그 사이 다른 배정을 골랐으면 늦은 응답은 버린다
    setMerits(existing !== null ? existing.merit_items : []);
    setDemerits(existing !== null ? existing.demerit_items : []);
  }

  function toggle(list: string[], label: string): string[] {
    return list.includes(label) ? list.filter((l) => l !== label) : [...list, label];
  }

  async function onSave(): Promise<void> {
    if (selectedId === null) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await saveEvaluation(selectedId, merits, demerits);
      await load(); // 저장 후 목록 다시 읽기
      setMessage("저장됨 — 강사 누적 점수와 섹션5 정산에 반영되었습니다.");
    } catch {
      setError("처리에 실패했습니다. 다시 시도해 주세요.");
    }
    setSaving(false);
  }

  const merit = sumPoints(merits, MERIT_ITEMS);
  const demerit = sumPoints(demerits, DEMERIT_ITEMS);
  const net = merit - demerit;

  if (loading) {
    return <p className="text-sm text-gray-500">불러오는 중…</p>;
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="text-base font-semibold">
        품질평가 <span className="text-xs font-normal text-gray-400">섹션4 · 계약 ④</span>
      </h2>
      {error !== "" && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {targets.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">
          품질평가는 출결 완료된 강의부터 가능합니다. 섹션3에서 [출석완료]를 먼저 눌러주세요.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <select
            value={selectedId === null ? "" : String(selectedId)}
            onChange={(e) => select(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-500"
          >
            <option value="">평가할 배정을 선택하세요</option>
            {targets.map((d) => (
              <option key={d.assignment.id} value={String(d.assignment.id)}>
                {d.assignment.company} · {d.program} ·{" "}
                {d.instructor !== null ? d.instructor.name : "미배정"} ·{" "}
                {new Date(d.assignment.lecture_at).toLocaleString("ko-KR")}
              </option>
            ))}
          </select>

          {selectedId !== null && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-md border border-gray-200 p-4">
                  <p className="text-xs font-medium text-gray-500">가점 항목</p>
                  {MERIT_ITEMS.map((item) => (
                    <label key={item.label} className="mt-2 flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={merits.includes(item.label)}
                        onChange={() => setMerits(toggle(merits, item.label))}
                      />
                      {item.label} <span className="text-xs text-green-700">+{item.points}점</span>
                    </label>
                  ))}
                </div>
                <div className="rounded-md border border-gray-200 p-4">
                  <p className="text-xs font-medium text-gray-500">감점 항목</p>
                  {DEMERIT_ITEMS.map((item) => (
                    <label key={item.label} className="mt-2 flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={demerits.includes(item.label)}
                        onChange={() => setDemerits(toggle(demerits, item.label))}
                      />
                      {item.label} <span className="text-xs text-red-700">−{item.points}점</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* 순점수 실시간 미리보기 */}
              <p className="text-sm">
                가점 +{merit} · 감점 −{demerit} · 순점수 <b>{net}점</b> · 환산{" "}
                {formatKRW(net * POINT_KRW)}
                <span className="ml-2 text-xs text-gray-400">1점 = 1만원 환산 — 섹션5 정산에 반영</span>
              </p>

              <button
                onClick={onSave}
                disabled={saving}
                className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
              >
                평가 저장
              </button>
              {message !== "" && <p className="text-sm text-green-700">{message}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
