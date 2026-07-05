// 시드 데이터 — 더미 강사 3명 (대표 확정: 김마인드 정산 예시가 맞아떨어지는 단가 구성).
// ERP 전 섹션 예시 데이터는 lib/erp.ts 의 ensureDemoSeeded() 가 이 위에 얹는다.
import * as db from "./db";

export const DEMO_INSTRUCTORS = [
  { name: "김마인드", specialty: "마인드풀니스 명상·호흡", grade: "마스터", hourly_rate: 100000 },
  { name: "이바디", specialty: "오피스 요가·소도구 이완", grade: "시니어", hourly_rate: 80000 },
  { name: "박소울", specialty: "사운드 힐링·싱잉볼", grade: "주니어", hourly_rate: 60000 },
];

// Strict Mode(개발 모드)가 이펙트를 2번 돌려도 시드가 한 번만 돌게 — 진행 중인 약속을 재사용
let seedInFlight: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (seedInFlight === null) {
    seedInFlight = seedInstructors();
  }
  return seedInFlight;
}

async function seedInstructors(): Promise<void> {
  const instructors = await db.list("instructors");
  if (instructors.length > 0) return;
  for (const s of DEMO_INSTRUCTORS) {
    await db.insert("instructors", {
      ...s,
      bank_account: "미등록",
      merit_points: 0,
      demerit_points: 0,
      status: "활성",
    });
  }
}
