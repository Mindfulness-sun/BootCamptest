"use client";
// 섹션8 전자결재 (계약 ⑧) — 상신된 문서의 승인/반려
import { useEffect, useState } from "react";
import { decideApproval, listApprovalsDetailed, type ApprovalDetail } from "../../lib/erp";

// S5 스타일 가이드 공용 클래스
const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";
const BTN_PRIMARY = "rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40";
const BTN_REJECT = "rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-red-600 hover:bg-gray-50 disabled:opacity-40";

// 결재 상태 → 배지 색 (대기=회색 · 승인=초록 · 반려=빨강)
function statusBadge(status: string): string {
  if (status === "승인") return "bg-green-100 text-green-700";
  if (status === "반려") return "bg-red-100 text-red-700";
  return "bg-gray-100 text-gray-600"; // 대기
}

export default function Approvals() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ApprovalDetail[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");

  async function load() {
    setRows(await listApprovalsDetailed());
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  // [승인]/[반려] — 처리 후 목록 갱신, 연결된 문서 상태 변경을 안내
  async function handleDecide(approvalId: number, decision: "승인" | "반려") {
    setBusy(true);
    setError(false);
    setNotice("");
    try {
      await decideApproval(approvalId, decision);
      await load();
      setNotice(
        decision === "승인"
          ? "승인 처리되었습니다 — 연결된 문서 상태도 결재완료로 바뀌었습니다."
          : "반려 처리되었습니다 — 연결된 문서 상태도 반려로 바뀌었습니다."
      );
    } catch {
      setError(true);
    }
    setBusy(false);
  }

  if (loading) {
    return <p className="text-sm text-gray-500">불러오는 중…</p>;
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="text-base font-semibold">
        섹션8 전자결재 <span className="text-xs font-normal text-gray-400">계약 ⑧</span>
      </h2>

      {notice !== "" && <p className="mt-4 text-sm text-green-700">{notice}</p>}
      {error && <p className="mt-4 text-sm text-red-600">처리에 실패했습니다. 다시 시도해 주세요.</p>}

      <div className="mt-4 overflow-x-auto">
        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">상신된 문서가 없습니다. 섹션6·7에서 [결재 상신]을 눌러보세요.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>종류</th>
                <th className={TH}>내용</th>
                <th className={TH}>신청자</th>
                <th className={TH}>결재자</th>
                <th className={TH}>상태</th>
                <th className={TH}>결재일시</th>
                <th className={TH}>동작</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ approval, doc }) => (
                <tr key={approval.id}>
                  <td className={TD}>
                    {doc !== null ? doc.type : <span className="text-gray-400">삭제된 문서</span>}
                  </td>
                  <td className={TD}>{doc !== null ? doc.content : "—"}</td>
                  <td className={TD}>{approval.requester}</td>
                  <td className={TD}>{approval.approver}</td>
                  <td className={TD}>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${statusBadge(approval.status)}`}>
                      {approval.status}
                    </span>
                  </td>
                  <td className={TD}>
                    {approval.approved_at !== null
                      ? new Date(approval.approved_at).toLocaleString("ko-KR")
                      : "—"}
                  </td>
                  <td className={TD}>
                    {approval.status === "대기" ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleDecide(approval.id, "승인")}
                          disabled={busy}
                          className={BTN_PRIMARY}
                        >
                          승인
                        </button>
                        <button
                          onClick={() => handleDecide(approval.id, "반려")}
                          disabled={busy}
                          className={BTN_REJECT}
                        >
                          반려
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
