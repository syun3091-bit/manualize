import { createHash } from "crypto"
import { getCount, increment, todayJST } from "./rate-limit-store"

const FREE_LIMIT = 3

export interface RateLimitResult {
  allowed: boolean
  plan: "free" | "pro"
  remaining: number   // free: 0〜3, pro: 999
  resetAt: string     // ISO8601 翌00:00 JST
}

/** IP文字列を SHA-256 → 先頭16文字にハッシュ化 */
export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 16)
}

/** 翌日 00:00 JST の ISO文字列 */
function nextResetISO(): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000)
  const tomorrow = new Date(now)
  tomorrow.setUTCDate(now.getUTCDate() + 1)
  tomorrow.setUTCHours(0, 0, 0, 0)
  // JST offset (-9h) を戻して UTC に変換してから返す
  const utc = new Date(tomorrow.getTime() - 9 * 60 * 60 * 1000)
  return utc.toISOString().replace("Z", "+09:00")
    .replace(/T(.*)/, (_, t) => `T${t.slice(0, 5)}:00+09:00`)
}

function isProCode(code: string | null | undefined): boolean {
  if (!code) return false
  const codes = (process.env.PRO_ACCESS_CODES ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
  return codes.includes(code.trim())
}

export function checkRateLimit(
  ipHash: string,
  accessCode?: string | null
): RateLimitResult {
  const resetAt = nextResetISO()

  if (isProCode(accessCode)) {
    return { allowed: true, plan: "pro", remaining: 999, resetAt }
  }

  const used = getCount(ipHash)
  const remaining = Math.max(0, FREE_LIMIT - used)
  return {
    allowed: used < FREE_LIMIT,
    plan: "free",
    remaining,
    resetAt,
  }
}

/** 生成成功後に呼ぶ。free ユーザーのカウントを消費する */
export function consumeLimit(ipHash: string): void {
  increment(ipHash)
}
