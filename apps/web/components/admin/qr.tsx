"use client";
// 섹션7 QR 만족도 설문 (계약 ⑤)
// 출결 완료된 강의별로 QR설문 문서를 만들고, 만든 건은 QR 격자·응답 링크로 보여준다 (실발송·응답수집은 장기).
import { useEffect, useState } from "react";
import {
  createDocument,
  listAssignmentsDetailed,
  listDocumentsDetailed,
  type AssignmentDetail,
  type DocumentDetail,
} from "../../lib/erp";

// S5 스타일 가이드 공용 클래스
const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";
const BTN_PRIMARY = "rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40";

// 16칸 QR 흉내 패턴 (1 = 진한 칸)
const QR_CELLS = [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0];

export default function Qr() {
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(false);
  const [rows, setRows] = useState<AssignmentDetail[]>([]);
  const [docs, setDocs] = useState<DocumentDetail[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionErr, setActionErr] = useState(false);

  // 대상 = 출결 완료된 강의만. 문서는 한 번에 모아 읽는다 (N+1 금지)
  async function load(): Promise<void> {
    const [asgs, documents] = [await listAssignmentsDetailed(), await listDocumentsDetailed()];
    setRows(asgs.filter((a) => a.attendance !== null && a.attendance.status === "완료"));
    setDocs(documents);
  }

  useEffect(() => {
    load()
      .catch(() => setLoadErr(true))
      .finally(() => setLoading(false));
  }, []);

  // [QR생성] — QR설문 문서 생성 후 목록 갱신
  async function handleCreate(assignmentId: number): Promise<void> {
    setBusyId(assignmentId);
    setActionErr(false);
    try {
      await createDocument("QR설문", assignmentId);
      await load();
    } catch {
      setActionErr(true);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">불러오는 중…</p>;
  }
  if (loadErr) {
    return <p className="text-sm text-red-600">불러오지 못했습니다. 새로고침해 주세요.</p>;
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="text-base font-semibold">
        섹션7 QR 만족도 설문 <span className="text-xs font-normal text-gray-400">계약 ⑤</span>
      </h2>

      {actionErr && <p className="mt-3 text-sm text-red-600">QR 생성에 실패했습니다. 다시 시도해 주세요.</p>}

      <div className="mt-4 overflow-x-auto">
        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">
            출결 완료된 강의가 아직 없습니다. 섹션3에서 [출석완료 처리]를 먼저 눌러주세요.
          </p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>기업명</th>
                <th className={TH}>강사명</th>
                <th className={TH}>강의일시</th>
                <th className={TH}>QR설문</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const qrDoc = docs.find(
                  (d) => d.doc.type === "QR설문" && d.doc.assignment_id === row.assignment.id
                );
                return (
                  <tr key={row.assignment.id}>
                    <td className={TD}>{row.assignment.company}</td>
                    <td className={TD}>{row.instructor !== null ? row.instructor.name : "미배정"}</td>
                    <td className={TD}>
                      {new Date(row.assignment.lecture_at).toLocaleString("ko-KR", {
                        year: "numeric",
                        month: "numeric",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className={TD}>
                      {qrDoc === undefined ? (
                        <button
                          onClick={() => handleCreate(row.assignment.id)}
                          disabled={busyId !== null}
                          className={BTN_PRIMARY}
                        >
                          QR생성
                        </button>
                      ) : (
                        <div className="flex items-start gap-3">
                          {/* 16칸 회색 격자 — QR 모양 흉내 (실제 QR 발급은 장기) */}
                          <div className="grid w-14 shrink-0 grid-cols-4 gap-0.5">
                            {QR_CELLS.map((on, i) => (
                              <div key={i} className={`h-3 rounded-sm ${on === 1 ? "bg-gray-700" : "bg-gray-200"}`} />
                            ))}
                          </div>
                          <div className="text-xs">
                            <p className="text-gray-500">https://mbsk.kr/s/{row.assignment.id}</p>
                            <p className="mt-1.5 flex flex-wrap gap-1">
                              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                                응답 0건
                              </span>
                              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-500">
                                실연동 장기
                              </span>
                            </p>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
