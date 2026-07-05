"use client";
// 확장 탭 (계약 ⑥⑦) — 계약서 8항목 매핑표 + 연동 구조 카드. 정보 전용, 버튼 없음.

// 계약서 8항목 → 섹션 매핑 (대표가 계약서와 대조하는 용도)
const CONTRACT_MAP = [
  { no: "①", item: "DB/ERD 설계", where: "12개 표 전체 — lib/types.ts (완료)" },
  { no: "②", item: "관리자 UI/UX", where: "화면5 전체 + 로그인 게이트" },
  {
    no: "③",
    item: "기본 운영 관리 (회원승인·권한·이메일그룹·게시판)",
    where: "게이트 권한구조 + 섹션1 강사 추가·승인 (이메일그룹·게시판 장기)",
  },
  {
    no: "④",
    item: "강사·출결 관리 (GPS·3단계알림·품질평가·복합강의료)",
    where: "섹션1~5 (GPS 장기)",
  },
  { no: "⑤", item: "영업지원·만족도 (견적서·QR설문)", where: "섹션6~7" },
  { no: "⑥", item: "강사용 모바일 앱", where: "확장 탭에 \"장기 과제\" 명시 (apps/mobile Expo 자리)" },
  { no: "⑦", item: "API 연동·배포", where: "확장 탭에서 구조 설계 표시" },
  { no: "⑧", item: "전자결재", where: "섹션8" },
];

// 연동 구조 — 어느 표·필드에 꽂히는지 한 줄씩
const INTEGRATIONS = [
  { name: "카카오 알림톡", desc: "attendance_alerts.sent 플래그에 발송기 연결", badge: "장기" },
  { name: "GPS 자동 체크인", desc: "attendances.gps_check_in 필드에 연결", badge: "장기" },
  { name: "결제 API", desc: "견적서 결재완료 후 청구 단계에 연결", badge: "장기" },
  {
    name: "강사용 모바일 앱",
    desc: "apps/mobile (Expo) 자리 준비됨 — 2일 내 네이티브 앱은 불가, 장기 과제",
    badge: "장기",
  },
  { name: "Supabase 이관", desc: "lib/db.ts 한 파일 교체로 창고 전환", badge: "구조 준비됨" },
  { name: "배포", desc: "Vercel (템플릿 deploy 스킬)", badge: "구조 준비됨" },
];

export default function Integrations() {
  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-base font-semibold">
          계약서 8항목 → 섹션 매핑 <span className="text-xs font-normal text-gray-400">확장 · 계약 ⑥⑦</span>
        </h2>
        <p className="mt-1 text-xs text-gray-400">정보 전용 화면입니다 — 계약서와 대조하는 용도.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500">
                  계약 항목
                </th>
                <th className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-left text-xs font-medium text-gray-500">
                  반영 위치
                </th>
              </tr>
            </thead>
            <tbody>
              {CONTRACT_MAP.map((row) => (
                <tr key={row.no}>
                  <td className="border-b border-gray-100 px-3 py-2 align-top">
                    {row.no} {row.item}
                  </td>
                  <td className="border-b border-gray-100 px-3 py-2 align-top">{row.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-base font-semibold">
          연동 구조 <span className="text-xs font-normal text-gray-400">어느 표·필드에 꽂히는지</span>
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {INTEGRATIONS.map((it) => (
            <div key={it.name} className="rounded-md border border-gray-200 p-4">
              <p className="flex items-center justify-between text-sm font-medium">
                {it.name}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    it.badge === "장기" ? "bg-gray-200 text-gray-500" : "bg-green-100 text-green-700"
                  }`}
                >
                  {it.badge}
                </span>
              </p>
              <p className="mt-1 text-xs text-gray-500">{it.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
