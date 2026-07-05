// AI 분석 API (외부 API ① · 계약 ⑦) — 화면2 입력값으로 처방 3종의 맞춤 공감 메시지를 생성한다.
// 키는 .env 의 ANTHROPIC_API_KEY 만 사용한다 (하드코딩 금지 — @vibe-kit/ai 가 환경변수에서 읽음).
// 키가 없거나 호출이 실패하면 { ok: false } 를 돌려주고, 화면은 규칙 기반 문구로 폴백해 항상 동작한다.
import { NextResponse } from "next/server";
import { generateText, hasAIConfig } from "@vibe-kit/ai";

function shortText(v: unknown): string {
  return typeof v === "string" ? v.slice(0, 20) : "";
}
function messageText(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, 300) : "";
}

export async function POST(req: Request): Promise<NextResponse> {
  if (!hasAIConfig()) {
    return NextResponse.json({ ok: false, reason: "no-key" });
  }
  // 거대 입력 방어: 진단 5문항은 몇백 바이트면 충분하다. 4KB 넘으면 파싱 전에 거절.
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 4096) {
    return NextResponse.json({ ok: false, reason: "too-large" });
  }
  try {
    const body = await req.text();
    if (body.length > 4096) {
      return NextResponse.json({ ok: false, reason: "too-large" });
    }
    const raw = JSON.parse(body) as Record<string, unknown>;
    const input = {
      emotion: shortText(raw.emotion),
      stress_score: typeof raw.stress_score === "number" ? Math.min(10, Math.max(1, raw.stress_score)) : 5,
      burnout_freq: shortText(raw.burnout_freq),
      tension_area: shortText(raw.tension_area),
      sleep_quality: shortText(raw.sleep_quality),
    };
    const prompt = [
      "너는 웰니스 앱 MAPULI(마풀리)의 따뜻한 마음챙김 코치다.",
      "아래 고객의 오늘 상태를 보고, 처방 카드 3장에 넣을 공감 메시지를 한국어 존댓말로 각각 1~2문장씩 써라.",
      '브랜드 철학 "고마운 건 고마운 줄 알고, 미안한 건 미안한 줄 아는 세상"의 결을 지키고, 의료·진단 표현은 쓰지 마라.',
      `오늘 상태: 감정=${input.emotion}, 스트레스=${input.stress_score}/10, 번아웃 빈도=${input.burnout_freq}, 몸 긴장=${input.tension_area}, 수면=${input.sleep_quality}`,
      "카드: personal=개인 셀프케어 콘텐츠, corporate=직장으로 전문 강사가 찾아가는 기업 프로그램, retreat=일상 밖에서 쉬어가는 ANIMA 리트릿",
      '다른 말 없이 JSON 하나만 출력하라: {"personal":"...","corporate":"...","retreat":"..."}',
    ].join("\n");
    const text = await generateText(prompt);
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) {
      return NextResponse.json({ ok: false, reason: "parse" });
    }
    const parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const messages = {
      personal: messageText(parsed.personal),
      corporate: messageText(parsed.corporate),
      retreat: messageText(parsed.retreat),
    };
    if (messages.personal === "" && messages.corporate === "" && messages.retreat === "") {
      return NextResponse.json({ ok: false, reason: "empty" });
    }
    return NextResponse.json({ ok: true, messages });
  } catch {
    return NextResponse.json({ ok: false, reason: "error" });
  }
}
