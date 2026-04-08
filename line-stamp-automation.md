# LINEスタンプ自動化 技術設計書

> 作成日: 2026-03-22（v4）
> 担当: 開発部
> 目標: テーマ入力→スタンプ画像生成→LINE規格変換→申請までをClaude Codeで自動化する

---

## 1. パイプライン技術設計

### 1.1 全体フロー

```
python run_pipeline.py --theme "眠い白猫" --count 8
    │
    ├─ Step 1: 企画生成 ────── Claude API
    │   入力: テーマ文字列, 枚数
    │   出力: plan.json（キャラ定義, 各スタンプのセリフ・ポーズ・プロンプト）
    │
    ├─ Step 2: 画像生成 ────── DALL-E 3 API（MVP）/ ComfyUI API（将来）
    │   入力: plan.json
    │   出力: images/raw/01.png〜08.png
    │
    ├─ Step 3: 後処理 ──────── Python（rembg + Pillow）
    │   入力: images/raw/*.png
    │   処理: 背景除去 → トリミング → リサイズ → セリフ合成 → 余白追加
    │   出力: images/processed/01.png〜08.png, main.png, tab.png
    │
    ├─ Step 4: 検証 ──────── Python（Pillow）
    │   入力: images/processed/*.png
    │   処理: LINE仕様への適合チェック（サイズ/透過/偶数/ファイルサイズ）
    │   出力: validation_result.json（pass/fail）
    │
    ├─ Step 5: パッケージング ── Python（zipfile）
    │   入力: images/processed/*.png
    │   出力: upload.zip
    │
    ├─ Step 6: メタデータ生成 ── Claude API
    │   入力: plan.json
    │   出力: metadata.json（タイトル/説明文/タグ/コピーライト 日英）
    │
    └─ Step 7: 申請 ──────── Playwright（Phase 2）
        入力: upload.zip, metadata.json
        処理: LINE Creators Marketにログイン→フォーム入力→アップロード→申請
```

### 1.2 LINE Creators Market 画像仕様

| 画像 | サイズ | 形式 | その他 |
|------|--------|------|--------|
| スタンプ画像 | 370×320px（最大, 偶数必須） | PNG, 背景透過, RGB, 72dpi+ | 1枚1MB以下, 余白10px |
| メイン画像 | 240×240px | 同上 | |
| タブ画像 | 96×74px | 同上 | |
| ZIP | — | ZIP | 60MB以下 |
| 枚数 | 8/16/24/32/40から選択 | | |
| ファイル名 | main.png, tab.png, 01.png〜40.png | | |

---

## 2. コード設計

### 2.1 ファイル構成

```
line-stamp-automation/
├── run_pipeline.py            # メインオーケストレーター（CLIエントリポイント）
├── config.json                # APIキー・設定
├── requirements.txt           # 依存ライブラリ
│
├── src/
│   ├── __init__.py
│   ├── planner.py             # Step 1: Claude APIで企画生成
│   ├── generator.py           # Step 2: 画像生成（DALL-E 3 / ComfyUI）
│   ├── processor.py           # Step 3: 後処理（rembg + Pillow）
│   ├── validator.py           # Step 4: LINE仕様チェック
│   ├── packager.py            # Step 5: ZIP化
│   ├── metadata.py            # Step 6: メタデータ生成
│   ├── uploader.py            # Step 7: Playwright申請（Phase 2）
│   └── notifier.py            # Slack通知
│
├── fonts/
│   └── NotoSansJP-Bold.ttf    # セリフ用フォント
│
├── auth/
│   └── line_creators_state.json  # Playwright認証情報（.gitignore対象）
│
└── output/                    # 生成物（実行ごとにサブフォルダ作成）
    └── {timestamp}_{theme}/
        ├── plan.json
        ├── metadata.json
        ├── validation_result.json
        ├── images/
        │   ├── raw/           # 生成直後
        │   └── processed/     # LINE規格準拠
        └── upload.zip
```

### 2.2 config.json

```json
{
  "anthropic_api_key": "sk-ant-...",
  "openai_api_key": "sk-...",
  "slack_webhook_url": "https://hooks.slack.com/services/...",
  "font_path": "fonts/NotoSansJP-Bold.ttf",
  "output_dir": "output",
  "image_generator": "dall-e-3",
  "comfyui_server": "http://127.0.0.1:8188",
  "auth_state_path": "auth/line_creators_state.json"
}
```

### 2.3 Step 1: 企画生成（src/planner.py）

```python
import anthropic
import json

class StampPlanner:
    """Claude APIでスタンプの企画を生成する"""

    def __init__(self, api_key: str):
        self.client = anthropic.Anthropic(api_key=api_key)

    def generate_plan(self, theme: str, count: int = 8) -> dict:
        """テーマからスタンプ企画JSONを生成"""
        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=2048,
            messages=[{
                "role": "user",
                "content": f"""LINEスタンプの企画を作成してください。

テーマ: {theme}
枚数: {count}枚

以下のJSON形式で出力してください:
{{
    "character_name": "キャラクター名",
    "character_prompt": "画像生成AI用の英語キャラクター外見描写。全スタンプで共通使用する。色・形・特徴を具体的に。",
    "stamps": [
        {{
            "id": 1,
            "text_ja": "セリフ（日本語、8文字以内）",
            "emotion": "感情（英語1語）",
            "pose_prompt": "ポーズ・表情の英語描写。character_promptと結合して画像生成に使用。"
        }},
        ... {count}個
    ]
}}

ルール:
- character_promptはキャラの外見のみ記述（ポーズ・表情は含めない）
- text_jaは短く（4文字推奨、最大8文字）
- 日常会話で使いやすいセリフを優先（ありがとう、OK、おつかれ等）
- pose_promptは表情を誇張して描写
"""
            }]
        )
        return json.loads(response.content[0].text)
```

### 2.4 Step 2: 画像生成（src/generator.py）

```python
import openai
import base64
from pathlib import Path

# 全スタンプ共通のスタイルプロンプト
STYLE_PREFIX = (
    "cute kawaii LINE sticker style, chibi character, "
    "simple flat illustration, bold black outline, "
    "pastel colors, white background, centered composition, "
    "no text, clean design, "
)
NEGATIVE_PROMPT = (
    "realistic, photographic, 3d render, complex background, "
    "gradient background, blurry, low quality, watermark, "
    "multiple characters, cropped, out of frame, text"
)


class DallE3Generator:
    """DALL-E 3 APIでスタンプ画像を生成"""

    def __init__(self, api_key: str):
        self.client = openai.OpenAI(api_key=api_key)

    def generate_batch(self, plan: dict, output_dir: str) -> list[str]:
        """plan.jsonの全スタンプを一括生成"""
        raw_dir = Path(output_dir) / "raw"
        raw_dir.mkdir(parents=True, exist_ok=True)
        paths = []

        character = plan["character_prompt"]
        for stamp in plan["stamps"]:
            prompt = f"{STYLE_PREFIX}{character}, {stamp['pose_prompt']}"
            response = self.client.images.generate(
                model="dall-e-3",
                prompt=prompt,
                size="1024x1024",
                quality="standard",
                n=1,
                response_format="b64_json",
            )
            img_bytes = base64.b64decode(response.data[0].b64_json)
            path = raw_dir / f"{stamp['id']:02d}.png"
            path.write_bytes(img_bytes)
            paths.append(str(path))

        return paths


class ComfyUIGenerator:
    """ComfyUI APIでスタンプ画像を生成（Phase 2以降）"""

    def __init__(self, server_url: str = "http://127.0.0.1:8188"):
        self.server_url = server_url

    def generate_batch(self, plan: dict, output_dir: str,
                       workflow_path: str = "workflows/sticker.json") -> list[str]:
        """ComfyUIワークフローで一括生成"""
        import requests, json, uuid, websocket

        raw_dir = Path(output_dir) / "raw"
        raw_dir.mkdir(parents=True, exist_ok=True)
        client_id = str(uuid.uuid4())
        paths = []

        with open(workflow_path) as f:
            base_workflow = json.load(f)

        character = plan["character_prompt"]
        for stamp in plan["stamps"]:
            workflow = json.loads(json.dumps(base_workflow))  # deep copy

            # プロンプトノード更新（ノードIDはワークフローに依存）
            prompt_node = workflow["6"]["inputs"]
            prompt_node["text"] = f"{STYLE_PREFIX}{character}, {stamp['pose_prompt']}"

            neg_node = workflow["7"]["inputs"]
            neg_node["text"] = NEGATIVE_PROMPT

            # 実行
            resp = requests.post(
                f"{self.server_url}/prompt",
                json={"prompt": workflow, "client_id": client_id}
            )
            prompt_id = resp.json()["prompt_id"]

            # WebSocketで完了待ち
            ws = websocket.WebSocket()
            ws.connect(f"ws://{self.server_url.replace('http://', '')}/ws?clientId={client_id}")
            while True:
                msg = json.loads(ws.recv())
                if msg["type"] == "executing" and msg["data"].get("node") is None:
                    break
            ws.close()

            # 画像取得
            history = requests.get(f"{self.server_url}/history/{prompt_id}").json()
            for node_output in history[prompt_id]["outputs"].values():
                if "images" in node_output:
                    img_info = node_output["images"][0]
                    img_resp = requests.get(
                        f"{self.server_url}/view",
                        params={
                            "filename": img_info["filename"],
                            "subfolder": img_info.get("subfolder", ""),
                            "type": img_info["type"],
                        }
                    )
                    path = raw_dir / f"{stamp['id']:02d}.png"
                    path.write_bytes(img_resp.content)
                    paths.append(str(path))
                    break

        return paths
```

### 2.5 Step 3: 後処理（src/processor.py）

```python
from PIL import Image, ImageDraw, ImageFont
from rembg import remove
from pathlib import Path
import io


class StampProcessor:
    """生成画像をLINE規格に変換する"""

    STAMP_SIZE = (370, 320)      # LINE規格
    CONTENT_AREA = (350, 300)    # 余白10px分を差し引いた描画領域
    MAIN_SIZE = (240, 240)
    TAB_SIZE = (96, 74)

    def __init__(self, font_path: str):
        self.font_path = font_path

    def process_all(self, raw_dir: str, output_dir: str,
                    stamps: list[dict]) -> None:
        """raw画像を全て後処理してprocessedに出力"""
        raw = Path(raw_dir)
        out = Path(output_dir)
        out.mkdir(parents=True, exist_ok=True)

        for stamp in stamps:
            self._process_one(
                raw / f"{stamp['id']:02d}.png",
                out / f"{stamp['id']:02d}.png",
                stamp.get("text_ja"),
            )

        # メイン画像: 1枚目ベース
        self._make_derivative(out / "01.png", out / "main.png", self.MAIN_SIZE)
        # タブ画像: 1枚目ベース
        self._make_derivative(out / "01.png", out / "tab.png", self.TAB_SIZE)

    def _process_one(self, src: Path, dst: Path, text: str | None) -> None:
        """1枚を後処理: 背景除去→トリミング→テキスト合成→リサイズ→余白配置"""
        # 背景除去
        with open(src, "rb") as f:
            removed = remove(f.read())
        img = Image.open(io.BytesIO(removed)).convert("RGBA")

        # 透明部分をトリミング
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)

        # テキスト合成（セリフがある場合）
        if text:
            img = self._add_text(img, text)

        # コンテンツ領域にフィット（アスペクト比維持）
        img.thumbnail(self.CONTENT_AREA, Image.LANCZOS)

        # 370×320 透過キャンバスの中央に配置
        canvas = Image.new("RGBA", self.STAMP_SIZE, (0, 0, 0, 0))
        x = (self.STAMP_SIZE[0] - img.width) // 2
        y = (self.STAMP_SIZE[1] - img.height) // 2
        canvas.paste(img, (x, y), img)
        canvas.save(dst, "PNG", optimize=True)

    def _add_text(self, img: Image.Image, text: str) -> Image.Image:
        """画像下部に縁取り付きテキストを追加"""
        padding = 40
        new_h = img.height + padding
        result = Image.new("RGBA", (img.width, new_h), (0, 0, 0, 0))
        result.paste(img, (0, 0), img)

        draw = ImageDraw.Draw(result)
        size = min(28, img.width // max(len(text), 1))
        font = ImageFont.truetype(self.font_path, size)
        bb = draw.textbbox((0, 0), text, font=font)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        tx = (result.width - tw) // 2
        ty = img.height + (padding - th) // 2

        # 白縁取り
        for dx in range(-3, 4):
            for dy in range(-3, 4):
                if dx * dx + dy * dy <= 9:
                    draw.text((tx + dx, ty + dy), text,
                              fill=(255, 255, 255, 255), font=font)
        # 黒本体
        draw.text((tx, ty), text, fill=(0, 0, 0, 255), font=font)
        return result

    def _make_derivative(self, src: Path, dst: Path,
                         canvas_size: tuple[int, int]) -> None:
        """メイン画像・タブ画像を生成"""
        img = Image.open(src).convert("RGBA")
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)

        margin = 10
        content = (canvas_size[0] - margin * 2, canvas_size[1] - margin * 2)
        img.thumbnail(content, Image.LANCZOS)

        canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
        x = (canvas_size[0] - img.width) // 2
        y = (canvas_size[1] - img.height) // 2
        canvas.paste(img, (x, y), img)
        canvas.save(dst, "PNG", optimize=True)
```

### 2.6 Step 4: 検証（src/validator.py）

```python
from PIL import Image
from pathlib import Path
import json


class StampValidator:
    """LINE Creators Marketの仕様に適合しているか検証"""

    SPECS = {
        "stamp": {"size": (370, 320), "max_bytes": 1_048_576},
        "main":  {"size": (240, 240), "max_bytes": 1_048_576},
        "tab":   {"size": (96, 74),   "max_bytes": 1_048_576},
    }

    def validate(self, processed_dir: str, count: int) -> dict:
        """全画像を検証し、結果をJSONで返す"""
        d = Path(processed_dir)
        errors = []

        # スタンプ画像
        for i in range(1, count + 1):
            errors += self._check(d / f"{i:02d}.png", "stamp", f"{i:02d}.png")

        # メイン画像
        errors += self._check(d / "main.png", "main", "main.png")

        # タブ画像
        errors += self._check(d / "tab.png", "tab", "tab.png")

        result = {
            "passed": len(errors) == 0,
            "checked_files": count + 2,
            "errors": errors,
        }
        return result

    def _check(self, path: Path, kind: str, name: str) -> list[str]:
        """1ファイルの仕様チェック"""
        errors = []
        spec = self.SPECS[kind]

        if not path.exists():
            return [f"{name}: ファイルが存在しない"]

        img = Image.open(path)

        # サイズ
        if img.size != spec["size"]:
            errors.append(f"{name}: サイズ {img.size} != {spec['size']}")

        # 偶数
        if img.size[0] % 2 != 0 or img.size[1] % 2 != 0:
            errors.append(f"{name}: サイズが奇数 {img.size}")

        # RGBA（透過）
        if img.mode != "RGBA":
            errors.append(f"{name}: モード {img.mode} != RGBA")

        # ファイルサイズ
        fsize = path.stat().st_size
        if fsize > spec["max_bytes"]:
            errors.append(f"{name}: {fsize} bytes > {spec['max_bytes']}")

        return errors
```

### 2.7 Step 5: パッケージング（src/packager.py）

```python
import zipfile
from pathlib import Path


class StampPackager:
    """LINE規格のZIPファイルを生成"""

    MAX_ZIP_BYTES = 60 * 1024 * 1024  # 60MB

    def package(self, processed_dir: str, output_path: str,
                count: int) -> str:
        """processed/内の画像をZIP化"""
        d = Path(processed_dir)
        out = Path(output_path)

        with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.write(d / "main.png", "main.png")
            zf.write(d / "tab.png", "tab.png")
            for i in range(1, count + 1):
                zf.write(d / f"{i:02d}.png", f"{i:02d}.png")

        if out.stat().st_size > self.MAX_ZIP_BYTES:
            raise RuntimeError(
                f"ZIP {out.stat().st_size} bytes > {self.MAX_ZIP_BYTES}"
            )
        return str(out)
```

### 2.8 Step 6: メタデータ生成（src/metadata.py）

```python
import anthropic
import json


class MetadataGenerator:
    """Claude APIで申請用メタデータを生成"""

    def __init__(self, api_key: str):
        self.client = anthropic.Anthropic(api_key=api_key)

    def generate(self, plan: dict) -> dict:
        """plan.jsonからタイトル・説明文・タグ・コピーライトを生成"""
        texts = [s["text_ja"] for s in plan["stamps"]]
        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=1024,
            messages=[{
                "role": "user",
                "content": f"""LINEスタンプの申請メタデータを生成してください。

キャラクター名: {plan["character_name"]}
セリフ一覧: {json.dumps(texts, ensure_ascii=False)}

JSON形式で出力:
{{
    "title_ja": "日本語タイトル（40文字以内）",
    "title_en": "English Title (40 chars max)",
    "description_ja": "日本語説明文（160文字以内）",
    "description_en": "English description (160 chars max)",
    "copyright": "Copyright 2026 CreatorName (50 chars max, alphanumeric only)",
    "tags": ["tag1", "tag2", "...最大20個"]
}}
"""
            }]
        )
        return json.loads(response.content[0].text)
```

### 2.9 Step 7: 申請自動化（src/uploader.py）

```python
from playwright.sync_api import sync_playwright
from pathlib import Path
import time


class LineCreatorsUploader:
    """Playwright でLINE Creators Marketへの申請を自動化"""

    BASE_URL = "https://creator.line.me"

    def __init__(self, auth_state_path: str):
        self.auth_path = Path(auth_state_path)
        self.pw = None
        self.browser = None
        self.context = None
        self.page = None

    def start(self):
        self.pw = sync_playwright().start()
        if self.auth_path.exists():
            self.browser = self.pw.chromium.launch(headless=True)
            self.context = self.browser.new_context(
                storage_state=str(self.auth_path)
            )
        else:
            self.browser = self.pw.chromium.launch(headless=False)
            self.context = self.browser.new_context()
        self.page = self.context.new_page()

    def initial_login(self):
        """初回ログイン（手動）。セッションをファイルに保存"""
        self.page.goto(f"{self.BASE_URL}/ja/login/")
        input("ブラウザでログイン後、Enterを押してください: ")
        self.auth_path.parent.mkdir(parents=True, exist_ok=True)
        self.context.storage_state(path=str(self.auth_path))

    def is_logged_in(self) -> bool:
        self.page.goto(f"{self.BASE_URL}/ja/")
        return self.page.query_selector('a[href*="/mypage"]') is not None

    def submit(self, metadata: dict, zip_path: str) -> None:
        """スタンプを申請する"""
        self.page.goto(f"{self.BASE_URL}/ja/sticker/new/sticker/")
        self.page.wait_for_load_state("networkidle")
        time.sleep(2)

        # メタデータ入力（セレクタは実際のDOMに合わせて要調整）
        self._fill_if_exists('input[name="title_ja"]', metadata["title_ja"])
        self._fill_if_exists('input[name="title_en"]', metadata["title_en"])
        self._fill_if_exists('textarea[name="description_ja"]', metadata["description_ja"])
        self._fill_if_exists('input[name="copyright"]', metadata["copyright"])

        # ZIPアップロード
        file_input = self.page.locator('input[type="file"]')
        if file_input.count() > 0:
            file_input.set_input_files(zip_path)
            self.page.wait_for_timeout(5000)

        # スクリーンショット保存（確認用）
        self.page.screenshot(path="output/last_submit.png", full_page=True)

    def get_statuses(self) -> list[dict]:
        """全スタンプの審査ステータスを取得"""
        self.page.goto(f"{self.BASE_URL}/ja/sticker/")
        self.page.wait_for_load_state("networkidle")
        time.sleep(2)
        results = []
        items = self.page.locator("[class*='sticker']").all()
        for item in items:
            try:
                title = item.locator("[class*='title']").text_content(timeout=3000)
                status = item.locator("[class*='status']").text_content(timeout=3000)
                results.append({"title": title.strip(), "status": status.strip()})
            except Exception:
                continue
        return results

    def close(self):
        if self.context: self.context.close()
        if self.browser: self.browser.close()
        if self.pw: self.pw.stop()

    def _fill_if_exists(self, selector: str, value: str):
        loc = self.page.locator(selector)
        if loc.count() > 0:
            loc.fill(value)
```

### 2.10 メインオーケストレーター（run_pipeline.py）

```python
#!/usr/bin/env python3
"""
LINEスタンプ自動生成パイプライン
Usage:
    python run_pipeline.py --theme "眠い白猫" --count 8
    python run_pipeline.py --theme "ビジネスペンギン" --count 16 --submit
"""
import argparse
import json
from datetime import datetime
from pathlib import Path

from src.planner import StampPlanner
from src.generator import DallE3Generator
from src.processor import StampProcessor
from src.validator import StampValidator
from src.packager import StampPackager
from src.metadata import MetadataGenerator
from src.uploader import LineCreatorsUploader
from src.notifier import SlackNotifier


def main():
    parser = argparse.ArgumentParser(description="LINEスタンプ自動生成")
    parser.add_argument("--theme", required=True)
    parser.add_argument("--count", type=int, default=8,
                        choices=[8, 16, 24, 32, 40])
    parser.add_argument("--submit", action="store_true",
                        help="Playwrightで自動申請まで実行")
    parser.add_argument("--config", default="config.json")
    args = parser.parse_args()

    with open(args.config) as f:
        cfg = json.load(f)

    # 出力ディレクトリ
    stamp_id = f"{datetime.now().strftime('%Y%m%d_%H%M')}_{args.theme}"
    base = Path(cfg["output_dir"]) / stamp_id
    base.mkdir(parents=True, exist_ok=True)
    raw_dir = str(base / "images" / "raw")
    proc_dir = str(base / "images" / "processed")

    # Step 1: 企画
    print(f"[1/6] 企画生成...")
    planner = StampPlanner(cfg["anthropic_api_key"])
    plan = planner.generate_plan(args.theme, args.count)
    (base / "plan.json").write_text(
        json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Step 2: 画像生成
    print(f"[2/6] 画像生成（{args.count}枚）...")
    gen = DallE3Generator(cfg["openai_api_key"])
    gen.generate_batch(plan, str(base / "images"))

    # Step 3: 後処理
    print(f"[3/6] 後処理...")
    proc = StampProcessor(cfg["font_path"])
    proc.process_all(raw_dir, proc_dir, plan["stamps"])

    # Step 4: 検証
    print(f"[4/6] 仕様チェック...")
    val = StampValidator()
    result = val.validate(proc_dir, args.count)
    (base / "validation_result.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    if not result["passed"]:
        print(f"検証失敗:\n" + "\n".join(result["errors"]))
        return 1

    # Step 5: ZIP化
    print(f"[5/6] ZIP化...")
    pkg = StampPackager()
    zip_path = pkg.package(proc_dir, str(base / "upload.zip"), args.count)

    # Step 6: メタデータ
    print(f"[6/6] メタデータ生成...")
    meta_gen = MetadataGenerator(cfg["anthropic_api_key"])
    metadata = meta_gen.generate(plan)
    (base / "metadata.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(f"\n完了: {base}")
    print(f"  plan.json          - 企画書")
    print(f"  metadata.json      - 申請メタデータ")
    print(f"  images/processed/  - LINE規格画像")
    print(f"  upload.zip         - アップロード用ZIP")

    # Step 7: 自動申請（--submit 指定時のみ）
    if args.submit:
        print(f"\n[申請] Playwright起動...")
        uploader = LineCreatorsUploader(cfg["auth_state_path"])
        uploader.start()
        if not uploader.is_logged_in():
            print("セッション切れ。再ログインが必要です。")
            uploader.initial_login()
        uploader.submit(metadata, zip_path)
        uploader.close()
        print("申請完了（スクリーンショット: output/last_submit.png）")

    # Slack通知
    if cfg.get("slack_webhook_url"):
        notifier = SlackNotifier(cfg["slack_webhook_url"])
        notifier.send(f"スタンプ生成完了: {args.theme}（{args.count}枚）")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

---

## 3. Claude Codeとの統合

### 3.1 スラッシュコマンド

以下のファイルを `.claude/commands/dev/` に配置する。

#### `/dev/stamp-create` — スタンプ一括生成

```markdown
<!-- .claude/commands/dev/stamp-create.md -->
テーマ「$ARGUMENTS」でLINEスタンプを自動生成してください。

以下のコマンドを実行:
python C:/Users/syun3/line-stamp-automation/run_pipeline.py --theme "$ARGUMENTS" --count 8

完了後、output/ 内の以下を確認:
1. images/processed/ の画像を目視確認
2. validation_result.json でエラーがないか確認
3. metadata.json の内容が適切か確認

問題なければ upload.zip をLINE Creators Marketにアップロードする手順を案内。
```

#### `/dev/stamp-status` — 審査ステータス確認

```markdown
<!-- .claude/commands/dev/stamp-status.md -->
LINE Creators Marketのスタンプ審査ステータスを確認します。

python C:/Users/syun3/line-stamp-automation/check_status.py

結果を表示し、前回からの変更があれば報告してください。
```

### 3.2 Claude Code hooks

```json
// .claude/settings.json の hooks セクションに追加
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write",
        "pattern": "*/stamps/*/images/processed/*.png",
        "command": "python C:/Users/syun3/line-stamp-automation/src/validator.py --file $FILEPATH",
        "description": "スタンプ画像書き出し時にLINE仕様チェックを自動実行"
      }
    ]
  }
}
```

### 3.3 cronジョブ設計

| ジョブ | スケジュール | コマンド |
|--------|------------|---------|
| 審査ステータス確認 | 毎日 9:00, 21:00 | `python check_status.py` |
| 売上データ収集 | 毎日 23:00 | `python collect_sales.py` |

#### check_status.py（cron用スクリプト）

```python
#!/usr/bin/env python3
"""審査ステータスを確認し、変更があればSlack通知"""
import json
from pathlib import Path
from src.uploader import LineCreatorsUploader
from src.notifier import SlackNotifier

CONFIG = json.loads(Path("config.json").read_text())
STATUS_FILE = Path("data/statuses.json")

uploader = LineCreatorsUploader(CONFIG["auth_state_path"])
uploader.start()

if not uploader.is_logged_in():
    SlackNotifier(CONFIG["slack_webhook_url"]).send(
        "[要対応] LINE Creators Marketのセッションが切れています。再ログインしてください。"
    )
    uploader.close()
    raise SystemExit(1)

current = uploader.get_statuses()
uploader.close()

# 前回との差分チェック
previous = json.loads(STATUS_FILE.read_text()) if STATUS_FILE.exists() else []
notifier = SlackNotifier(CONFIG["slack_webhook_url"])

for item in current:
    prev = next((p for p in previous if p["title"] == item["title"]), None)
    if prev and prev["status"] != item["status"]:
        notifier.send(
            f"ステータス変更: {item['title']}\n"
            f"  {prev['status']} -> {item['status']}"
        )

STATUS_FILE.parent.mkdir(parents=True, exist_ok=True)
STATUS_FILE.write_text(json.dumps(current, ensure_ascii=False, indent=2))
```

#### Windowsタスクスケジューラ登録

```bash
# 審査ステータス確認（毎日9:00）
schtasks /create /tn "StampStatusCheck" /tr "python C:\Users\syun3\line-stamp-automation\check_status.py" /sc daily /st 09:00

# 売上データ収集（毎日23:00）
schtasks /create /tn "StampSalesCollect" /tr "python C:\Users\syun3\line-stamp-automation\collect_sales.py" /sc daily /st 23:00
```

---

## 4. MVP実装計画

### 4.1 MVPスコープ

**ゴール: `python run_pipeline.py --theme "テーマ" --count 8` で upload.zip が出る**

| 含む | 含まない（Phase 2以降） |
|------|----------------------|
| planner.py（Claude API企画生成） | uploader.py（Playwright自動申請） |
| generator.py（DALL-E 3画像生成） | ComfyUI連携 |
| processor.py（rembg + Pillow後処理） | check_status.py（cron監視） |
| validator.py（LINE仕様チェック） | collect_sales.py（売上収集） |
| packager.py（ZIP化） | Slack通知 |
| metadata.py（メタデータ生成） | スラッシュコマンド |
| run_pipeline.py（CLI） | hooks |

### 4.2 依存ライブラリ

```txt
# requirements.txt
anthropic>=0.40.0
openai>=1.50.0
Pillow>=10.0.0
rembg>=2.0.50
```

Phase 2で追加:
```txt
playwright>=1.40.0
requests>=2.31.0
```

### 4.3 セットアップ手順

```bash
# 1. リポジトリ作成
mkdir line-stamp-automation && cd line-stamp-automation

# 2. 依存インストール
pip install anthropic openai Pillow rembg

# 3. フォント配置
mkdir fonts
# Noto Sans JP Bold を fonts/ に配置

# 4. config.json作成
cp config.json.example config.json
# APIキーを設定

# 5. 実行
python run_pipeline.py --theme "眠い白猫" --count 8
```

### 4.4 MVP実装の作業順序

```
1日目: planner.py + config.json
       → Claude APIでplan.json生成確認

2日目: generator.py
       → DALL-E 3 APIでraw画像生成確認

3日目: processor.py
       → rembg背景除去 + Pillowリサイズ + テキスト合成確認

4日目: validator.py + packager.py
       → LINE仕様チェック + ZIP化確認

5日目: metadata.py + run_pipeline.py
       → メタデータ生成 + 全体結合テスト

6〜7日目: 手動でLINE Creators Marketに申請してE2E検証
          → 審査通過するか確認、問題あればプロンプト調整
```

### 4.5 Phase 2以降の拡張順序

```
Phase 2（+1週間）: Playwright自動申請
  → uploader.py + initial_login + submit

Phase 3（+1週間）: 監視・通知
  → check_status.py + notifier.py + cron設定

Phase 4（+2週間）: ComfyUI移行
  → ComfyUIGenerator + LoRA作成 + ワークフロー設計

Phase 5（+1週間）: Claude Code統合
  → スラッシュコマンド + hooks設定
```

---

## 5. 技術選定理由

### Python（言語）

画像処理（Pillow, rembg）、AI API SDK（anthropic, openai）、ブラウザ自動化（Playwright）全てでPythonが最もエコシステムが充実している。

### DALL-E 3（MVP画像生成）

APIキーだけで即利用可能。セットアップコスト最小。キャラクター一貫性は低いが、MVPでは動作検証を優先する。

### ComfyUI + LoRA（将来の画像生成）

IP-Adapter + LoRA + ControlNet でキャラクター一貫性90%以上を実現可能。LayerDiffuseで透過PNG直接生成もできるため、rembg不要になる。ただしGPU（RTX 3060 12GB以上）が必要。

### Playwright（ブラウザ自動化）

storageState によるセッション永続化が標準機能。Python公式SDKあり。Seleniumより高速で安定。

### rembg（背景除去）

オープンソース。ローカル実行で無料。U-2-NetベースのAI背景除去で精度が高い。

---

## 6. コスト

| 項目 | MVP（DALL-E 3） | ComfyUIローカル |
|------|-----------------|----------------|
| 1セット（8枚） | 約60円 | 約12円（電気代） |
| 月4セット | 約270円 | 約80円 |
| GPU初期投資 | 不要 | RTX 3060中古 2〜3万円 |
