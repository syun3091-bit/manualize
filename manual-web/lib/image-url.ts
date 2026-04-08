/** ステップタイトルから決定論的なseed整数を生成 */
export function strToSeed(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) >>> 0
  }
  return h % 999983
}

/** ステップのAI画像取得URLを構築 */
export function buildStepImageUrl(
  productName: string,
  stepTitle: string,
  stepBody: string,
): string {
  const prompt =
    `${productName} assembly instruction: ${stepTitle}. ` +
    `${stepBody.slice(0, 100)}. ` +
    `Step-by-step instructional illustration, clean flat design, minimal, white background, no text overlay, technical manual style`
  const seed = strToSeed(stepTitle + productName)
  return `/api/image/generate?prompt=${encodeURIComponent(prompt)}&seed=${seed}`
}

/** URLをブラウザキャッシュにプリフェッチ（表示前に裏で読み込み） */
export function prefetchImage(url: string): void {
  if (typeof window === "undefined") return
  const img = new window.Image()
  img.src = url
}
