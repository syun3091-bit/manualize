"use client"

import { useState } from "react"
import { ChevronDown, ClipboardList } from "lucide-react"
import type { Manual } from "@/types/manual"

interface Props {
  manual: Manual
  currentStepIndex: number
  preflightDone: boolean
  onStepClick: (index: number) => void
  onPreflightClick: () => void
}

export default function TableOfContents({ manual, currentStepIndex, preflightDone, onStepClick, onPreflightClick }: Props) {
  let counter = 0
  const sectionOfCurrent = manual.sections.findIndex((s) => {
    const start = counter
    counter += s.steps.length
    return currentStepIndex < counter && currentStepIndex >= start
  })
  const [openSections, setOpenSections] = useState<Set<number>>(
    () => new Set([sectionOfCurrent === -1 ? 0 : sectionOfCurrent])
  )

  function toggleSection(idx: number) {
    setOpenSections((prev) => {
      const next = new Set(prev)
      next.has(idx) ? next.delete(idx) : next.add(idx)
      return next
    })
  }

  let globalIndex = 0
  return (
    <nav className="space-y-1">
      {/* はじめる前に */}
      <button
        onClick={onPreflightClick}
        className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors group hover:bg-gray-50 ${
          !preflightDone ? "bg-indigo-50/60" : ""
        }`}
      >
        <ClipboardList className={`w-4 h-4 shrink-0 ${!preflightDone ? "text-indigo-400" : "text-gray-300"}`} />
        <span className={`text-base font-semibold flex-1 ${
          !preflightDone ? "text-indigo-700" : "text-gray-400 group-hover:text-gray-700"
        }`}>
          はじめる前に
        </span>
      </button>

      {/* セクション一覧 */}
      {manual.sections.map((section, sectionIdx) => {
        const sectionNum = String(section.id).padStart(2, "0")
        const isOpen = openSections.has(sectionIdx)
        const stepElements = section.steps.map((step) => {
          const idx = globalIndex++
          const isActive = preflightDone && idx === currentStepIndex
          const isDone = preflightDone && idx < currentStepIndex
          return { step, idx, isActive, isDone }
        })
        const sectionDone = preflightDone && stepElements.every((s) => s.isDone)
        const sectionActive = preflightDone && stepElements.some((s) => s.isActive)

        return (
          <div key={section.id}>
            <button
              onClick={() => toggleSection(sectionIdx)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors group hover:bg-gray-50 ${
                sectionActive ? "bg-indigo-50/60" : ""
              }`}
            >
              <span className={`text-sm font-bold tracking-widest w-7 shrink-0 ${
                sectionDone ? "text-green-400" : sectionActive ? "text-indigo-500" : "text-gray-300"
              }`}>
                {sectionDone ? "✓" : sectionNum}
              </span>
              <span className={`text-base font-semibold flex-1 truncate ${
                sectionDone ? "text-gray-400" : sectionActive ? "text-indigo-700" : "text-gray-600 group-hover:text-gray-900"
              }`}>
                {section.title}
              </span>
              <span className="text-sm text-gray-300 shrink-0">{section.estimated_minutes}分</span>
              <ChevronDown className={`w-4 h-4 text-gray-300 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
              <div className="mt-1 mb-2 space-y-0.5 pl-4">
                {stepElements.map(({ step, idx, isActive, isDone }) => (
                  <button
                    key={step.id}
                    onClick={() => onStepClick(idx)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors group cursor-pointer ${
                      isActive ? "bg-indigo-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <span className={`text-sm tabular-nums font-mono shrink-0 w-6 text-right ${
                      isDone ? "text-green-400" : isActive ? "text-indigo-500 font-bold" : "text-gray-300"
                    }`}>
                      {isDone ? "✓" : idx + 1}
                    </span>
                    <span className={`text-sm leading-snug flex-1 min-w-0 ${
                      isActive ? "text-indigo-700 font-semibold" : isDone ? "text-gray-300 line-through" : "text-gray-600 group-hover:text-gray-900"
                    }`}>
                      {step.title}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
