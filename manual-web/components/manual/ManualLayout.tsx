"use client"

import { useState, useRef, useCallback } from "react"
import Link from "next/link"
import { ArrowLeft, Clock, PanelLeftClose, PanelLeftOpen, List } from "lucide-react"
import type { Manual } from "@/types/manual"
import StepNavigator from "./StepNavigator"
import TableOfContents from "./TableOfContents"
import MobileTocSheet from "./MobileTocSheet"

const TOC_MIN = 220
const TOC_MAX = 480
const TOC_DEFAULT = 300

export default function ManualLayout({ manual }: { manual: Manual }) {
  const allSteps = manual.sections.flatMap((s) => s.steps)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [preflightDone, setPreflightDone] = useState(false)
  const [tocWidth, setTocWidth] = useState(TOC_DEFAULT)
  const [tocOpen, setTocOpen] = useState(true)
  const [mobileTocOpen, setMobileTocOpen] = useState(false)
  const dragging = useRef(false)
  const progress = Math.round(((currentStepIndex + 1) / allSteps.length) * 100)

  function handleNavigate(index: number) {
    setCurrentStepIndex(index)
  }

  function handleGoToPreflight() {
    setPreflightDone(false)
    setMobileTocOpen(false)
  }

  const onDragStart = useCallback((e: React.MouseEvent) => {
    dragging.current = true
    const startX = e.clientX
    const startW = tocWidth
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return
      setTocWidth(Math.min(TOC_MAX, Math.max(TOC_MIN, startW + (e.clientX - startX))))
    }
    const onUp = () => {
      dragging.current = false
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }, [tocWidth])

  return (
    <div className="flex flex-col h-dvh select-none">
      {/* Header */}
      <header className="border-b border-gray-100 px-5 shrink-0" style={{ paddingTop: `calc(env(safe-area-inset-top) + 1rem)`, paddingBottom: "1rem" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="p-2 rounded-xl hover:bg-gray-100 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center">
              <ArrowLeft className="w-5 h-5 text-gray-500" />
            </Link>
            <div>
              <h1 className="text-base font-semibold text-gray-900 leading-tight line-clamp-1">{manual.title}</h1>
              <div className="flex items-center gap-2 text-sm text-gray-400 mt-0.5">
                <Clock className="w-3.5 h-3.5" />
                <span>約{manual.estimated_total_minutes}分</span>
                <span>·</span>
                <span>{allSteps.length}ステップ</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {preflightDone && <span className="text-base font-bold text-indigo-600">{progress}%</span>}
            <button
              onClick={() => setMobileTocOpen(true)}
              className="lg:hidden p-2.5 rounded-xl hover:bg-gray-100 transition-colors text-gray-500 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <List className="w-5 h-5" />
            </button>
            <button
              onClick={() => setTocOpen((v) => !v)}
              className="hidden lg:flex p-2 rounded-lg hover:bg-gray-100 transition-colors text-gray-400 hover:text-gray-700"
            >
              {tocOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* TOC — desktop */}
        {tocOpen && (
          <>
            <aside className="hidden lg:flex shrink-0 flex-col border-r border-gray-100 overflow-y-auto" style={{ width: tocWidth }}>
              <div className="px-5 pt-5 pb-2">
                <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider">目次</p>
              </div>
              <div className="flex-1 px-3 pb-5">
                <TableOfContents
                  manual={manual}
                  currentStepIndex={currentStepIndex}
                  preflightDone={preflightDone}
                  onStepClick={setCurrentStepIndex}
                  onPreflightClick={handleGoToPreflight}
                />
              </div>
            </aside>
            <div
              onMouseDown={onDragStart}
              className="hidden lg:block w-1 shrink-0 cursor-col-resize hover:bg-indigo-300 bg-transparent transition-colors active:bg-indigo-400"
            />
          </>
        )}

        {/* Step navigator */}
        <main className="flex-1 overflow-hidden">
          <StepNavigator
            manual={manual}
            currentIndex={currentStepIndex}
            preflightDone={preflightDone}
            onPreflightDone={() => setPreflightDone(true)}
            onIndexChange={handleNavigate}
          />
        </main>
      </div>

      {/* Mobile TOC */}
      <MobileTocSheet
        manual={manual}
        currentStepIndex={currentStepIndex}
        preflightDone={preflightDone}
        open={mobileTocOpen}
        onClose={() => setMobileTocOpen(false)}
        onStepClick={handleNavigate}
        onPreflightClick={handleGoToPreflight}
      />
    </div>
  )
}
