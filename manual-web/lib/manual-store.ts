import { writeFileSync, readFileSync, mkdirSync, existsSync } from "fs"
import { join } from "path"
import type { Manual } from "@/types/manual"

// PERSISTENT_DIR 環境変数があればそこに保存（Railway volume対応）、なければ public/manuals/
const MANUALS_DIR = process.env.PERSISTENT_DIR
  ? join(process.env.PERSISTENT_DIR, "manuals")
  : join(process.cwd(), "public", "manuals")

function ensureDir() {
  if (!existsSync(MANUALS_DIR)) mkdirSync(MANUALS_DIR, { recursive: true })
}

export function saveManual(id: string, manual: Manual): void {
  ensureDir()
  writeFileSync(join(MANUALS_DIR, `${id}.json`), JSON.stringify(manual), "utf-8")
}

export function getManual(id: string): Manual | undefined {
  const path = join(MANUALS_DIR, `${id}.json`)
  if (!existsSync(path)) return undefined
  try {
    return JSON.parse(readFileSync(path, "utf-8")) as Manual
  } catch {
    return undefined
  }
}
