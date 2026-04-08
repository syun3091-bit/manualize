"""
製品名・メーカー・型番からウェブ検索し、説明書コンテンツを収集する。
"""
import sys
from ddgs import DDGS
from fetcher import fetch_from_url


def search_candidates(
    product_name: str,
    maker: str = "",
    model_number: str = "",
    max_results: int = 6,
) -> list[dict]:
    """
    製品情報でウェブ検索し、候補URLリストを返す（コンテンツ取得なし）。
    Returns: [{ title, url, snippet }]
    """
    parts = [p.strip() for p in [maker, product_name, model_number] if p.strip()]
    base_query = " ".join(parts)
    # 公式商品ページを優先して探す
    query = f"{base_query} 公式"

    print(f"[searcher] 候補検索: {query}", flush=True, file=sys.stderr)

    with DDGS() as ddgs:
        results = list(ddgs.text(query, max_results=max_results, region="jp-jp"))

    if not results:
        # 日本語結果がなければ英語で再試行
        fallback = base_query
        print(f"[searcher] 英語で再試行: {fallback}", flush=True, file=sys.stderr)
        with DDGS() as ddgs:
            results = list(ddgs.text(fallback, max_results=max_results))

    return [
        {
            "title": r.get("title", ""),
            "url": r.get("href", ""),
            "snippet": r.get("body", ""),
        }
        for r in results
        if r.get("href")
    ]


def search_and_fetch(
    product_name: str,
    maker: str = "",
    model_number: str = "",
    max_sources: int = 2,
) -> tuple[str, list[str]]:
    """
    製品情報でウェブ検索し、上位ページのコンテンツを結合して返す。

    Returns:
        (combined_content, source_urls)
    Raises:
        ValueError: 検索結果が見つからない、またはコンテンツ取得に失敗した場合
    """
    # 検索クエリ構築
    parts = [p.strip() for p in [maker, product_name, model_number] if p.strip()]
    base_query = " ".join(parts)
    query = f"{base_query} 使い方 マニュアル 手順"

    print(f"[searcher] 検索クエリ: {query}", flush=True, file=sys.stderr)

    with DDGS() as ddgs:
        results = list(ddgs.text(query, max_results=8, region="jp-jp"))

    if not results:
        # 英語でも再試行
        fallback_query = f"{base_query} how to use manual guide"
        print(f"[searcher] 日本語で結果なし。英語で再試行: {fallback_query}", flush=True, file=sys.stderr)
        with DDGS() as ddgs:
            results = list(ddgs.text(fallback_query, max_results=8))

    if not results:
        raise ValueError(f"「{base_query}」の検索結果が見つかりませんでした。製品名・メーカー名を確認してください。")

    print(f"[searcher] {len(results)}件の候補を取得。コンテンツ収集中…", flush=True, file=sys.stderr)

    contents: list[str] = []
    sources: list[str] = []

    for r in results:
        if len(contents) >= max_sources:
            break
        url = r.get("href", "")
        title = r.get("title", url)
        if not url:
            continue
        try:
            content = fetch_from_url(url)
            # コンテンツが短すぎるページはスキップ
            if len(content) < 300:
                continue
            print(f"[searcher] ✓ {title[:60]}", flush=True, file=sys.stderr)
            contents.append(f"[出典: {title}]\n{content}")
            sources.append(url)
        except Exception as e:
            print(f"[searcher] ✗ {title[:40]}: {e}", flush=True, file=sys.stderr)
            continue

    if not contents:
        raise ValueError(
            "検索結果のページからコンテンツを取得できませんでした。"
            "URLを直接貼り付けるか、PDFをアップロードしてください。"
        )

    combined = "\n\n---\n\n".join(contents)
    return combined, sources
