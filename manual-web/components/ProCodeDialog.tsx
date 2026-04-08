"use client"

import { useState } from "react"
import { X, Loader2, CheckCircle2, AlertCircle } from "lucide-react"

interface Props {
  onClose: () => void
  onSuccess: (code: string) => void
}

export function ProCodeDialog({ onClose, onSuccess }: Props) {
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!code.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/access-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      })
      const data = await res.json()
      if (data.valid) {
        onSuccess(code.trim())
        onClose()
      } else {
        setError("コードが無効です。正しいProコードを入力してください。")
      }
    } catch {
      setError("検証に失敗しました。もう一度お試しください。")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Proコードを入力</h2>
            <p className="text-sm text-gray-500 mt-0.5">無制限でガイドを生成できます</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              アクセスコード
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => { setCode(e.target.value); setError(null) }}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder="MANU-XXXX-XXXX"
              className="w-full px-4 py-3 text-base border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono"
              autoFocus
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={!code.trim() || loading}
            className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" />確認中…</>
            ) : (
              <><CheckCircle2 className="w-4 h-4" />Proプランを有効化</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
