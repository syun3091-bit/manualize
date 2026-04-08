import sys
import json
import anthropic
from models import Manual, QualityResult
from prompts import SYSTEM_PROMPT, build_user_prompt
from quality_check import check_quality
from fetcher import fetch_from_url, fetch_from_pdf


# Claude API に渡す tool（構造化出力用）
MANUAL_TOOL = {
    "name": "output_manual",
    "description": "解説コンテンツを構造化JSONとして出力する",
    "input_schema": {
        "type": "object",
        "properties": {
            "title": {"type": "string", "description": "解説ページのタイトル"},
            "product_name": {"type": "string", "description": "製品名"},
            "estimated_total_minutes": {"type": "number", "description": "全体の推定所要時間（分）"},
            "sections": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "title": {"type": "string"},
                        "icon": {"type": "string"},
                        "estimated_minutes": {"type": "number"},
                        "steps": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "id": {"type": "integer"},
                                    "title": {"type": "string"},
                                    "body": {
                                        "type": "string",
                                        "description": "3行以内の説明文。重要な情報は **太字** で本文中に組み込む"
                                    },
                                    "estimated_minutes": {"type": "number"},
                                    "source_page": {
                                        "type": "integer",
                                        "description": "このステップの説明が記載されている元資料のページ番号。PDFの場合は「--- ページ N ---」マーカーから判断。URLの場合は省略"
                                    }
                                },
                                "required": ["id", "title", "body", "estimated_minutes"]
                            }
                        }
                    },
                    "required": ["id", "title", "icon", "estimated_minutes", "steps"]
                }
            }
        },
        "required": ["title", "product_name", "estimated_total_minutes", "sections"]
    }
}


def generate_from_url(url: str, product_name: str) -> tuple[Manual, QualityResult]:
    content = fetch_from_url(url)
    return _generate(content, product_name, source_type="public")


def generate_from_pdf(pdf_path: str, product_name: str) -> tuple[Manual, QualityResult]:
    content = fetch_from_pdf(pdf_path)
    return _generate(content, product_name, source_type="pdf")


def generate_from_text(text: str, product_name: str, source_type: str = "public") -> tuple[Manual, QualityResult]:
    return _generate(text, product_name, source_type=source_type)


def _generate(content: str, product_name: str, source_type: str) -> tuple[Manual, QualityResult]:
    import os
    # MANUAL_MODEL 環境変数で切り替え可能（デフォルト: Sonnet）
    # 節約時: claude-haiku-4-5-20251001（約1/15のコスト）
    model = os.environ.get("MANUAL_MODEL", "claude-sonnet-4-6")
    client = anthropic.Anthropic()

    print(f"[pipeline] model={model}", file=sys.stderr)
    response = client.messages.create(
        model=model,
        max_tokens=8192,
        system=SYSTEM_PROMPT,
        tools=[MANUAL_TOOL],
        tool_choice={"type": "tool", "name": "output_manual"},
        messages=[
            {"role": "user", "content": build_user_prompt(content, product_name, source_type)}
        ]
    )

    tool_use_block = next((b for b in response.content if b.type == "tool_use"), None)
    if tool_use_block is None:
        print("[DEBUG] response.content:", response.content, file=sys.stderr)
        print("[DEBUG] stop_reason:", response.stop_reason, file=sys.stderr)
        raise ValueError("Claude が tool_use を返しませんでした")

    raw = tool_use_block.input
    if "sections" not in raw:
        print("[DEBUG] tool input keys:", list(raw.keys()), file=sys.stderr)
        print("[DEBUG] raw output:\n", json.dumps(raw, ensure_ascii=False, indent=2)[:2000], file=sys.stderr)
        raise ValueError(f"sections フィールドが見つかりません。返ってきたキー: {list(raw.keys())}")

    raw["source_type"] = source_type

    manual = Manual(**raw)
    quality = check_quality(manual)

    return manual, quality
