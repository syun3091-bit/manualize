# manual-pipeline — Phase 0 パイプライン検証

説明書解説サービスのAI生成コアパイプライン。

## セットアップ

```bash
# 1. 依存パッケージのインストール
pip install -r requirements.txt

# 2. 環境変数の設定
cp .env.example .env
# .env を開いて ANTHROPIC_API_KEY を入力

# 3. 動作確認
python test_phase0.py url "https://slack.com/intl/ja-jp/help/articles/218080037" "Slack 通知設定"
```

## 使い方

### URLから生成
```bash
python test_phase0.py url <URL> <製品名>
```

### PDFから生成
```bash
python test_phase0.py pdf <PDFファイルパス> <製品名>
```

### 複数ケースをまとめて検証
```bash
python test_phase0.py batch
```
`test_phase0.py` の `TEST_CASES` に検証したいケースを追加してから実行する。

## ファイル構成

| ファイル | 役割 |
|---|---|
| `models.py` | データ構造（Pydantic） |
| `prompts.py` | Claude へのプロンプト |
| `pipeline.py` | 生成パイプライン本体 |
| `fetcher.py` | URL/PDFからのテキスト取得 |
| `quality_check.py` | 生成結果の品質チェック |
| `test_phase0.py` | 検証・テストスクリプト |

## 品質基準（スコア 0.7 以上で PASS）

| チェック項目 | 基準 |
|---|---|
| ステップ数 | 3〜40 |
| セクション数 | 2〜6 |
| ステップタイトル | 動詞終わり（〜する）|
| 本文の長さ | 150文字以内 |
| callout の割合 | 全ステップの40%以下 |
| 推定所要時間 | 1〜180分 |
