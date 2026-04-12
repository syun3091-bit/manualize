import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Manualize — 説明書を3分で理解する",
  description: "難しい説明書を、誰でもわかるステップガイドに変換します。",
    verification: {
          google: "rlleWX-swaPRhvEF3PEIXNiXD2EqfYUsj9FsSPhFwks",
    },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body
        className="min-h-full flex flex-col bg-white text-gray-900"
        style={{ fontFamily: "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', sans-serif" }}
      >
        {children}
      </body>
    </html>
  )
}
