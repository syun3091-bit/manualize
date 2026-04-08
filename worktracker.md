---
name: WorkTracker
status: Phase 2 完了 / Phase 3 未着手
created: 2026-03-27
updated: 2026-03-28
---

# WorkTracker

個人の業務活動を自動記録・可視化・AI分析するデスクトップアプリケーション。

## プロジェクトパス

```
C:\Users\syun3\Documents\worktracker\
```

## 技術スタック

| 役割 | 技術 |
|------|------|
| ログ収集 | Python 3.14 + pywin32, pynput, mss, pystray |
| DB | SQLite (WALモード) |
| API | FastAPI + uvicorn |
| フロント | Next.js 16 + Recharts + Tailwind |
| AI分析 | Anthropic Claude API（Phase 4） |

## 起動方法

```
# Collector（常駐プロセス）
start_hidden.vbs → スタートアップ登録済み

# API サーバー
C:\Users\syun3\Documents\worktracker\api\start_api.bat
→ http://localhost:8080

# ダッシュボード
C:\Users\syun3\Documents\worktracker\start_dashboard.bat
→ http://localhost:3000
```

## フェーズ進捗

| Phase | 内容 | 状態 |
|-------|------|------|
| 1 | ログ収集基盤（Collector + SQLite） | ✅ 完了 |
| 2 | ダッシュボード（FastAPI + Next.js） | ✅ 完了 |
| 3 | カテゴリ分類改善・手動修正UI | 未着手 |
| 4 | AI振り返り + Notion連携 | 未着手 |
| 5 | マルチユーザー・別端末閲覧 | 将来 |

## 収集データ概要

- **window_logs**: アクティブウィンドウ切り替え時に記録
- **input_activity**: 10秒バケットでキー・マウス活動量を記録
- **screenshots**: ウィンドウ切替時 + 5分定期（30日で自動削除）
- **idle_periods**: 60秒無入力でアイドル記録
- **categories**: 7カテゴリ（M&A業務 / 資料作成 / 情報収集 等）

## カテゴリ（初期設定）

| ID | カテゴリ | 目標 |
|----|---------|------|
| 1 | M&A業務 | 50% |
| 2 | 資料作成 | 20% |
| 3 | 情報収集・リサーチ | 10% |
| 4 | コミュニケーション | 10% |
| 5 | AI活用・開発 | 5% |
| 6 | 管理・事務 | 3% |
| 7 | 休憩・その他 | 2% |

## API エンドポイント一覧

```
GET /health
GET /summary/kpi?period=day&date=YYYY-MM-DD
GET /summary/categories?period=day
GET /summary/apps?period=day
GET /summary/focus/hourly?date=YYYY-MM-DD
GET /summary/trend?days=14
GET /timeline?date=YYYY-MM-DD
GET /categories
POST /categories/override
```

## 設計ドキュメント参照

設計書全文は会話履歴に記録済み。
主要設計: DB スキーマ・集中スコア算出ロジック・ダッシュボードUI仕様を含む。
