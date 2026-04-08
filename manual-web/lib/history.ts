const STORAGE_KEY = "manualize_history"
const MAX_ENTRIES = 30

export interface HistoryEntry {
  id: string
  title: string
  product_name: string
  estimated_total_minutes: number
  section_count: number
  step_count: number
  source_type: "public" | "pdf"
  generated_at: string // ISO 8601
}

export function getHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return []
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
  } catch {
    return []
  }
}

export function addHistory(entry: HistoryEntry): void {
  const prev = getHistory().filter((h) => h.id !== entry.id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, ...prev].slice(0, MAX_ENTRIES)))
}

export function clearHistory(): void {
  localStorage.removeItem(STORAGE_KEY)
}
