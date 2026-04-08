export interface Step {
  id: number
  title: string
  body: string
  estimated_minutes: number
  source_page?: number | null
}

export interface Section {
  id: number
  title: string
  icon: string
  estimated_minutes: number
  steps: Step[]
}

export interface Prerequisites {
  tools: string[]
  people: number
  workspace?: string
  notes?: string[]
}

export interface Manual {
  id: string
  title: string
  product_name: string
  estimated_total_minutes: number
  source_type: "public" | "pdf"
  prerequisites: Prerequisites
  sections: Section[]
}
