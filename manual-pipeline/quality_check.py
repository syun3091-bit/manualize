import re
from models import Manual, QualityResult


VERB_ENDINGS = (
    # -する系
    "する", "確認する", "設定する", "登録する", "入力する", "クリックする", "タップする",
    "接続する", "起動する", "終了する", "保存する", "開始する", "停止する", "選択する",
    "インストールする", "ダウンロードする", "アップロードする", "ログインする", "サインインする",
    "オンにする", "オフにする", "追加する", "削除する", "変更する", "送信する", "受信する",
    "更新する", "再起動する", "コピーする", "貼り付ける", "移動する", "開く", "閉める",
    # 一段動詞・五段動詞
    "つける", "はめる", "差し込む", "押す", "入れる", "取り出す", "合わせる",
    "締める", "緩める", "選ぶ", "なる", "学ぶ", "使う", "見る", "調べる",
    "試す", "進める", "戻る", "切る", "繋ぐ", "外す", "回す", "引く", "押す",
    "並べる", "揃える", "整える", "決める", "始める", "終える", "慣れる",
    # 活用形（〜う/〜く/〜ぐ 等）
    "もらう", "送る", "取る", "作る", "読む", "書く", "聞く", "話す",
    "深める", "高める", "広める", "まとめる", "比べる", "組み合わせる", "切り替える",
    "置く", "打ち込む", "立てる", "並べる", "当てる", "支える", "抑える", "固める",
    "揃える", "調整する", "仮止めする", "本締めする", "差し替える", "取り替える",
)


def check_quality(manual: Manual) -> QualityResult:
    issues = []
    score = 1.0

    # ステップ数チェック
    total_steps = sum(len(s.steps) for s in manual.sections)
    if total_steps < 3:
        issues.append(f"ステップ数が少なすぎます（{total_steps}件）。最低3ステップ必要です")
        score -= 0.3
    elif total_steps > 40:
        issues.append(f"ステップ数が多すぎます（{total_steps}件）。40ステップ以内に収めてください")
        score -= 0.1

    # セクション数チェック
    if len(manual.sections) < 2:
        issues.append("セクション数が少なすぎます。最低2セクション必要です")
        score -= 0.2
    elif len(manual.sections) > 6:
        issues.append(f"セクション数が多すぎます（{len(manual.sections)}件）")
        score -= 0.1

    # ステップタイトルの動詞始めチェック
    non_verb_titles = []
    for section in manual.sections:
        for step in section.steps:
            if not any(step.title.endswith(v) for v in VERB_ENDINGS):
                non_verb_titles.append(step.title)
    if non_verb_titles:
        ratio = len(non_verb_titles) / total_steps
        issues.append(f"動詞で終わらないステップタイトルが{len(non_verb_titles)}件あります: {non_verb_titles[:3]}")
        score -= min(0.3, ratio * 0.5)

    # 本文の長さチェック（目安: 100文字以内）
    long_bodies = []
    for section in manual.sections:
        for step in section.steps:
            if len(step.body) > 150:
                long_bodies.append(step.title)
    if long_bodies:
        issues.append(f"本文が長すぎるステップが{len(long_bodies)}件あります（目安: 100文字以内）")
        score -= min(0.2, len(long_bodies) / total_steps * 0.3)

    # callout 過多チェック（全ステップの30%以下）
    callout_steps = sum(
        1 for s in manual.sections for step in s.steps if step.callouts
    )
    callout_ratio = callout_steps / total_steps if total_steps > 0 else 0
    if callout_ratio > 0.3:
        issues.append(f"calloutが多すぎます（{callout_ratio:.0%}のステップに付いています。目安: 20%以下）")
        score -= 0.1

    # 所要時間チェック
    if manual.estimated_total_minutes < 1:
        issues.append("推定所要時間が短すぎます（1分未満）")
        score -= 0.1
    elif manual.estimated_total_minutes > 180:
        issues.append(f"推定所要時間が長すぎます（{manual.estimated_total_minutes}分）")
        score -= 0.05

    score = max(0.0, round(score, 2))
    passed = score >= 0.7 and len([i for i in issues if "少なすぎ" in i or "多すぎ" in i]) == 0

    return QualityResult(score=score, passed=passed, issues=issues)
