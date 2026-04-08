"use client"

import { motion } from "framer-motion"
import { Check } from "lucide-react"
import type { Prerequisites } from "@/types/manual"

interface Props {
  title: string
  totalMinutes: number
  totalSteps: number
  prerequisites: Prerequisites
  onStart: () => void
}

export default function PreflightCard({ title, totalMinutes, totalSteps, prerequisites, onStart }: Props) {
  return (
    <div className="flex flex-col lg:flex-row h-full overflow-y-auto lg:overflow-hidden">

      {/* ── Left ── */}
      <div className="lg:w-[44%] shrink-0 flex flex-col justify-between bg-white border-b lg:border-b-0 lg:border-r border-gray-100 px-8 py-10 lg:px-14 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-10"
        >
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-[0.2em] text-gray-400 uppercase">Before you start</p>
            <h1 className="text-3xl lg:text-[2.4rem] font-bold text-gray-950 leading-tight tracking-tight">
              {title}
            </h1>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-px bg-gray-100 rounded-xl overflow-hidden border border-gray-100">
            {[
              { value: totalSteps, label: "ステップ" },
              { value: totalMinutes, label: "分" },
              { value: prerequisites.people === 1 ? "1人" : `${prerequisites.people}人`, label: "必要人数", raw: true },
            ].map((s, i) => (
              <div key={i} className="bg-white px-4 py-5 text-center">
                <p className="text-2xl lg:text-3xl font-bold text-gray-950 tabular-nums">
                  {s.raw ? s.value : s.value}
                </p>
                <p className="text-xs text-gray-400 mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          <button
            onClick={onStart}
            className="hidden lg:flex w-full items-center justify-center gap-2 py-4 bg-gray-950 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors tracking-wide"
          >
            準備完了、はじめる
          </button>
        </motion.div>
      </div>

      {/* ── Right ── */}
      <div className="flex-1 overflow-y-auto px-8 py-10 lg:px-14 lg:py-16">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          className="space-y-10 max-w-lg"
        >
          {/* 必要なもの */}
          {prerequisites.tools.length > 0 && (
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-[0.15em] text-gray-400 uppercase">必要なもの</p>
              <ul className="space-y-0 divide-y divide-gray-50">
                {prerequisites.tools.map((tool, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: 0.1 + i * 0.04 }}
                    className="flex items-center gap-4 py-3.5"
                  >
                    <span className="w-5 h-5 rounded-full border border-gray-200 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-gray-300" strokeWidth={3} />
                    </span>
                    <span className="text-base text-gray-700">{tool}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}

          {/* 作業スペース */}
          {prerequisites.workspace && (
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-[0.15em] text-gray-400 uppercase">作業スペース</p>
              <p className="text-base text-gray-700 leading-relaxed">{prerequisites.workspace}</p>
            </div>
          )}

          {/* 注意事項 */}
          {prerequisites.notes && prerequisites.notes.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-[0.15em] text-gray-400 uppercase">注意事項</p>
              <ul className="space-y-2">
                {prerequisites.notes.map((note, i) => (
                  <li key={i} className="flex items-start gap-3 text-base text-gray-600 leading-relaxed">
                    <span className="mt-2 w-1 h-1 rounded-full bg-gray-400 shrink-0" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* モバイル CTA */}
          <button
            onClick={onStart}
            className="lg:hidden w-full py-4 bg-gray-950 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors tracking-wide"
          >
            準備完了、はじめる
          </button>
        </motion.div>
      </div>

    </div>
  )
}
