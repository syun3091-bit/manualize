from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class Step(BaseModel):
    id: int
    title: str = Field(description="動詞始めのステップタイトル（例: 部品を確認する）")
    body: str = Field(description="3行以内の説明文。重要な情報は **太字** で本文中に組み込む")
    estimated_minutes: float = Field(description="このステップの推定所要時間（分）")
    source_page: Optional[int] = Field(default=None, description="参照元資料のページ番号（PDF時のみ）")


class Section(BaseModel):
    id: int
    title: str = Field(description="セクションタイトル（例: 準備する, 組み立てる, 設定する）")
    icon: str = Field(description="セクションを表す絵文字（1文字）")
    estimated_minutes: float = Field(description="このセクション全体の推定所要時間（分）")
    steps: List[Step]


class Manual(BaseModel):
    title: str = Field(description="解説ページのタイトル（例: IKEA KALLAX の組み立て方）")
    product_name: str = Field(description="製品名")
    estimated_total_minutes: float = Field(description="全体の推定所要時間（分）")
    source_type: Literal["public", "pdf"]
    sections: List[Section]


class QualityResult(BaseModel):
    score: float = Field(description="0.0〜1.0のスコア")
    passed: bool
    issues: List[str] = Field(default_factory=list)
