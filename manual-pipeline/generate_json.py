"""
Next.js API ルートから呼び出されるCLIスクリプト。
生成したManualをJSON形式でstdoutに出力する。

Usage:
  python -X utf8 generate_json.py --mode url --url <url> --product <name>
  python -X utf8 generate_json.py --mode pdf --pdf <path> --product <name>
"""
import sys
import io
import argparse
import json

# Windows stdout encoding fix
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8")

from pipeline import generate_from_url, generate_from_pdf, generate_from_text


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["url", "pdf", "search", "candidates"], required=True)
    parser.add_argument("--url", default=None)
    parser.add_argument("--pdf", default=None)
    parser.add_argument("--product", required=True)
    parser.add_argument("--maker", default="")
    parser.add_argument("--model", default="")
    args = parser.parse_args()

    try:
        if args.mode == "url":
            if not args.url:
                raise ValueError("--url が指定されていません")
            manual, _ = generate_from_url(args.url, args.product)
            print(json.dumps(manual.model_dump(), ensure_ascii=False))

        elif args.mode == "pdf":
            if not args.pdf:
                raise ValueError("--pdf が指定されていません")
            manual, _ = generate_from_pdf(args.pdf, args.product)
            print(json.dumps(manual.model_dump(), ensure_ascii=False))

        elif args.mode == "search":
            from searcher import search_and_fetch
            content, _ = search_and_fetch(args.product, args.maker, args.model)
            manual, _ = generate_from_text(content, args.product, source_type="public")
            print(json.dumps(manual.model_dump(), ensure_ascii=False))

        elif args.mode == "candidates":
            from searcher import search_candidates
            candidates = search_candidates(args.product, args.maker, args.model)
            print(json.dumps({"candidates": candidates}, ensure_ascii=False))

    except Exception as e:
        print(str(e), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
