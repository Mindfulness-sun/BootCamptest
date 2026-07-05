"use client";
// 섹션6 영업지원 — 견적서 자동작성 (계약 ⑤)
// 기업명·인원·희망일시 3개만 넣으면 createQuoteDraft 가 초안을 만들고, 표에서 [결재 상신]으로 섹션8에 넘긴다.
import { useEffect, useState } from "react";
import { createQuoteDraft, listDocumentsDetailed, submitApproval, type DocumentDetail } from "../../lib/erp";

// S5 스타일 가이드 공용 클래스
const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";
const BTN_PRIMARY = "rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40";
const INPUT = "rounded-md border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-gray-500";

// 문서 상태 → 배지 색
function docBadge(status: string): string {
  if (status === "결재완료") return "bg-green-100 text-green-700";
  if (status === "결재대기") return "bg-amber-100 text-amber-700";
  if (status === "반려") return "bg-red-100 text-red-700";
  if (status === "수집중") return "bg-blue-100 text-blue-700";
  return "bg-gray-100 text-gray-600"; // 작성됨
}

export default function Sales() {
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(false);
  const [docs, setDocs] = useState<DocumentDetail[]>([]);
  const [company, setCompany] = useState("");
  const [headcount, setHeadcount] = useState("");
  const [preferredAt, setPreferredAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState("");
  const [notice, setNotice] = useState("");

  async function load(): Promise<void> {
    setDocs(await listDocumentsDetailed());
  }

  useEffect(() => {
    load()
      .catch(() => setLoadErr(true))
      .finally(() => setLoading(false));
  }, []);

  // 잘못 입력: 기업명 공백·인원 1 미만·일시 미선택이면 버튼 비활성
  const invalid = company.trim() === "" || headcount === "" || Number(headcount) < 1 || preferredAt === "";

  // [견적서 자동작성] — 초안 생성 후 표 갱신 + 폼 초기화
  async function handleCreate(): Promise<void> {
    setBusy(true);
    setActionErr("");
    setNotice("");
    try {
      await createQuoteDraft({
        company: company.trim(),
        headcount: Number(headcount),
        preferred_at: new Date(preferredAt).toISOString(),
      });
      await load();
      setCompany("");
      setHeadcount("");
      setPreferredAt("");
      setNotice("견적서 초안이 작성되었습니다. 아래 표에서 [결재 상신]을 누르세요.");
    } catch {
      setActionErr("견적서 작성에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  // [결재 상신] — 운영팀 → 대표, 문서 상태 "결재대기"로
  async function handleSubmit(docId: number): Promise<void> {
    setBusy(true);
    setActionErr("");
    setNotice("");
    try {
      await submitApproval(docId, "운영팀", "대표");
      await load();
      setNotice("섹션8로 넘어갔습니다");
    } catch {
      setActionErr("결재 상신에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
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
        섹션6 견적서 자동작성 <span className="text-xs font-normal text-gray-400">계약 ⑤</span>
      </h2>

      {/* 입력 폼: 기업명 · 인원 · 희망일시 */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="기업명"
          disabled={busy}
          className={INPUT}
        />
        <input
          type="number"
          min={1}
          value={headcount}
          onChange={(e) => setHeadcount(e.target.value)}
          placeholder="인원(명)"
          disabled={busy}
          className={`${INPUT} w-28`}
        />
        <input
          type="datetime-local"
          value={preferredAt}
          onChange={(e) => setPreferredAt(e.target.value)}
          disabled={busy}
          className={INPUT}
        />
        <button onClick={handleCreate} disabled={invalid || busy} className={BTN_PRIMARY}>
          견적서 자동작성
        </button>
      </div>
      {invalid && (
        <p className="mt-2 text-xs text-gray-400">
          기업명·인원(1명 이상)·희망일시를 모두 입력하면 [견적서 자동작성]이 활성화됩니다.
        </p>
      )}
      {notice !== "" && <p className="mt-3 text-sm text-green-700">{notice}</p>}
      {actionErr !== "" && <p className="mt-3 text-sm text-red-600">{actionErr}</p>}

      {/* 문서 표: 종류 배지 | 내용 | 상태 배지 | 동작 */}
      <div className="mt-4 overflow-x-auto">
        {docs.length === 0 ? (
          <p className="text-sm text-gray-500">생성된 문서가 없습니다.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>종류</th>
                <th className={TH}>내용</th>
                <th className={TH}>상태</th>
                <th className={TH}>동작</th>
              </tr>
            </thead>
            <tbody>
              {docs.map(({ doc }) => (
                <tr key={doc.id}>
                  <td className={TD}>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{doc.type}</span>
                  </td>
                  <td className={TD}>{doc.content}</td>
                  <td className={TD}>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${docBadge(doc.status)}`}>{doc.status}</span>
                  </td>
                  <td className={TD}>
                    {(doc.type === "견적서" || doc.type === "제안서") && doc.status === "작성됨" ? (
                      <button onClick={() => handleSubmit(doc.id)} disabled={busy} className={BTN_PRIMARY}>
                        결재 상신
                      </button>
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
