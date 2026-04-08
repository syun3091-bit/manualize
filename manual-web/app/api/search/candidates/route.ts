import { NextRequest, NextResponse } from "next/server"
import { spawn } from "child_process"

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

    const args = ["--mode", "candidates", "--product", productName]
    if (maker) args.push("--maker", maker)
    if (modelNumber) args.push("--model", modelNumber)

    const raw = await runPython(args)
    const data = JSON.parse(raw) as { candidates: { title: string; url: string; snippet: string }[] }

    return NextResponse.json(data)
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
