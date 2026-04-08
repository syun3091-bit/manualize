import { NextRequest, NextResponse } from "next/server"
import { spawn } from "child_process"
import { randomUUID } from "crypto"
import { saveManual } from "@/lib/manual-store"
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
    const { productName, maker, modelNumber } = await req.json()
    if (!productName) {
      return NextResponse.json({ error: "productName は必須です" }, { status: 400 })
    }

    // レート制限チェック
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
          message: "本日の無料生成（3回）を使い切りました。Proコードを入力すると無制限でご利用いただけます。",
          remaining: 0,
          resetAt: limit.resetAt,
          plan: "free",
        },
        { status: 429 }
      )
    }

    const id = randomUUID()
    const args = ["--mode", "search", "--product", productName]
    if (maker) args.push("--maker", maker)
    if (modelNumber) args.push("--model", modelNumber)

    const raw = await runPython(args)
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
