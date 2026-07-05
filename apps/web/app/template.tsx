// 화면 전환 페이드 — 라우트가 바뀔 때마다 이 껍데기가 다시 마운트되어 페이드인이 돈다 (5단계 전체 연결)
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-fade">{children}</div>;
}
