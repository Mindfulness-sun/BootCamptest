"use client";
// 섹션5 — 급여정산 명세서 (계약 ④ 복합강의료).
// 출석완료·평가 저장으로 재계산된 값을 마운트 시 카운트업으로 보여준다 (탭 전환 = 재마운트).
import { useEffect, useState } from "react";
import { formatKRW, listSettlementsDetailed, type SettlementDetail } from "../../lib/erp";

const TH = "border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500";
const TD = "border-b border-gray-100 px-3 py-2 align-top";

// 0 → 목표값 카운트업 (약 0.7초 ease-out, requestAnimationFrame — setInterval·라이브러리 금지)
function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const DURATION = 700;
    let raf = 0;
    let start = -1;
    const step = (now: number): void => {
      if (start === -1) start = now;
      const t = Math.min((now - start) / DURATION, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf); // 언마운트 시 정리
  }, [target]);
  return value;
}

// 금액 셀 (sign: 가점 "+" · 감점 "−" 접두 — 0원이면 접두 생략)
function CountKRW({ value, sign }: { value: number; sign?: string }) {
  const n = useCountUp(value);
  return (
    <>
      {sign !== undefined && value > 0 ? sign : ""}
      {formatKRW(n)}
    </>
  );
}

// 건수 셀
function CountNum({ value }: { value: number }) {
  return <>{useCountUp(value)}건</>;
}

export default function Settlement() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [rows, setRows] = useState<SettlementDetail[]>([]);

  // 초기 로딩 — 실패해도 무한 로딩 없이 안내
  useEffect(() => {
    (async () => {
      try {
        setRows(await listSettlementsDetailed());
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p className="text-sm text-gray-500">불러오는 중…</p>;
  if (loadError) return <p className="text-sm text-red-600">불러오지 못했습니다. 새로고침해 주세요.</p>;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold">
        급여정산 <span className="text-xs font-normal text-gray-400">섹션5 · 계약 ④</span>
      </h2>

      {/* 공식 카드 */}
      <div className="rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-600">
        기본강의료 = 완료건수 × 2 × 단가 · 세전 = 기본 + 가점 − 감점 · 실지급 = 세전 × 0.967
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-600">
          섹션3에서 [출석완료 처리]를 누르면 정산이 자동 생성됩니다.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-5">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={TH}>강사명</th>
                <th className={TH}>년월</th>
                <th className={TH}>완료건수</th>
                <th className={TH}>기본강의료</th>
                <th className={TH}>가점금액</th>
                <th className={TH}>감점금액</th>
                <th className={TH}>세전금액</th>
                <th className={TH}>원천징수(3.3%)</th>
                <th className={TH}>실지급액</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ settlement, instructor }) => (
                <tr key={settlement.id}>
                  <td className={TD}>{instructor !== null ? instructor.name : "-"}</td>
                  <td className={TD}>{settlement.month}</td>
                  <td className={TD}>
                    <CountNum value={settlement.completed_count} />
                  </td>
                  <td className={TD}>
                    <CountKRW value={settlement.base_pay} />
                  </td>
                  <td className={TD}>
                    <CountKRW value={settlement.merit_amount} sign="+" />
                  </td>
                  <td className={TD}>
                    <CountKRW value={settlement.demerit_amount} sign="−" />
                  </td>
                  <td className={TD}>
                    <CountKRW value={settlement.pretax} />
                  </td>
                  <td className={TD}>
                    <CountKRW value={settlement.withholding} />
                  </td>
                  <td className={`${TD} font-semibold text-gray-900`}>
                    <CountKRW value={settlement.net_pay} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
