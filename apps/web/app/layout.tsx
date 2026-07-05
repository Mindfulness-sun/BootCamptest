// 모든 페이지를 감싸는 껍데기(레이아웃). 웜톤 배경 + 공용 내비바.
import "./globals.css";
import Nav from "../components/nav";

export const metadata = {
  title: "MAPULI · 마풀리 — 모두의 마음챙김 & 웰니스",
  description: "Live Mindfully, Together — AI 마음챙김 매칭. 고마운 건 고마운 줄 알고, 미안한 건 미안한 줄 아는 세상.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">
        <Nav />
        {children}
      </body>
    </html>
  );
}
