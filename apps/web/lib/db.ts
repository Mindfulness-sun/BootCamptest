// 데이터 계층 (창고 관리인). 지금은 브라우저 localStorage(임시 창고)에 저장한다.
// 나중에 Supabase(진짜 창고)로 옮길 때 이 파일 하나만 바꾸면 되도록,
// 모든 화면은 반드시 이 파일을 통해서만 읽고 쓴다 — localStorage 직접 호출 금지.
// 그래서 함수가 전부 async 다 (Supabase 는 네트워크 너머라 기다림이 필요하니, 지금부터 같은 모양으로).
import type { TableName, Tables } from "./types";

const PREFIX = "mbsk:";

function storage(): Storage {
  if (typeof window === "undefined") {
    throw new Error("[db] 브라우저에서만 쓸 수 있습니다. 화면 컴포넌트(use client) 안에서 불러주세요.");
  }
  return window.localStorage;
}

function read<T extends TableName>(table: T): Tables[T][] {
  const raw = storage().getItem(PREFIX + table);
  if (raw === null) return [];
  try {
    return JSON.parse(raw) as Tables[T][];
  } catch {
    return [];
  }
}

function writeAll<T extends TableName>(table: T, rows: Tables[T][]): void {
  storage().setItem(PREFIX + table, JSON.stringify(rows));
}

function nextId(): number {
  const key = PREFIX + "_seq";
  const cur = Number(storage().getItem(key) ?? "0") + 1;
  storage().setItem(key, String(cur));
  return cur;
}

/** 표 전체 읽기 */
export async function list<T extends TableName>(table: T): Promise<Tables[T][]> {
  return read(table);
}

/** 조건에 맞는 행만 읽기 */
export async function where<T extends TableName>(
  table: T,
  pred: (row: Tables[T]) => boolean
): Promise<Tables[T][]> {
  return read(table).filter(pred);
}

/** id 로 한 행 읽기 (없으면 null) */
export async function get<T extends TableName>(table: T, id: number): Promise<Tables[T] | null> {
  const found = read(table).find((r) => r.id === id);
  return found === undefined ? null : found;
}

/** 한 행 추가 (id 는 자동 발급) */
export async function insert<T extends TableName>(
  table: T,
  row: Omit<Tables[T], "id">
): Promise<Tables[T]> {
  const rows = read(table);
  const full = { ...row, id: nextId() } as Tables[T];
  rows.push(full);
  writeAll(table, rows);
  return full;
}

/** 한 행 수정 (없으면 null) */
export async function update<T extends TableName>(
  table: T,
  id: number,
  patch: Partial<Tables[T]>
): Promise<Tables[T] | null> {
  const rows = read(table);
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], ...patch };
  writeAll(table, rows);
  return rows[idx];
}
