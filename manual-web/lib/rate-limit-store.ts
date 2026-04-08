/**
 * レート制限データのファイルI/O
 * 保存先: {cwd}/data/rate-limits.json（public/外 → 外部アクセス不可）
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"
import { join } from "path"

// PERSISTENT_DIR 環境変数があればそこに保存（Railway volume対応）
const DATA_DIR = process.env.PERSISTENT_DIR
  ? join(process.env.PERSISTENT_DIR, "data")
  : join(process.cwd(), "data")
const STORE_FILE = join(DATA_DIR, "rate-limits.json")
const RETAIN_DAYS = 7

interface Entry {
  count: number
  date: string  // "YYYY-MM-DD" JST
}

interface RateLimitIndex {
  version: number
  entries: Record<string, Entry>
}

function load(): RateLimitIndex {
  if (!existsSync(STORE_FILE)) return { version: 1, entries: {} }
  try {
    return JSON.parse(readFileSync(STORE_FILE, "utf-8"))
  } catch {
    return { version: 1, entries: {} }
  }
}

function save(index: RateLimitIndex) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(STORE_FILE, JSON.stringify(index, null, 2), "utf-8")
}

/** JST の今日の日付文字列 "YYYY-MM-DD" */
export function todayJST(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)
}

/** IPハッシュの当日カウントを取得（日付変更でリセット） */
export function getCount(ipHash: string): number {
  const index = load()
  const entry = index.entries[ipHash]
  if (!entry || entry.date !== todayJST()) return 0
  return entry.count
}

/** IPハッシュのカウントを +1 する（古いエントリを掃除してから書き込み） */
export function increment(ipHash: string): void {
  const index = load()
  const today = todayJST()
  const existing = index.entries[ipHash]
  const currentCount = existing?.date === today ? existing.count : 0

  index.entries[ipHash] = { count: currentCount + 1, date: today }

  // RETAIN_DAYS 以上古いエントリを削除
  const cutoff = new Date(Date.now() - RETAIN_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)
  for (const [key, val] of Object.entries(index.entries)) {
    if (val.date < cutoff) delete index.entries[key]
  }

  save(index)
}
