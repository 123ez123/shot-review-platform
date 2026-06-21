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
  uploaded_by_id?: string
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
  // 动画增强字段
  shot_type?: string
  camera_angle?: string
  emotion_tag?: string
  comedy_amplify?: boolean
  beat_id?: number
  // 制作等级（AI 自动判定）
  tier?: 'S' | 'A' | 'B' | 'C'
}

export interface ProjectSummary {
  id: string
  title: string
  shot_count: number
  thumbnail?: string
  created_at: string
  updated_at: string
}

export interface DeletedProjectSummary extends ProjectSummary {
  trash_id: string
  deleted_at: string
}

export interface ProjectDetail {
  id: string
  title: string
  script: string
  worldview: string
  shot_order: string[]
  shots: Shot[]
  // 保存每组多宫格的 AI 润色最终稿。
  prompt_grid_prompts?: Record<string, { prompt: string; updated_at: string }>
  created_at: string
  updated_at: string
  // 新增：拆分审核结果
  review_result?: ReviewResult
  beats?: Beat[]
}

export interface PromptGrid {
  grid_id: string
  index: number
  panel_count: 4 | 6 | 9
  layout: '2x2' | '2x3' | '3x3'
  shot_codes: string[]
  scene: string
  summary: string
  prompt: string
  is_polished?: boolean
}

export interface BackupSummary {
  id: string
  created_at: string
  reason: string
  shot_count: number
}

// 动画增强相关类型
export interface ReviewIssue {
  shot_code: string
  field: string
  check_item: string
  reason: string
  suggestion: string
}

export interface ReviewResult {
  status: 'pass' | 'fail'
  issues: ReviewIssue[]
  rounds: number
}

export interface Beat {
  beat_id: number
  para_ids: number[]
  scene: string
  time_of_day: string
  emotion_primary: string
  emotion_intensity: number
  comedy_amplify: boolean
  characters_present: string[]
  summary: string
  animation_note: string
}
