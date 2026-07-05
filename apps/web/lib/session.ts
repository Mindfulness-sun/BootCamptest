// 로그인 세션 (출입증). 진짜 인증은 나중에 Supabase auth 로 —
// 지금은 "지금 누가 로그인했나"를 localStorage 에 적어두는 가벼운 방식.
import * as db from "./db";
import type { User } from "./types";

const KEY = "mbsk:current_user_id";

/** 이메일로 로그인. 처음 온 사람이면 회원(Users)과 성장 기록(Growth)을 같이 만든다. */
export async function login(email: string, name: string): Promise<User> {
  const existing = await db.where("users", (u) => u.email === email);
  let user: User;
  if (existing.length > 0) {
    user = existing[0];
  } else {
    user = await db.insert("users", {
      email,
      name,
      level: 1,
      points: 0,
      created_at: new Date().toISOString(),
    });
    await db.insert("growth", {
      user_id: user.id,
      level: 1,
      points: 0,
      seed_school_hours: 0,
      updated_at: new Date().toISOString(),
    });
  }
  window.localStorage.setItem(KEY, String(user.id));
  return user;
}

export function logout(): void {
  window.localStorage.removeItem(KEY);
}

/** 지금 로그인한 사람 (없으면 null — 화면은 이때 로그인 화면으로 보낸다) */
export async function getCurrentUser(): Promise<User | null> {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(KEY);
  if (raw === null) return null;
  return db.get("users", Number(raw));
}
