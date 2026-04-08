import { notFound } from "next/navigation"
import { MOCK_MANUAL } from "@/lib/mock-data"
import { getManual } from "@/lib/manual-store"
import ManualLayout from "@/components/manual/ManualLayout"

interface Props {
  params: Promise<{ id: string }>
}

export default async function ManualPage({ params }: Props) {
  const { id } = await params

  // 生成済みマニュアルを優先、なければモックデータ
  const manual = getManual(id) ?? { ...MOCK_MANUAL, id }
  if (!manual) notFound()

  return <ManualLayout manual={manual} />
}
