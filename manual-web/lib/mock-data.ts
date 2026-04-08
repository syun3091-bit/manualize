import type { Manual } from "@/types/manual"

// Phase 1 開発用モックデータ（IKEA BILLY 組み立てガイド）
export const MOCK_MANUAL: Manual = {
  id: "ikea-billy-bookcase",
  title: "IKEA BILLY 本棚 組み立てガイド",
  product_name: "IKEA BILLY 本棚",
  estimated_total_minutes: 75,
  source_type: "public",
  prerequisites: {
    tools: ["プラスドライバー（No.2）", "コインまたは薄いドライバー（カムロック締め用）", "木づちまたはハンマー（背板の固定）"],
    people: 2,
    workspace: "完成サイズ（幅80cm × 高さ202cm）以上のスペース。床に毛布や段ボールを敷いておくと傷防止になります。",
    notes: ["石膏ボードの壁に固定する場合は、別途アンカーが必要です", "完成後の移動は困難なため、設置場所を先に決めておいてください"],
  },
  sections: [
    {
      id: 1,
      title: "準備する",
      icon: "📦",
      estimated_minutes: 10,
      steps: [
        {
          id: 1,
          title: "作業スペースを確保する",
          body: "床に傷がつかないよう、段ボールや毛布を敷いた広い場所を用意します。本棚のパネルを横に寝かせて組み立てるため、完成サイズ以上のスペースが必要です。",
          estimated_minutes: 2,
        },
        {
          id: 2,
          title: "部品をすべて取り出して確認する",
          body: "箱から部品をすべて取り出し、説明書の部品リストと照らし合わせて数を確認します。ネジや金具などの小さい部品は紛失しやすいので、まとめて容器に入れておきましょう。",
          estimated_minutes: 3,
        },
        {
          id: 3,
          title: "部品の名前と種類を把握する",
          body: "主な部品は「側板（左右の縦パネル）」「天板・底板」「棚板」「背板（うしろの薄い板）」です。形が似ている部品は向きを間違えやすいので、並べて確認してから作業を始めてください。",
          estimated_minutes: 2,
        },
        {
          id: 4,
          title: "説明書のページ順を確認する",
          body: "IKEAの説明書はすべて図解のみで構成されています。ページを飛ばさず番号順に進めることが、正しく組み立てるための最大のポイントです。",
          estimated_minutes: 2,
        },
      ],
    },
    {
      id: 2,
      title: "本体を組み立てる",
      icon: "🔧",
      estimated_minutes: 35,
      steps: [
        {
          id: 5,
          title: "側板にダボ（木製ピン）を差し込む",
          body: "左右の側板にある小さな穴に、木製のダボ（丸い短い棒）を指で押し込みます。ダボは棚板を支えるためのピンで、奥までしっかり入っているか確認してください。",
          estimated_minutes: 3,
        },
        {
          id: 6,
          title: "天板・底板と側板をカムロックで仮止めする",
          body: "カムロック（丸い金属製の留め具）をパネルの穴に差し込み、隣のパネルのボルトに引っかけます。この段階では固く締めず、すべての部品を取り付けてから本締めします。",
          estimated_minutes: 7,
        },
        {
          id: 7,
          title: "本体の四隅を本締めする",
          body: "全パーツが仮止めできたら、コインまたはドライバーでカムロックを時計回りに回し、しっかり固定します。締めすぎるとパネルが割れるため、止まったら1〜2mm戻す程度が適切です。",
          estimated_minutes: 5,
        },
        {
          id: 8,
          title: "背板を溝に差し込む",
          body: "薄い背板（バックパネル）を、側板・天板・底板の内側にある溝に沿ってスライドさせながら入れます。背板は本棚の歪みを防ぐ重要な部品なので、必ず取り付けてください。",
          estimated_minutes: 5,
        },
        {
          id: 9,
          title: "背板をステープルで固定する",
          body: "背板の四辺を、付属のステープルや小釘で側板・天板・底板に打ち付けて固定します。約10〜15cm間隔で均等に固定すると、背板が浮いてこず安定します。",
          estimated_minutes: 8,
        },
        {
          id: 10,
          title: "本体を起こして直角を確認する",
          body: "2人で協力して本体をゆっくり垂直に立て、正面から見て歪んでいないか確認します。四隅の接合部にガタつきがある場合は、カムロックをもう少し締め直してください。",
          estimated_minutes: 5,
        },
      ],
    },
    {
      id: 3,
      title: "棚板を取り付ける",
      icon: "📚",
      estimated_minutes: 10,
      steps: [
        {
          id: 11,
          title: "棚受けピンを好みの高さに差し込む",
          body: "側板の内側には縦に並んだ小さな穴があり、棚受けピン（小さなL字型の金具）を差し込むことで棚板の高さを自由に調整できます。左右で同じ高さの穴に差し込んでください。",
          estimated_minutes: 3,
        },
        {
          id: 12,
          title: "棚板を棚受けピンの上に置く",
          body: "棚板を水平に持ち、左右の棚受けピンの上にそっと乗せます。棚板がピンにしっかりと引っかかっているか、軽く前後に揺らして確認してください。",
          estimated_minutes: 2,
        },
        {
          id: 13,
          title: "すべての棚板を同様に取り付ける",
          body: "残りの棚板も同じ手順で取り付けます。棚板の高さは後からでも変更できるので、まず仮置きの状態で全体のバランスを確認するとよいでしょう。",
          estimated_minutes: 3,
        },
      ],
    },
    {
      id: 4,
      title: "安全に固定する",
      icon: "🔒",
      estimated_minutes: 15,
      steps: [
        {
          id: 14,
          title: "転倒防止金具を取り付ける位置を決める",
          body: "付属の転倒防止金具（チルトストッパー）を使って、本棚を壁に固定します。まず本棚上部の背板と壁の間に金具を当て、壁に取り付けるネジ穴の位置に鉛筆で印をつけます。",
          estimated_minutes: 3,
        },
        {
          id: 15,
          title: "壁にネジを打ち込む",
          body: "印をつけた位置にドライバーまたは電動ドリルでネジを打ち込みます。石膏ボードの壁の場合は、付属のアンカー（壁の穴を補強するプラスチックのパーツ）を先に取り付けてください。",
          estimated_minutes: 5,
        },
        {
          id: 16,
          title: "転倒防止金具を本棚と壁に連結して固定する",
          body: "金具の一方を本棚上部のネジ穴に、もう一方を壁のネジに取り付けてしっかり締めます。金具を手で引っ張り、本棚がしっかり壁に固定されているか最終確認してください。",
          estimated_minutes: 4,
        },
      ],
    },
    {
      id: 5,
      title: "仕上げを確認する",
      icon: "✅",
      estimated_minutes: 5,
      steps: [
        {
          id: 17,
          title: "全体の接合部をもう一度確認する",
          body: "すべてのカムロック・ネジ・ダボがしっかり固定されているか、手で各パネルを軽く押して確認します。ガタつきや軋みがある場合は、該当箇所のカムロックを増し締めしてください。",
          estimated_minutes: 2,
        },
        {
          id: 18,
          title: "本棚の水平・垂直を確認する",
          body: "正面から見て本棚が左右に傾いていないか、横から見て前後に倒れていないか目視で確認します。水平器があれば天板に置くと正確に確認できます。",
          estimated_minutes: 1,
        },
        {
          id: 19,
          title: "余った部品と説明書を保管する",
          body: "予備のネジやダボが余る場合がありますが、異常ではありません。棚板の高さを変える際に使うので、説明書と一緒に袋に入れて保管しておきましょう。",
          estimated_minutes: 1,
        },
      ],
    },
  ],
}

export const MOCK_MANUALS = [
  {
    id: "ikea-billy-bookcase",
    title: "IKEA BILLY 本棚 組み立てガイド",
    product_name: "IKEA BILLY 本棚",
    estimated_total_minutes: 75,
    section_count: 5,
    step_count: 19,
  },
  {
    id: "slack-notifications",
    title: "Slack 通知設定 – 初心者ガイド",
    product_name: "Slack 通知設定",
    estimated_total_minutes: 30,
    section_count: 5,
    step_count: 17,
  },
  {
    id: "buffalo-router",
    title: "Buffalo Wi-Fiルーター 初期設定ガイド",
    product_name: "Buffalo WSR-1800AX4",
    estimated_total_minutes: 45,
    section_count: 5,
    step_count: 22,
  },
]
