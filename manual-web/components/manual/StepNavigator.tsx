"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight, Clock, Flag } from "lucide-react"
import type { Manual } from "@/types/manual"
import PreflightCard from "./PreflightCard"

/** **太字** Markdown を <strong> にレンダリングする */
function RichBody({ text }: { text: string }) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <strong key={i} className="font-semibold text-gray-900">{part}</strong> : part
      )}
    </>
  )
}

interface Props {
  manual: Manual
  currentIndex: number
  preflightDone: boolean
  onPreflightDone: () => void
  onIndexChange: (index: number, skipOverview?: boolean) => void
}

export default function StepNavigator({ manual, currentIndex, preflightDone, onPreflightDone, onIndexChange }: Props) {
  const allSteps = manual.sections.flatMap((s) =>
    s.steps.map((step) => ({ ...step, sectionTitle: s.title, sectionIcon: s.icon, sectionId: s.id }))
  )
  const [direction, setDirection] = useState(1)
  const [showSectionOverview, setShowSectionOverview] = useState(true)
  const [completedSections, setCompletedSections] = useState<Set<number>>(new Set())
  const prevIndexRef = useRef(currentIndex)

  const touchStartX = useRef<number | null>(null)
  function onTouchStart(e: React.TouchEvent) { touchStartX.current = e.touches[0].clientX }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return
    const delta = e.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) < 50) return
    if (delta < 0) goNext(); else goPrev()
  }

  useEffect(() => {
    if (prevIndexRef.current !== currentIndex) {
      setShowSectionOverview(false)
      setDirection(currentIndex > prevIndexRef.current ? 1 : -1)
      prevIndexRef.current = currentIndex
    }
  }, [currentIndex])


  if (!preflightDone) {
    return (
      <PreflightCard
        title={manual.title}
        totalMinutes={manual.estimated_total_minutes}
        totalSteps={allSteps.length}
        prerequisites={manual.prerequisites}
        onStart={onPreflightDone}
      />
    )
  }

  const current = allSteps[currentIndex]
  const totalSteps = allSteps.length
  const progress = ((currentIndex + 1) / totalSteps) * 100
  const prevStep = currentIndex > 0 ? allSteps[currentIndex - 1] : null
  const isSectionStart = !prevStep || prevStep.sectionId !== current.sectionId
  const currentSection = manual.sections.find((s) => s.id === current.sectionId)!
  const sectionNum = String(currentSection.id).padStart(2, "0")

  function goNext() {
    if (currentIndex < totalSteps - 1) {
      setDirection(1)
      const nextStep = allSteps[currentIndex + 1]
      if (nextStep && nextStep.sectionId !== current.sectionId) {
        setCompletedSections((prev) => new Set([...prev, current.sectionId]))
        setShowSectionOverview(true)
      }
      onIndexChange(currentIndex + 1)
    }
  }
  function goPrev() {
    if (currentIndex > 0) {
      setDirection(-1)
      setShowSectionOverview(false)
      onIndexChange(currentIndex - 1, true)
    }
  }

  // セクション概要
  if (showSectionOverview && isSectionStart) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-lg space-y-8"
        >
          <div className="space-y-3">
            <span className="text-xs font-medium tracking-[0.2em] text-gray-400 uppercase">Section {sectionNum}</span>
            <h2 className="text-3xl font-bold text-gray-950 leading-tight tracking-tight">{currentSection.title}</h2>
            <p className="text-sm text-gray-400">
              {currentSection.steps.length}ステップ &nbsp;·&nbsp; 約{currentSection.estimated_minutes}分
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-400">
              <span>全体の進捗</span>
              <span className="font-medium text-gray-600">{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1">
              <div className="bg-indigo-500 h-1 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <button
            onClick={() => setShowSectionOverview(false)}
            className="w-full py-3.5 bg-gray-950 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors tracking-wide"
          >
            開始する
          </button>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Progress bar */}
      <div className="w-full bg-gray-100 h-1.5 shrink-0">
        <motion.div className="bg-indigo-500 h-1.5" animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
      </div>

      {/* Step counter bar */}
      <div className="flex items-center justify-between px-6 py-3.5 border-b border-gray-100 bg-white shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold tracking-widest text-indigo-400 uppercase">{sectionNum}</span>
          <span className="text-gray-200">|</span>
          <span className="text-base text-gray-600 font-medium">{currentSection.title}</span>
        </div>
        <span className="text-sm text-gray-400 tabular-nums font-medium">{currentIndex + 1} / {totalSteps}</span>
      </div>

      {/* ── Main ── */}
      <div className="flex-1 overflow-hidden flex flex-col">

        {/* Scrollable text */}
        <div
          className="flex-1 overflow-y-auto px-6 py-7 lg:px-12 lg:py-10 flex flex-col items-center justify-center"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={`text-${currentIndex}`}
              custom={direction}
              variants={{
                enter: (d: number) => ({ x: d > 0 ? 24 : -24, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (d: number) => ({ x: d > 0 ? -24 : 24, opacity: 0 }),
              }}
              initial="enter" animate="center" exit="exit"
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="space-y-5 w-full max-w-2xl"
            >
              {/* Step number + time + page */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-[0.2em] text-gray-300 uppercase tabular-nums">
                  Step {String(currentIndex + 1).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-3">
                  {current.source_page != null && (
                    <span className="text-xs text-gray-400 flex items-center gap-1 tabular-nums">
                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="2" y="1" width="12" height="14" rx="1.5"/>
                        <line x1="5" y1="5" x2="11" y2="5"/>
                        <line x1="5" y1="8" x2="11" y2="8"/>
                        <line x1="5" y1="11" x2="9" y2="11"/>
                      </svg>
                      p.{current.source_page}
                    </span>
                  )}
                  <span className="text-xs text-gray-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    約{current.estimated_minutes}分
                  </span>
                </div>
              </div>

              {/* Title */}
              <h2 className="text-2xl lg:text-3xl font-bold text-gray-950 leading-snug tracking-tight">
                {current.title}
              </h2>

              {/* Body */}
              <p className="text-base lg:text-lg text-gray-600 leading-[1.85]">
                <RichBody text={current.body} />
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation — pinned to bottom */}
        <div
          className="border-t border-gray-100 px-6 py-5 space-y-3 shrink-0 bg-white"
          style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={goPrev}
              disabled={currentIndex === 0}
              className="p-4 border border-gray-200 rounded-xl text-gray-400 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={goNext}
              disabled={currentIndex === totalSteps - 1}
              className="flex-1 flex items-center justify-center gap-2 py-4 bg-gray-950 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors tracking-wide"
            >
              {currentIndex === totalSteps - 1 ? (
                <><Flag className="w-4 h-4" />完了</>
              ) : (
                <>次のステップへ<ChevronRight className="w-4 h-4" /></>
              )}
            </button>
          </div>
          <button className="w-full py-2 text-sm text-gray-300 hover:text-gray-500 transition-colors">
            このステップがわかりにくい
          </button>
        </div>
      </div>
    </div>
  )
}
