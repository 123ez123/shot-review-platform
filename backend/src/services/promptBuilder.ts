import type { AnalyzedShot, AssetMention } from '../types.js'

function label(type: AssetMention['type']) {
  if (type === 'character') return '角色'
  if (type === 'scene') return '场景'
  return '道具'
}

export function buildPrompt(shot: Pick<AnalyzedShot, 'description' | 'scene' | 'script_text' | 'asset_mentions'>) {
  const assetText = (shot.asset_mentions ?? [])
    .map((item) => `@${label(item.type)}:${item.name}${item.note ? `(${item.note})` : ''}`)
    .join(' ')
  const parts = [
    shot.scene ? `场景：${shot.scene}` : '',
    shot.script_text ? `剧本：${shot.script_text}` : '',
    `静态分镜提示词：${shot.description}`,
    assetText ? `资产：${assetText}` : '',
    '要求：必须包含景别、白天/夜晚、拍摄角度、人物名字、地点和动作；3D动画分镜图，构图清晰，角色动作明确，适合后续图生视频。'
  ]
  return parts.filter(Boolean).join('\n')
}
