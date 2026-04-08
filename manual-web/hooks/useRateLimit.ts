"use client"

import { useState, useEffect, useCallback } from "react"

export interface RateLimitState {
  plan: "free" | "pro"
  remaining: number
  resetAt: string | null
}

const STORAGE_KEY = "manualize_access_code"

export function useRateLimit() {
  const [state, setState] = useState<RateLimitState>({
    plan: "free",
    remaining: 3,
    resetAt: null,
  })
  const [accessCode, setAccessCodeState] = useState<string>("")

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? ""
    setAccessCodeState(saved)
  }, [])

  const refresh = useCallback(async (code?: string) => {
    const useCode = code !== undefined ? code : (localStorage.getItem(STORAGE_KEY) ?? "")
    try {
      const headers: HeadersInit = {}
      if (useCode) headers["x-access-code"] = useCode
      const res = await fetch("/api/rate-limit", { headers })
      if (res.ok) {
        const data = await res.json()
        setState({
          plan: data.plan,
          remaining: data.remaining,
          resetAt: data.resetAt,
        })
      }
    } catch {
      // ネットワークエラーはサイレントに
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  function setAccessCode(code: string) {
    localStorage.setItem(STORAGE_KEY, code)
    setAccessCodeState(code)
    refresh(code)
  }

  function clearAccessCode() {
    localStorage.removeItem(STORAGE_KEY)
    setAccessCodeState("")
    refresh("")
  }

  return { ...state, accessCode, setAccessCode, clearAccessCode, refresh }
}
