import { NextRequest, NextResponse } from "next/server"
import { hashIp, checkRateLimit } from "@/lib/rate-limit"

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  const accessCode = req.headers.get("x-access-code")
  const result = checkRateLimit(hashIp(ip), accessCode)

  return NextResponse.json({
    plan: result.plan,
    remaining: result.remaining,
    resetAt: result.resetAt,
  })
}
