"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Search, FileUp, Link2, Loader2, AlertCircle, X, ArrowLeft, ExternalLink, CheckCircle2, Clock, Trash2, Zap } from "lucide-react"
import { MOCK_MANUALS } from "@/lib/mock-data"
import { addHistory, getHistory, clearHistory, type HistoryEntry } from "@/lib/history"
import { useRateLimit } from "@/hooks/useRateLimit"
import { ProCodeDialog } from "@/components/ProCodeDialog"

type Mode = "search" | "url" | "pdf"
type Step = "input" | "searching" | "confirming" | "generating"

interface Candidate {
  title: string
  url: string
  snippet: string
}

export default function Home() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>("search")
  const [step, setStep] = useState<Step>("input")
  const [error, setError] = useState<string | null>(null)
  const [rateLimitError, setRateLimitError] = useState<{ resetAt: string } | null>(null)
  const [showProDialog, setShowProDialog] = useState(false)

  const { plan, remaining, resetAt, accessCode, setAccessCode, refresh } = useRateLimit()

  // 生成履歴
  const [history, setHistory] = useState<HistoryEntry[]>([])
  useEffect(() => { setHistory(getHistory()) }, [])

  function saveToHistory(data: Omit<HistoryEntry, "generated_at">) {
    const entry: HistoryEntry = { ...data, generated_at: new Date().toISOString() }
    addHistory(entry)
    setHistory(getHistory())
  }

  function handleClearHistory() {
    clearHistory()
    setHistory([])
  }

  // 製品名検索フォーム
  const [productName, setProductName] = useState("")
  const [maker, setMaker] = useState("")
  const [modelNumber, setModelNumber] = useState("")
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [generatingUrl, setGeneratingUrl] = useState<string | null>(null)

  // キャッシュヒット通知
  const [cacheHit, setCacheHit] = useState(false)

  // URLフォーム
  const [urlInput, setUrlInput] = useState("")

  // PDFフォーム
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function buildHeaders(contentType?: string): HeadersInit {
    const headers: HeadersInit = {}
    if (contentType) headers["Content-Type"] = contentType
    if (accessCode) headers["x-access-code"] = accessCode
    return headers
  }

  function handleRateLimitError(data: { resetAt?: string }) {
    setRateLimitError({ resetAt: data.resetAt ?? "" })
    setShowProDialog(false)
  }

  // 製品名検索 → 候補表示
  async function handleSearchCandidates() {
    if (!productName) return
    setStep("searching")
    setError(null)
    setRateLimitError(null)
    try {
      const res = await fetch("/api/search/candidates", {
        method: "POST",
        headers: buildHeaders("application/json"),
        body: JSON.stringify({ productName, maker, modelNumber }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "検索に失敗しました")
      if (!data.candidates?.length) throw new Error("検索結果が見つかりませんでした。製品名を変えて試してください。")
      setCandidates(data.candidates)
      setStep("confirming")
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました")
      setStep("input")
    }
  }

  // 候補を選んでガイド生成
  async function handleGenerateFromCandidate(url: string, force = false) {
    setGeneratingUrl(url)
    setStep("generating")
    setError(null)
    setCacheHit(false)
    setRateLimitError(null)
    try {
      const res = await fetch("/api/generate/url", {
        method: "POST",
        headers: buildHeaders("application/json"),
        body: JSON.stringify({ url, productName, force }),
      })
      const data = await res.json()
      if (res.status === 429 && data.error === "rate_limit_exceeded") {
        handleRateLimitError(data)
        setStep("confirming")
        setGeneratingUrl(null)
        return
      }
      if (!res.ok) throw new Error(data.error ?? "生成に失敗しました")
      if (data.cached) setCacheHit(true)
      refresh()
      saveToHistory(data)
      router.push(`/manual/${data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました")
      setStep("confirming")
      setGeneratingUrl(null)
    }
  }

  // URL直接生成
  async function handleUrlGenerate(force = false) {
    if (!urlInput) return
    setStep("generating")
    setError(null)
    setCacheHit(false)
    setRateLimitError(null)
    try {
      const res = await fetch("/api/generate/url", {
        method: "POST",
        headers: buildHeaders("application/json"),
        body: JSON.stringify({ url: urlInput, force }),
      })
      const data = await res.json()
      if (res.status === 429 && data.error === "rate_limit_exceeded") {
        handleRateLimitError(data)
        setStep("input")
        return
      }
      if (!res.ok) throw new Error(data.error ?? "生成に失敗しました")
      if (data.cached) setCacheHit(true)
      refresh()
      saveToHistory(data)
      router.push(`/manual/${data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました")
      setStep("input")
    }
  }

  // PDF生成
  async function handlePdfGenerate(force = false) {
    if (!pdfFile) return
    setStep("generating")
    setError(null)
    setCacheHit(false)
    setRateLimitError(null)
    try {
      const form = new FormData()
      form.append("file", pdfFile)
      if (force) form.append("force", "true")
      const headers: HeadersInit = {}
      if (accessCode) headers["x-access-code"] = accessCode
      const res = await fetch("/api/generate/pdf", { method: "POST", headers, body: form })
      const data = await res.json()
      if (res.status === 429 && data.error === "rate_limit_exceeded") {
        handleRateLimitError(data)
        setStep("input")
        return
      }
      if (!res.ok) throw new Error(data.error ?? "生成に失敗しました")
      if (data.cached) setCacheHit(true)
      refresh()
      saveToHistory(data)
      router.push(`/manual/${data.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました")
      setStep("input")
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file?.type === "application/pdf") setPdfFile(file)
  }

  function resetToInput() {
    setStep("input")
    setError(null)
    setRateLimitError(null)
    setGeneratingUrl(null)
  }

  function switchMode(m: Mode) {
    setMode(m)
    resetToInput()
  }

  const tabs: { id: Mode; label: string; icon: React.ReactNode }[] = [
    { id: "search", label: "製品名で検索", icon: <Search className="w-4 h-4" /> },
    { id: "url", label: "URLを貼る", icon: <Link2 className="w-4 h-4" /> },
    { id: "pdf", label: "PDFをアップロード", icon: <FileUp className="w-4 h-4" /> },
  ]

  // ---- ヘッダーコンポーネント ----
  function Header() {
    return (
      <header className="border-b border-gray-100 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-indigo-600">Manualize</span>
          <div className="flex items-center gap-3">
            {plan === "pro" ? (
              <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-600 text-white">
                <Zap className="w-3 h-3" />
                Pro
              </span>
            ) : (
              <button
                onClick={() => setShowProDialog(true)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full transition-colors ${
                  remaining === 0
                    ? "bg-red-100 text-red-600 hover:bg-red-200"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                残り {remaining}回
              </button>
            )}
            <span className="text-sm text-gray-400 hidden sm:inline">説明書、もう読まなくていい。</span>
          </div>
        </div>
      </header>
    )
  }

  // ---- 候補確認画面 ----
  if (mode === "search" && (step === "confirming" || step === "generating")) {
    const [top, ...rest] = candidates
    return (
      <div className="flex flex-col flex-1">
        <Header />

        <main className="flex flex-col flex-1 items-center px-6 py-12">
          <div className="w-full max-w-2xl space-y-6">
            {/* Back button */}
            <button
              onClick={resetToInput}
              disabled={step === "generating"}
              className="flex items-center gap-2 text-sm text-gray-400 hover:text-gray-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" />
              検索に戻る
            </button>

            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                「{productName}」の検索結果
              </p>
              <h2 className="text-2xl font-bold text-gray-900">この商品で合ってますか？</h2>
            </div>

            {/* Rate limit error */}
            {rateLimitError && (
              <RateLimitBanner resetAt={rateLimitError.resetAt} onProClick={() => setShowProDialog(true)} />
            )}

            {/* Error */}
            {error && (
              <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="flex-1">{error}</span>
                <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
              </div>
            )}

            {/* Top candidate */}
            {top && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-500" />
                  <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">最有力候補の商品</span>
                </div>
                <CandidateCard
                  candidate={top}
                  isPrimary
                  loading={step === "generating" && generatingUrl === top.url}
                  disabled={step === "generating"}
                  onGenerate={() => handleGenerateFromCandidate(top.url)}
                />
              </div>
            )}

            {/* Other candidates */}
            {rest.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">他の候補商品</p>
                <div className="space-y-3">
                  {rest.map((c, i) => (
                    <CandidateCard
                      key={i}
                      candidate={c}
                      isPrimary={false}
                      loading={step === "generating" && generatingUrl === c.url}
                      disabled={step === "generating"}
                      onGenerate={() => handleGenerateFromCandidate(c.url)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Fallback */}
            <p className="text-sm text-gray-400 text-center pt-2">
              見つからない場合は
              <button onClick={() => switchMode("url")} className="text-indigo-500 hover:underline mx-1">URLを直接貼る</button>
              か
              <button onClick={() => switchMode("pdf")} className="text-indigo-500 hover:underline mx-1">PDFをアップロード</button>
              してください
            </p>
          </div>
        </main>

        {showProDialog && (
          <ProCodeDialog
            onClose={() => setShowProDialog(false)}
            onSuccess={(code) => { setAccessCode(code); setRateLimitError(null) }}
          />
        )}
      </div>
    )
  }

  // ---- 検索中ローディング画面 ----
  if (step === "searching" || step === "generating") {
    const isGenerating = step === "generating"
    const msg = isGenerating
      ? (cacheHit ? "キャッシュから取得中…" : "ガイドを生成中…（30〜60秒かかります）")
      : "ウェブを検索中…"
    return (
      <div className="flex flex-col flex-1 items-center justify-center gap-5 px-6">
        <Loader2 className={`w-10 h-10 animate-spin ${cacheHit ? "text-green-400" : "text-indigo-400"}`} />
        <p className="text-base text-gray-500">{msg}</p>
        {isGenerating && cacheHit && (
          <p className="text-xs text-green-600 bg-green-50 px-3 py-1.5 rounded-full">
            ⚡ 保存済みのガイドを使用 — API呼び出しなし
          </p>
        )}
      </div>
    )
  }

  // ---- 通常入力画面 ----
  return (
    <div className="flex flex-col flex-1">
      <Header />

      <main className="flex flex-col flex-1 items-center justify-center px-6 py-20">
        <div className="w-full max-w-2xl flex flex-col items-center gap-8">
          <div className="text-center space-y-3">
            <h1 className="text-4xl font-bold tracking-tight text-gray-900">
              説明書、もう読まなくていい。
            </h1>
            <p className="text-lg text-gray-500">
              製品情報を入れるだけ。わかりやすいステップガイドに変換します。
            </p>
          </div>

          <div className="w-full border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            {/* Tabs */}
            <div className="flex border-b border-gray-100">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => switchMode(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-medium transition-colors
                    ${mode === tab.id
                      ? "text-indigo-600 border-b-2 border-indigo-500 bg-indigo-50/50"
                      : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="p-6 space-y-4">
              {/* Rate limit error */}
              {rateLimitError && (
                <RateLimitBanner resetAt={rateLimitError.resetAt} onProClick={() => setShowProDialog(true)} />
              )}

              {/* Error */}
              {!rateLimitError && error && (
                <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span className="flex-1">{error}</span>
                  <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
                </div>
              )}

              {/* Mode: search */}
              {mode === "search" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        製品名 <span className="text-indigo-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSearchCandidates()}
                        placeholder="例: BILLY ブックケース"
                        className="w-full px-4 py-3 text-base border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        メーカー
                      </label>
                      <input
                        type="text"
                        value={maker}
                        onChange={(e) => setMaker(e.target.value)}
                        placeholder="例: IKEA"
                        className="w-full px-4 py-3 text-base border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        型番
                      </label>
                      <input
                        type="text"
                        value={modelNumber}
                        onChange={(e) => setModelNumber(e.target.value)}
                        placeholder="例: 702.638.51"
                        className="w-full px-4 py-3 text-base border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                  <button
                    onClick={handleSearchCandidates}
                    disabled={!productName}
                    className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    候補を検索する
                  </button>
                </>
              )}

              {/* Mode: url */}
              {mode === "url" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      URL <span className="text-indigo-500">*</span>
                    </label>
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="例: https://www.ikea.com/jp/ja/p/billy-bookcase-..."
                      className="w-full px-4 py-3 text-base border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-400 px-1">公式サイト・商品ページ・ヘルプページなど</p>
                  </div>
                  <button
                    onClick={() => handleUrlGenerate()}
                    disabled={!urlInput}
                    className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Link2 className="w-4 h-4" />
                    ガイドを生成する
                  </button>
                </>
              )}

              {/* Mode: pdf */}
              {mode === "pdf" && (
                <>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-xl cursor-pointer transition-colors
                      ${dragging ? "border-indigo-400 bg-indigo-50" : "border-gray-200 hover:border-indigo-300 hover:bg-gray-50"}`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                    />
                    {pdfFile ? (
                      <div className="flex items-center gap-3">
                        <FileUp className="w-6 h-6 text-indigo-500" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{pdfFile.name}</p>
                          <p className="text-xs text-gray-400">{(pdfFile.size / 1024).toFixed(0)} KB</p>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); setPdfFile(null) }}
                          className="ml-2 p-1 rounded-full hover:bg-gray-200 text-gray-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <FileUp className="w-8 h-8 text-gray-300" />
                        <div className="text-center">
                          <p className="text-sm font-medium text-gray-600">PDFをドロップ、またはクリックして選択</p>
                          <p className="text-xs text-gray-400 mt-1">取扱説明書・組立説明書など</p>
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    onClick={() => handlePdfGenerate()}
                    disabled={!pdfFile}
                    className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <FileUp className="w-4 h-4" />
                    ガイドを生成する
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 履歴 or 人気の解説 */}
        <div className="w-full max-w-2xl mt-16">
          {history.length > 0 ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">
                  生成履歴
                </h2>
                <button
                  onClick={handleClearHistory}
                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  履歴を消去
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {history.map((h) => (
                  <Link
                    key={h.id}
                    href={`/manual/${h.id}`}
                    className="flex items-center justify-between p-4 border border-gray-100 rounded-xl hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-medium text-gray-900 group-hover:text-indigo-700 transition-colors truncate">
                          {h.title}
                        </p>
                        <span className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                          h.source_type === "pdf"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-indigo-100 text-indigo-600"
                        }`}>
                          {h.source_type === "pdf" ? "PDF" : "WEB"}
                        </span>
                      </div>
                      <p className="text-sm text-gray-400">
                        {h.section_count}セクション・{h.step_count}ステップ
                        <span className="mx-1.5">·</span>
                        <Clock className="w-3 h-3 inline -mt-0.5" /> {formatRelativeDate(h.generated_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-400 ml-4 shrink-0">
                      <span className="font-medium">約{h.estimated_total_minutes}分</span>
                      <span className="text-indigo-400 group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4">
                人気の解説
              </h2>
              <div className="flex flex-col gap-3">
                {MOCK_MANUALS.map((m) => (
                  <Link
                    key={m.id}
                    href={`/manual/${m.id}`}
                    className="flex items-center justify-between p-4 border border-gray-100 rounded-xl hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors group"
                  >
                    <div>
                      <p className="font-medium text-gray-900 group-hover:text-indigo-700 transition-colors">
                        {m.title}
                      </p>
                      <p className="text-sm text-gray-400 mt-0.5">
                        {m.section_count}セクション・{m.step_count}ステップ
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-400">
                      <span className="font-medium">約{m.estimated_total_minutes}分</span>
                      <span className="text-indigo-400 group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </main>

      {showProDialog && (
        <ProCodeDialog
          onClose={() => setShowProDialog(false)}
          onSuccess={(code) => { setAccessCode(code); setRateLimitError(null) }}
        />
      )}
    </div>
  )
}

// ---- レート制限バナー ----
function RateLimitBanner({ resetAt, onProClick }: { resetAt: string; onProClick: () => void }) {
  const resetTime = resetAt
    ? new Date(resetAt).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" })
    : null

  return (
    <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
      <div className="flex-1">
        <p className="font-semibold">本日の無料生成（3回）を使い切りました</p>
        {resetTime && (
          <p className="text-xs text-amber-600 mt-0.5">{resetTime} にリセットされます</p>
        )}
      </div>
      <button
        onClick={onProClick}
        className="shrink-0 flex items-center gap-1 text-xs font-semibold px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
      >
        <Zap className="w-3 h-3" />
        Proコードを入力
      </button>
    </div>
  )
}

// ---- 相対時刻 ----
function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return "たった今"
  if (min < 60) return `${min}分前`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour}時間前`
  const day = Math.floor(hour / 24)
  if (day < 7) return `${day}日前`
  return new Date(iso).toLocaleDateString("ja-JP", { month: "short", day: "numeric" })
}

// ---- 候補カードコンポーネント ----
function CandidateCard({
  candidate,
  isPrimary,
  loading,
  disabled,
  onGenerate,
}: {
  candidate: Candidate
  isPrimary: boolean
  loading: boolean
  disabled: boolean
  onGenerate: () => void
}) {
  const hostname = (() => {
    try { return new URL(candidate.url).hostname } catch { return candidate.url }
  })()

  return (
    <div className={`rounded-xl border p-4 space-y-3 transition-colors
      ${isPrimary ? "border-indigo-200 bg-indigo-50/40" : "border-gray-100 bg-white hover:border-gray-200"}`}
    >
      <div className="space-y-1">
        <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">{candidate.title}</p>
        <a
          href={candidate.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-indigo-500 transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          <span className="truncate max-w-xs">{hostname}</span>
        </a>
        {candidate.snippet && (
          <p className="text-sm text-gray-500 line-clamp-2 leading-relaxed">{candidate.snippet}</p>
        )}
      </div>
      <button
        onClick={onGenerate}
        disabled={disabled}
        className={`w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed
          ${isPrimary
            ? "bg-indigo-600 text-white hover:bg-indigo-700"
            : "bg-gray-900 text-white hover:bg-gray-700"
          }`}
      >
        {loading ? (
          <><Loader2 className="w-3.5 h-3.5 animate-spin" />生成中…</>
        ) : (
          "この商品のガイドを生成する"
        )}
      </button>
    </div>
  )
}
