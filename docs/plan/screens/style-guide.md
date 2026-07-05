# MAPULI B2C 공통 디자인 가이드 (베이지·크림 + 올리브그린 + 테라코타피치)

앱명 **MAPULI / 마풀리** · 부제 "Live Mindfully, Together". 코치와의 티타임 감성 — 병원 문진표 금지, 탭·슬라이더·이모지 위주.
모든 B2C 화면(S1~S4)이 함께 쓰는 규칙. 토큰은 `app/globals.css` 의 `@theme` 에 정의돼 있다.

## 색 (이 이름만 쓴다)
- 배경: `bg-cream` (전체) · `bg-sand` (구분면) · 카드: `bg-white/80`
- 글자: `text-cocoa` (본문) · `text-mocha` (보조) · `text-terra-deep` (포인트)
- 포인트(테라코타피치): `bg-peach` (선택됨·하이라이트) · `bg-terra`/`hover:bg-terra-deep` (주 버튼)
- 자연·성장(올리브그린): `bg-olive`/`text-white` (리트릿·자연 강조) · `bg-olive-soft`/`text-olive-deep` (레벨·성장 배지) · `hover:border-olive` (칩 호버) · `bg-sage` (보조 긍정)
- 이모지: 감정·상태 칩과 슬라이더에 표시용으로 얹되 **저장값은 순수 텍스트로 유지**(로직 매칭 보호). ERP(화면5)엔 반입 금지.

## 부품 클래스 (그대로 복사해 쓰기)
- 페이지 컨테이너: `mx-auto max-w-3xl px-4 py-10` (S1 로그인만 `max-w-md` + 세로 중앙)
- 카드: `rounded-3xl border border-sand bg-white/80 p-6 shadow-sm`
- 주 버튼: `rounded-full bg-terra px-6 py-3 font-medium text-white transition hover:bg-terra-deep disabled:opacity-40`
- 보조 버튼: `rounded-full border border-sand bg-white px-5 py-2.5 text-cocoa transition hover:bg-sand`
- 선택 칩: 기본 `rounded-full border border-sand bg-white px-4 py-2 transition` / 선택됨은 `border-terra bg-peach/50` 로 교체
- 제목: `text-2xl font-semibold` · 부제·설명: `text-mocha`
- 입력칸: `w-full rounded-2xl border border-sand bg-white px-4 py-3 outline-none focus:border-terra`

## 톤
- 문구는 따뜻한 존댓말. 브랜드 철학("고마운 건 고마운 줄 알고, 미안한 건 미안한 줄 아는 세상")과 결이 같게.
- 이모지는 카드 배지 수준으로 아껴 쓴다 (예: 🌱 씨앗학교, 🧘 명상). 남발 금지.
- 에러는 `text-terra-deep` 작은 글씨로 해당 입력칸 바로 아래.

## 기술 규칙
- 페이지는 전부 `"use client"` (localStorage 를 쓰므로). 데이터는 반드시 `lib/db.ts`·`lib/session.ts`·`lib/logic.ts` 만 통해 접근 — localStorage 직접 호출 금지.
- 비교는 `===`/`!==` 만. null 명시 확인. 외부 UI 라이브러리·차트 라이브러리 추가 금지.
- 공용 파일(`layout.tsx`, `globals.css`, `components/nav.tsx`, `lib/*`)은 수정하지 않는다.
