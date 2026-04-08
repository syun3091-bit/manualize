import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest) {
  const prompt = req.nextUrl.searchParams.get("prompt")
  const seed = req.nextUrl.searchParams.get("seed") ?? "1"

  if (!prompt) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 })
  }

  // turbo モデルは flux の 3〜5 倍速。サイズも抑えて生成を高速化
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=800&height=533&nologo=true&model=turbo&seed=${seed}`

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(90_000), // Pollinations は時間がかかることがある
    })

    if (!res.ok) {
      return NextResponse.json({ error: `upstream ${res.status}` }, { status: 502 })
    }

    const buffer = await res.arrayBuffer()
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=3600",
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
