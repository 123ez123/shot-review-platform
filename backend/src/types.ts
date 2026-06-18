export type UserRole = 'admin' | 'director' | 'artist'

export interface User {
  id: string
  username: string
  name: string
  role: UserRole
}

export type AssetMentionType = 'character' | 'scene' | 'prop'

export interface AssetMention {
  type: AssetMentionType
  name: string
  note?: string
}

export type ReviewStatus = 'todo' | 'submitted' | 'changes_requested' | 'approved'

export interface ShotVersion {
  version: number
  filename: string
  original_name: string
  uploaded_by: string
  uploaded_at: string
  note?: string
}

export interface Shot {
  id: string
  project_id: string
  shot_code: string
  scene: string
  script_text: string
  description: string
  prompt: string
  asset_mentions: AssetMention[]
  director_note: string
  review_status: ReviewStatus
  versions: ShotVersion[]
  approved_versions?: number[]
  approved_version?: number
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  title: string
  script: string
  shot_order: string[]
  created_at: string
  updated_at: string
}

export interface ProjectSummary {
  id: string
  title: string
  shot_count: number
  thumbnail?: string
  updated_at: string
  created_at: string
}

export interface ProjectDetail extends Project {
  shots: Shot[]
}

export interface AnalyzedShot {
  shot_code?: string
  scene?: string
  script_text?: string
  description: string
  prompt: string
  asset_mentions?: AssetMention[]
}
