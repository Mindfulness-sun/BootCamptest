"use client";
// 섹션3 — 출결 관리 (계약 ④). 알림 표는 섹션2(alerts.tsx)로 이동해 여기선 출석완료 처리만.
// [출석완료 처리] → completeAttendance → 해당 강사·해당 월 정산 즉시 재계산 (핵심 연결 로직 2번).
import Link from "next/link";
import { useEffect, useState } from "react";
import { completeAttendance, listAssignmentsDetailed, type AssignmentDetail } from "../../lib/erp";

const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";

export default function Attendance() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [rows, setRows] = useState<AssignmentDetail[]>([]);
  const [done, setDone] = useState(false); // 출석완료 성공 안내
  const [busyId, setBusyId] = useState<number | null>(null); // 처리 중인 출결 id
  const [failId, setFailId] = useState<number | null>(null); // 실패한 출결 id

  async function load() {
    setRows(await listAssignmentsDetailed());
  }

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function onComplete(attendanceId: number) {
    setBusyId(attendanceId);
    setFailId(null);
    setDone(false);
    try {
      await completeAttendance(attendanceId); // 출결 완료 + 정산 재계산
      await load(); // 목록 다시 읽어 갱신
      setDone(true);
    } catch {
      setFailId(attendanceId);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-sm text-gray-500">불러오는 중…</p>;
  if (loadError) return <p className="text-sm text-red-600">불러오지 못했습니다. 새로고침해 주세요.</p>;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold">
        출결 관리 <span className="text-xs font-normal text-gray-400">섹션3 · 계약 ④</span>
      </h2>

      {done && (
        <p className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700">
          정산표가 재계산되었습니다 — 섹션5에서 카운트업으로 확인하세요
        </p>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-600">
          <p>아직 배정이 없습니다. B2C 화면3에서 기업 프로그램을 신청하면 여기 나타납니다.</p>
          <Link
            href="/prescription"
            className="mt-3 inline-block rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            B2C 화면3으로 이동
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-5">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>날짜</th>
                <th className={TH}>강사명</th>
                <th className={TH}>기업명</th>
                <th className={TH}>프로그램</th>
                <th className={TH}>상태</th>
                <th className={TH}>액션</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const att = row.attendance;
                const status = att !== null ? att.status : "출결 없음";
                return (
                  <tr key={row.assignment.id}>
                    <td className={TD}>{new Date(row.assignment.lecture_at).toLocaleString("ko-KR")}</td>
                    <td className={TD}>{row.instructor !== null ? row.instructor.name : "미배정"}</td>
                    <td className={TD}>{row.assignment.company}</td>
                    <td className={TD}>{row.program}</td>
                    <td className={TD}>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          status === "완료" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className={TD}>
                      {att !== null && att.status === "예정" && (
                        <>
                          <button
                            onClick={() => onComplete(att.id)}
                            disabled={busyId !== null}
                            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
                          >
                            {busyId === att.id ? "처리 중…" : "출석완료 처리"}
                          </button>
                          {failId === att.id && (
                            <p className="mt-1 text-xs text-red-600">처리에 실패했습니다. 다시 시도해 주세요.</p>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
