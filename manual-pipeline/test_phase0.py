"""
Phase 0: パイプライン品質検証スクリプト
使い方:
  python test_phase0.py url  <URL> <製品名>
  python test_phase0.py pdf  <PDFパス> <製品名>
  python test_phase0.py batch          # 事前定義のテストケースを全て実行
"""
import json
import os
from dotenv import load_dotenv
from rich.console import Console
from rich.table import Table
from rich.panel import Panel
from rich.text import Text
from rich import box

load_dotenv()
import sys
import io
# Windows の cp932 問題を回避: stdout を UTF-8 に強制
if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")
console = Console(highlight=False, legacy_windows=False, force_terminal=True)

# Phase 0 で検証するテストケース
# 実際に試したい URL / PDF パスに書き換えてください
TEST_CASES = [
    # SaaS系
    {
        "type": "url",
        "source": "https://slack.com/intl/ja-jp/help/articles/218080037",
        "product_name": "Slack 通知設定",
        "category": "SaaS",
    },
    # 家電系（各メーカーのサポートページURL に置き換えてください）
    # {
    #     "type": "url",
    #     "source": "https://example.com/product-manual",
    #     "product_name": "エアコン リモコン",
    #     "category": "家電",
    # },
    # PDF系（実際のPDFパスに置き換えてください）
    # {
    #     "type": "pdf",
    #     "source": "C:/Users/syun3/Downloads/ikea_kallax.pdf",
    #     "product_name": "IKEA KALLAX",
    #     "category": "家具",
    # },
]


def print_manual(manual, quality):
    # タイトルと概要
    console.print(Panel(
        f"[bold]{manual.title}[/bold]\n"
        f"セクション数: {len(manual.sections)}  "
        f"総ステップ数: {sum(len(s.steps) for s in manual.sections)}  "
        f"推定時間: {manual.estimated_total_minutes}分",
        title="生成結果",
        style="cyan"
    ))

    # セクション・ステップ一覧
    for section in manual.sections:
        console.print(f"\n  {section.icon} [bold]{section.title}[/bold]  ({section.estimated_minutes}分)")
        for step in section.steps:
            callout_str = ""
            if step.callouts:
                icons = {"warning": "⚠️", "tip": "💡", "tool": "🔧", "time": "⏱"}
                callout_str = " " + " ".join(icons.get(c.type, "") for c in step.callouts)
            console.print(f"    Step {step.id}: {step.title}  ({step.estimated_minutes}分){callout_str}")
            console.print(f"         {step.body[:80]}{'...' if len(step.body) > 80 else ''}", style="dim")

    # 品質スコア
    score_color = "green" if quality.passed else "red"
    console.print(f"\n品質スコア: [{score_color}]{quality.score:.2f}[/{score_color}]  {'✅ PASS' if quality.passed else '❌ FAIL'}")
    if quality.issues:
        for issue in quality.issues:
            console.print(f"  ⚠ {issue}", style="yellow")


def run_single(test_type: str, source: str, product_name: str):
    from pipeline import generate_from_url, generate_from_pdf

    console.print(f"\n[bold]検証中:[/bold] {product_name} ({test_type})")
    console.print(f"ソース: {source}\n")

    if test_type == "url":
        manual, quality = generate_from_url(source, product_name)
    elif test_type == "pdf":
        manual, quality = generate_from_pdf(source, product_name)
    else:
        console.print("[red]type は url か pdf を指定してください[/red]")
        return

    print_manual(manual, quality)

    # JSONとして保存
    output_path = f"output_{product_name.replace(' ', '_')}.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(manual.model_dump(), f, ensure_ascii=False, indent=2)
    console.print(f"\n[dim]→ {output_path} に保存しました[/dim]")


def run_batch():
    from pipeline import generate_from_url, generate_from_pdf

    results = []
    for case in TEST_CASES:
        console.rule(f"[bold]{case['product_name']} ({case['category']})")
        try:
            if case["type"] == "url":
                manual, quality = generate_from_url(case["source"], case["product_name"])
            else:
                manual, quality = generate_from_pdf(case["source"], case["product_name"])

            print_manual(manual, quality)
            results.append({
                "product": case["product_name"],
                "category": case["category"],
                "score": quality.score,
                "passed": quality.passed,
                "sections": len(manual.sections),
                "steps": sum(len(s.steps) for s in manual.sections),
                "minutes": manual.estimated_total_minutes,
                "issues": quality.issues,
            })
        except Exception as e:
            console.print(f"[red]エラー: {e}[/red]")
            results.append({
                "product": case["product_name"],
                "category": case["category"],
                "score": 0,
                "passed": False,
                "error": str(e),
            })

    # バッチ結果サマリー
    console.rule("[bold]バッチ結果サマリー")
    table = Table(box=box.ROUNDED)
    table.add_column("製品名")
    table.add_column("カテゴリ")
    table.add_column("スコア", justify="right")
    table.add_column("結果")
    table.add_column("セクション", justify="right")
    table.add_column("ステップ", justify="right")
    table.add_column("時間(分)", justify="right")

    for r in results:
        passed_str = "✅ PASS" if r.get("passed") else "❌ FAIL"
        color = "green" if r.get("passed") else "red"
        table.add_row(
            r["product"],
            r.get("category", "-"),
            f"{r['score']:.2f}",
            f"[{color}]{passed_str}[/{color}]",
            str(r.get("sections", "-")),
            str(r.get("steps", "-")),
            str(r.get("minutes", "-")),
        )
    console.print(table)

    passed = sum(1 for r in results if r.get("passed"))
    console.print(f"\n合格: {passed}/{len(results)}  ({passed/len(results)*100:.0f}%)")


if __name__ == "__main__":
    args = sys.argv[1:]

    if not args or args[0] == "batch":
        run_batch()
    elif len(args) == 3:
        run_single(args[0], args[1], args[2])
    else:
        console.print(__doc__)
