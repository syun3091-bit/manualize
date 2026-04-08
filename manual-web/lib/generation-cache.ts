/**
 * 生成結果キャッシュ
 * - URLキャッシュ: 同じURLは TTL_DAYS 以内なら再生成しない
 * - PDFキャッシュ: 同じファイル内容（SHA-256）なら永続キャッシュ
 * - public/cache/index.json に保存（ホットリロード耐性）
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"
import { join } from "path"
import { createHash } from "crypto"

// PERSISTENT_DIR 環境変数があればそこに保存（Railway volume対応）
const CACHE_DIR = process.env.PERSISTENT_DIR
  ? join(process.env.PERSISTENT_DIR, "cache")
  : join(process.cwd(), "public", "cache")
const CACHE_FILE = join(CACHE_DIR, "index.json")
const TTL_DAYS = 7

interface CacheEntry {
  manual_id: string
  title: string
  product_name: string
  created_at: string
  expires_at: string | null  // null = 無期限（PDF）
}

interface CacheIndex {
  version: number
  entries: Record<string, CacheEntry>
}

function load(): CacheIndex {
  if (!existsSync(CACHE_FILE)) return { version: 1, entries: {} }
  try {
    return JSON.parse(readFileSync(CACHE_FILE, "utf-8"))
  } catch {
    return { version: 1, entries: {} }
  }
}

function save(index: CacheIndex) {
  mkdirSync(CACHE_DIR, { recursive: true })
  writeFileSync(CACHE_FILE, JSON.stringify(index, null, 2), "utf-8")
}

function isExpired(entry: CacheEntry): boolean {
  if (!entry.expires_at) return false  // 無期限
  return new Date() > new Date(entry.expires_at)
}

/** URLキャッシュをルックアップ。有効なエントリがあれば返す */
export function getCachedByUrl(url: string): CacheEntry | null {
  const index = load()
  const key = `url:${url}`
  const entry = index.entries[key]
  if (!entry || isExpired(entry)) return null
  return entry
}

/** PDFキャッシュをルックアップ（内容ハッシュベース） */
export function getCachedByPdfHash(hash: string): CacheEntry | null {
  const index = load()
  const key = `pdf:${hash}`
  const entry = index.entries[key]
  if (!entry || isExpired(entry)) return null
  return entry
}

/** URLキャッシュを保存 */
export function cacheUrl(url: string, data: Omit<CacheEntry, "created_at" | "expires_at">) {
  const index = load()
  const now = new Date()
  const expires = new Date(now)
  expires.setDate(expires.getDate() + TTL_DAYS)
  index.entries[`url:${url}`] = {
    ...data,
    created_at: now.toISOString(),
    expires_at: expires.toISOString(),
  }
  save(index)
}

/** PDFキャッシュを保存（無期限） */
export function cachePdf(hash: string, data: Omit<CacheEntry, "created_at" | "expires_at">) {
  const index = load()
  index.entries[`pdf:${hash}`] = {
    ...data,
    created_at: new Date().toISOString(),
    expires_at: null,
  }
  save(index)
}

/** Buffer の SHA-256 ハッシュ */
export function hashBuffer(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex").slice(0, 16)
}

/** キャッシュを強制削除（URL） */
export function invalidateUrl(url: string) {
  const index = load()
  delete index.entries[`url:${url}`]
  save(index)
}
