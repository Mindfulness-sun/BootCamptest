// Supabase 연결 진단 (서버 전용). 키 값은 절대 반환하지 않는다 — 상태(불리언)와 오류 메시지만.
import { NextResponse } from "next/server";
import { getSupabase, hasSupabaseConfig } from "@vibe-kit/supabase";

export async function GET(): Promise<NextResponse> {
  const url = process.env.SUPABASE_URL ?? "";
  const anonKey = process.env.SUPABASE_ANON_KEY ?? "";
  // URL 호스트는 공개 정보라 어느 프로젝트인지 확인용으로만 노출 (키 값은 노출 안 함)
  let host = "";
  try {
    host = url.startsWith("http") ? new URL(url).host : "";
  } catch {
    host = "";
  }
  const detected = {
    urlLoaded: url !== "" && !url.startsWith("dummy"),
    anonKeyLoaded: anonKey.length > 20 && !anonKey.startsWith("dummy"),
    host,
  };

  if (!hasSupabaseConfig()) {
    return NextResponse.json({
      ok: false,
      stage: "config",
      detected,
      hint: "키가 서버에 로드되지 않았습니다. .env 위치(모노레포 루트) 또는 값(URL은 https://, anon 키 길이)을 확인하고 개발 서버를 재시작하세요.",
    });
  }

  // 가벼운 질의로 실제 연결 확인 (아무 테이블이나 시도 — 테이블이 없어도 '연결됨'은 확인된다)
  try {
    const { error } = await getSupabase().from("users").select("id").limit(1);
    if (error === null) {
      return NextResponse.json({ ok: true, stage: "query", detected, tablesReady: true });
    }
    // PostgREST 오류가 왔다는 건 인증·연결은 성공했다는 뜻 (예: 테이블 없음)
    const missingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /does not exist|relation|could not find the table|schema cache/i.test(error.message);
    return NextResponse.json({
      ok: true,
      stage: "query",
      detected,
      tablesReady: !missingTable,
      note: missingTable
        ? "연결·인증 성공. 단, 아직 테이블이 없습니다 — Supabase 대시보드 SQL Editor 에서 12개 표를 만들어야 합니다."
        : `연결됨. 질의 응답 코드: ${error.code ?? "?"} / ${error.message}`,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, stage: "connect", detected, error: message });
  }
}
