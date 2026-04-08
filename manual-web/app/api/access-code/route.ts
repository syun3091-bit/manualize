import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  const { code } = await req.json()
  if (!code || typeof code !== "string") {
    return NextResponse.json({ valid: false }, { status: 400 })
  }

  const codes = (process.env.PRO_ACCESS_CODES ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)

  return NextResponse.json({ valid: codes.includes(code.trim()) })
}
