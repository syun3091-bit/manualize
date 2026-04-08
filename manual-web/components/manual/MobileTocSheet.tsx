"use client"

import { motion, AnimatePresence } from "framer-motion"
import { X } from "lucide-react"
import type { Manual } from "@/types/manual"
import TableOfContents from "./TableOfContents"

interface Props {
  manual: Manual
  currentStepIndex: number
  preflightDone: boolean
  open: boolean
  onClose: () => void
  onStepClick: (index: number) => void
  onPreflightClick: () => void
}

export default function MobileTocSheet({ manual, currentStepIndex, preflightDone, open, onClose, onStepClick, onPreflightClick }: Props) {
  function handleStepClick(index: number) {
    onStepClick(index)
    onClose()
  }

  function handlePreflightClick() {
    onPreflightClick()
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl shadow-2xl flex flex-col"
            style={{ maxHeight: "80dvh", paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-200 rounded-full" />
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <span className="text-base font-semibold text-gray-900">目次</span>
              <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 transition-colors text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              <TableOfContents
                manual={manual}
                currentStepIndex={currentStepIndex}
                preflightDone={preflightDone}
                onStepClick={handleStepClick}
                onPreflightClick={handlePreflightClick}
              />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
