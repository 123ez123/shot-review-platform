// ============================================================
// 基础类型
// ============================================================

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

export interface Project {
  id: string
  title: string
  script: string
  worldview: string
  shot_order: string[]
  // 保存每组多宫格的 AI 润色最终稿，避免每次打开项目都看到基础拆分稿。
  prompt_grid_prompts?: Record<string, { prompt: string; updated_at: string }>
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

export interface AnalyzedShot {
  shot_code?: string
  scene?: string
  script_text?: string
  description: string
  prompt: string
  asset_mentions?: AssetMention[]
  // 新增可选字段（动画增强）
  shot_type?: string      // 景别：ELS/FS/MS/MCU/CU/OTS/ECU
  camera_angle?: string   // 拍摄角度
  emotion_tag?: string    // 情绪标签
  comedy_amplify?: boolean // 是否喜剧放大
  beat_id?: number        // 所属节拍ID
  tier?: 'S' | 'A' | 'B' | 'C' // 制作等级
}

// ============================================================
// 新增：情感线 / 节拍 / 审核结果
// ============================================================

/** Phase 0 输出：单个段落的情感标注 */
export interface EmotionParagraph {
  para_id: number
  text: string
  emotion_primary: string
  emotion_tone: string
  comedy_potential: 'none' | 'low' | 'medium' | 'high'
  intensity: number // 1-5
}

export interface EmotionTable {
  paragraphs: EmotionParagraph[]
}

/** Phase A 输出：单个故事节拍（beat = 一组共享同一情绪/场景的段落） */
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

export interface BeatAnalysis {
  beats: Beat[]
  emotion_curve_summary: string
  comedy_beats: number[]
}

/** Phase C 输出：审核问题 */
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
