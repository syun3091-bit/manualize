import { NextRequest, NextResponse } from "next/server"
import { spawn } from "child_process"
import { randomUUID } from "crypto"
import { saveManual, getManual } from "@/lib/manual-store"
import { getCachedByUrl, cacheUrl, invalidateUrl } from "@/lib/generation-cache"
import { hashIp, checkRateLimit, consumeLimit } from "@/lib/rate-limit"
import type { Manual } from "@/types/manual"

const PYTHON = process.env.PYTHON_PATH ?? "python"
const PIPELINE_DIR = process.env.PIPELINE_DIR ?? ""

function runPython(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON, ["-X", "utf8", "generate_json.py", ...args], {
      cwd: PIPELINE_DIR,
      env: { ...process.env },
    })

    let stdout = ""
    let stderr = ""
    proc.stdout.on("data", (d) => (stdout += d.toString()))
    proc.stderr.on("data", (d) => (stderr += d.toString()))
    proc.on("close", (code) => {
      if (code !== 0) reject(new Error(stderr || `exit code ${code}`))
      else resolve(stdout.trim())
    })
  })
}

export async function POST(req: NextRequest) {
  try {
    const { url, productName = "", force = false } = await req.json()
    if (!url) {
      return NextResponse.json({ error: "url は必須です" }, { status: 400 })
    }

    // キャッシュHIT → レート制限なしで即返却
    if (!force) {
      const cached = getCachedByUrl(url)
      if (cached) {
        const manual = getManual(cached.manual_id)
        if (manual) {
          return NextResponse.json({
            id: cached.manual_id,
            title: cached.title,
            product_name: cached.product_name,
            estimated_total_minutes: manual.estimated_total_minutes,
            section_count: manual.sections.length,
            step_count: manual.sections.reduce((s, sec) => s + sec.steps.length, 0),
            source_type: manual.source_type,
            cached: true,
            plan: "free",
            remaining: null,
          })
        }
        invalidateUrl(url)
      }
    }

    // キャッシュMISS → レート制限チェック
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "unknown"
    const accessCode = req.headers.get("x-access-code")
    const ipHash = hashIp(ip)
    const limit = checkRateLimit(ipHash, accessCode)

    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: "rate_limit_exceeded",
          message: `本日の無料生成（3回）を使い切りました。Proコードを入力すると無制限でご利用いただけます。`,
          remaining: 0,
          resetAt: limit.resetAt,
          plan: "free",
        },
        { status: 429 }
      )
    }

    const id = randomUUID()
    const raw = await runPython(["--mode", "url", "--url", url, "--product", productName])
    const data = JSON.parse(raw) as Omit<Manual, "id" | "prerequisites">

    if ("error" in data) {
      return NextResponse.json({ error: (data as { error: string }).error }, { status: 500 })
    }

    const manual: Manual = {
      ...data,
      id,
      prerequisites: { tools: [], people: 1 },
    }
    saveManual(id, manual)
    cacheUrl(url, { manual_id: id, title: manual.title, product_name: manual.product_name })
    if (limit.plan === "free") consumeLimit(ipHash)

    return NextResponse.json({
      id,
      title: manual.title,
      product_name: manual.product_name,
      estimated_total_minutes: manual.estimated_total_minutes,
      section_count: manual.sections.length,
      step_count: manual.sections.reduce((s, sec) => s + sec.steps.length, 0),
      source_type: manual.source_type,
      cached: false,
      plan: limit.plan,
      remaining: limit.plan === "free" ? limit.remaining - 1 : 999,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
