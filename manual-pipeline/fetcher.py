import sys
import time
import httpx
from bs4 import BeautifulSoup
import pdfplumber
import re


def fetch_images_from_url(url: str, max_count: int = 30) -> list[str]:
    """URLから本文に含まれる画像URLリストを返す（小さすぎる画像は除外）"""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        )
    }
    try:
        with httpx.Client(timeout=15, follow_redirects=True) as client:
            r = client.get(url, headers=headers)
            r.raise_for_status()
    except Exception:
        return []

    soup = BeautifulSoup(r.text, "html.parser")
    base = url.split("?")[0].rsplit("/", 1)[0]

    images = []
    for img in soup.find_all("img"):
        src = img.get("src") or img.get("data-src") or img.get("data-lazy-src")
        if not src:
            continue
        # 相対URLを絶対URLに変換
        if src.startswith("//"):
            src = "https:" + src
        elif src.startswith("/"):
            from urllib.parse import urlparse
            parsed = urlparse(url)
            src = f"{parsed.scheme}://{parsed.netloc}{src}"
        elif not src.startswith("http"):
            src = base + "/" + src

        # SVG・小さすぎる画像を除外
        if src.endswith(".svg"):
            continue
        w = img.get("width", "")
        h = img.get("height", "")
        try:
            if int(w) < 100 or int(h) < 80:
                continue
        except (ValueError, TypeError):
            pass

        if src not in images:
            images.append(src)
        if len(images) >= max_count:
            break

    return images


def fetch_from_url(url: str, max_retries: int = 3) -> str:
    """URLからテキストを取得する（429時はリトライ）"""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        )
    }
    response = None
    for attempt in range(max_retries):
        with httpx.Client(timeout=30, follow_redirects=True) as client:
            r = client.get(url, headers=headers)
            if r.status_code == 429:
                wait = 10 * (attempt + 1)
                print(f"  Rate limited. {wait}秒待ってリトライします... ({attempt + 1}/{max_retries})", file=sys.stderr)
                time.sleep(wait)
                continue
            r.raise_for_status()
            response = r
            break

    if response is None:
        raise RuntimeError(f"429 Rate Limit: {max_retries}回リトライしましたが取得できませんでした")

    soup = BeautifulSoup(response.text, "html.parser")

    # ナビゲーション・フッター・広告などを除去
    for tag in soup(["nav", "footer", "header", "script", "style", "aside"]):
        tag.decompose()

    # メインコンテンツを優先的に取得
    main = (
        soup.find("main")
        or soup.find("article")
        or soup.find(id=re.compile(r"(content|main|article)", re.I))
        or soup.find(class_=re.compile(r"(content|main|article|body)", re.I))
        or soup.body
    )

    text = main.get_text(separator="\n", strip=True) if main else soup.get_text(separator="\n", strip=True)

    # 連続する空行を圧縮
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def fetch_images_from_pdf(pdf_path: str, output_dir: str) -> list[str]:
    """PDFに埋め込まれた画像を抽出してoutput_dirに保存し、ファイル名リストを返す"""
    import os
    try:
        import fitz  # PyMuPDF
    except ImportError:
        print("[fetcher] PyMuPDF が未インストールのため画像抽出をスキップします", file=sys.stderr)
        return []

    os.makedirs(output_dir, exist_ok=True)
    filenames = []
    try:
        doc = fitz.open(pdf_path)
        seen_xrefs: set[int] = set()
        idx = 0
        for page_num in range(len(doc)):
            for img_meta in doc[page_num].get_images(full=True):
                xref = img_meta[0]
                if xref in seen_xrefs:
                    continue
                seen_xrefs.add(xref)
                try:
                    base = doc.extract_image(xref)
                    ext = base["ext"]
                    if ext not in ("png", "jpeg", "jpg"):
                        continue
                    # 小さすぎる画像は除外（アイコン・飾り罫など）
                    w, h = base.get("width", 0), base.get("height", 0)
                    if w < 100 or h < 80:
                        continue
                    filename = f"img-{idx+1:03d}.{ext}"
                    with open(os.path.join(output_dir, filename), "wb") as f:
                        f.write(base["image"])
                    filenames.append(filename)
                    idx += 1
                except Exception as e:
                    print(f"[fetcher] 画像抽出エラー xref={xref}: {e}", file=sys.stderr)
        doc.close()
    except Exception as e:
        print(f"[fetcher] PDF画像抽出失敗: {e}", file=sys.stderr)

    print(f"[fetcher] PDF画像 {len(filenames)} 件を抽出: {output_dir}", file=sys.stderr)
    return filenames


def fetch_from_pdf(pdf_path: str) -> str:
    """PDFからテキストと画像情報を取得する"""
    texts = []
    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages):
            page_text = page.extract_text()
            if page_text:
                texts.append(f"--- ページ {i + 1} ---\n{page_text}")

            # 表がある場合はテキスト変換して追加
            tables = page.extract_tables()
            for table in tables:
                for row in table:
                    row_text = " | ".join(str(cell or "") for cell in row)
                    if row_text.strip(" |"):
                        texts.append(row_text)

    return "\n\n".join(texts)
