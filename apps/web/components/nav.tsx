"use client";
// 로그인 후 모든 화면 위에 뜨는 공용 내비바. 로그인 전( / 에서 아직 미로그인)엔 숨는다.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser, logout } from "../lib/session";
import type { User } from "../lib/types";

const MENU = [
  { href: "/assessment", label: "상태진단" },
  { href: "/prescription", label: "맞춤처방전" },
  { href: "/dashboard", label: "성장 대시보드" },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    getCurrentUser().then(setUser);
  }, [pathname]);

  // ERP(관리자) 화면은 자기 헤더를 쓴다 — B2C 내비는 숨김
  if (pathname !== null && pathname.startsWith("/admin")) return null;
  if (user === null) return null;

  return (
    <nav className="sticky top-0 z-10 border-b border-sand bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-baseline gap-1.5 text-sm font-semibold tracking-wide text-terra-deep">
          <span>MAPULI</span>
          <span className="text-xs font-normal text-olive">마풀리</span>
        </Link>
        <div className="flex items-center gap-1 text-sm">
          {MENU.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={`rounded-full px-3 py-1.5 transition ${
                pathname === m.href ? "bg-peach/60 text-cocoa" : "text-mocha hover:bg-sand"
              }`}
            >
              {m.label}
            </Link>
          ))}
          <button
            onClick={() => {
              logout();
              setUser(null);
              router.push("/");
            }}
            className="ml-2 rounded-full px-3 py-1.5 text-mocha hover:bg-sand"
          >
            {user.name}님 · 로그아웃
          </button>
        </div>
      </div>
    </nav>
  );
}
