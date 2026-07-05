"use client";
// 섹션2 — 3단계 출결 알림 (계약 ④, 펑크 예방 핵심).
// [시뮬레이션 발송] → 팝업에서 실제 발송 문구 확인 → markAlertSent (실발송 연동 시 erp.ts 안쪽만 교체).
import { useEffect, useState } from "react";
import {
  alertMessage,
  listAlertsDetailed,
  markAlertSent,
  sweepAlerts,
  type AlertDetail,
} from "../../lib/erp";

const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";

// 알림종류 → 이모지·색상 배지 (섹션2 전용 예외 — 대표 지시)
type AlertType = AlertDetail["alert"]["alert_type"];
const TYPE_BADGE: Record<AlertType, string> = {
  "3일전": "bg-amber-100 text-amber-700",
  "3시간전": "bg-orange-100 text-orange-700",
  "30분전": "bg-red-100 text-red-700",
};
const TYPE_EMOJI: Record<AlertType, string> = {
  "3일전": "🟡",
  "3시간전": "🟠",
  "30분전": "🔴",
};

export default function Alerts() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [rows, setRows] = useState<AlertDetail[]>([]);
  const [swept, setSwept] = useState(0); // 마운트 시 자동 발송됨 처리 건수
  const [popup, setPopup] = useState<AlertDetail | null>(null); // 시뮬레이션 발송 팝업 대상
  const [sending, setSending] = useState(false); // 발송 처리 중
  const [sendError, setSendError] = useState(false);

  async function load() {
    setRows(await listAlertsDetailed());
  }

  useEffect(() => {
    (async () => {
      try {
        setSwept(await sweepAlerts()); // 발송 시각 지난 대기 알림 → 발송됨 처리
        await load();
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 팝업 [발송 처리] — 발송 기록 후 목록 갱신
  async function onSend() {
    if (popup === null) return;
    setSending(true);
    setSendError(false);
    try {
      await markAlertSent(popup.alert.id);
      await load();
      setPopup(null);
    } catch {
      setSendError(true);
    } finally {
      setSending(false);
    }
  }

  if (loading) return <p className="text-sm text-gray-500">불러오는 중…</p>;
  if (loadError) return <p className="text-sm text-red-600">불러오지 못했습니다. 새로고침해 주세요.</p>;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold">
        3단계 출결 알림 <span className="text-xs font-normal text-gray-400">섹션2 · 계약 ④</span>
      </h2>

      {swept > 0 && (
        <p className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700">
          발송 예정 시각이 지난 알림 {swept}건을 발송됨으로 처리했습니다
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-5">
        {rows.length === 0 ? (
          <p className="text-sm text-gray-600">예약된 알림이 없습니다.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>강의일시</th>
                <th className={TH}>강사명</th>
                <th className={TH}>기업명</th>
                <th className={TH}>알림종류</th>
                <th className={TH}>발송예정시각</th>
                <th className={TH}>상태</th>
                <th className={TH}>동작</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.alert.id}>
                  <td className={TD}>{new Date(row.lectureAt).toLocaleString("ko-KR")}</td>
                  <td className={TD}>{row.instructorName}</td>
                  <td className={TD}>{row.company}</td>
                  <td className={TD}>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${TYPE_BADGE[row.alert.alert_type]}`}>
                      {TYPE_EMOJI[row.alert.alert_type]} {row.alert.alert_type}
                    </span>
                  </td>
                  <td className={TD}>{new Date(row.alert.scheduled_send_time).toLocaleString("ko-KR")}</td>
                  <td className={TD}>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        row.alert.status === "발송됨" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {row.alert.status}
                    </span>
                  </td>
                  <td className={TD}>
                    {row.alert.status === "대기" && (
                      <button
                        onClick={() => {
                          setSendError(false);
                          setPopup(row);
                        }}
                        className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
                      >
                        시뮬레이션 발송
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 시뮬레이션 발송 팝업 — 화면 중앙 fixed 오버레이 (라이브러리 없이) */}
      {popup !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 px-4">
          <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-5">
            <p className="text-xs font-medium text-gray-400">카카오 알림톡 시뮬레이션 (실발송 장기)</p>
            <p className="mt-2 text-sm font-medium">
              <span className={`rounded-full px-2 py-0.5 text-xs ${TYPE_BADGE[popup.alert.alert_type]}`}>
                {TYPE_EMOJI[popup.alert.alert_type]} {popup.alert.alert_type}
              </span>{" "}
              {popup.instructorName} · {popup.company}
            </p>
            <p className="mt-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
              {alertMessage(popup.alert.alert_type, popup.instructorName, popup.company, popup.lectureAt)}
            </p>
            {sendError && (
              <p className="mt-2 text-sm text-red-600">발송 처리에 실패했습니다. 다시 시도해 주세요.</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={onSend}
                disabled={sending}
                className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
              >
                {sending ? "처리 중…" : "발송 처리"}
              </button>
              <button
                onClick={() => setPopup(null)}
                disabled={sending}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-40"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
