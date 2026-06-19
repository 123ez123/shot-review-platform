import type { AnalyzedShot, AssetMention } from '../types.js'

function label(type: AssetMention['type']) {
  if (type === 'character') return '角色'
  if (type === 'scene') return '场景'
  return '道具'
}

/** 构建单人镜头的制作提示词 */
export function buildPrompt(shot: Pick<AnalyzedShot, 'description' | 'scene' | 'script_text' | 'asset_mentions' | 'shot_type' | 'camera_angle' | 'emotion_tag' | 'comedy_amplify'>) {
  const assetText = (shot.asset_mentions ?? [])
    .map((item) => `@${label(item.type)}:${item.name}${item.note ? `(${item.note})` : ''}`)
    .join(' ')
  
  const parts = [
    shot.scene ? `场景：${shot.scene}` : '',
    shot.script_text ? `剧本：${shot.script_text}` : '',
    `静态分镜提示词：${shot.description}`,
    assetText ? `资产：${assetText}` : '',
  ]

  // 注入动画增强字段
  if (shot.shot_type) parts.push(`景别：${shot.shot_type}`)
  if (shot.camera_angle) parts.push(`拍摄角度：${shot.camera_angle}`)
  if (shot.emotion_tag) parts.push(`情绪：${shot.emotion_tag}`)
  if (shot.comedy_amplify) parts.push(`风格：动画喜剧夸张`)

  parts.push('要求：3D动画分镜图，构图清晰，角色动作明确，适合后续图生视频。')
  
  return parts.filter(Boolean).join('\n')
}

/** 构建批量镜头的提示词（兼容旧格式） */
export function buildPrompts(shots: Pick<AnalyzedShot, 'description' | 'scene' | 'script_text' | 'asset_mentions' | 'shot_type' | 'camera_angle' | 'emotion_tag' | 'comedy_amplify'>[]) {
  return shots.map((shot) => buildPrompt(shot))
}
