import type { AnalyzedShot, AssetMention } from '../types.js'

function label(type: AssetMention['type']) {
  if (type === 'character') return '角色'
  if (type === 'scene') return '场景'
  return '道具'
}

// 景别代号 → 中文名映射
const SHOT_TYPE_CN: Record<string, string> = {
  ELS: '大远景', FS: '全景', MS: '中景', MCU: '近景',
  CU: '特写', OTS: '过肩', ECU: '极特写',
}

/** 构建单人镜头的制作提示词（制作人员可直接复制使用）
 *  和 description（纯画面描述）区分开：
 *  description = 画面里有什么（导演审阅用）
 *  prompt = 怎么做这个镜头（制作人员用，含技术规格） */
export function buildPrompt(shot: Pick<AnalyzedShot, 'description' | 'scene' | 'script_text' | 'asset_mentions' | 'shot_type' | 'camera_angle' | 'emotion_tag' | 'comedy_amplify'>) {
  // 资产标签
  const assetText = (shot.asset_mentions ?? [])
    .map((item) => `@${label(item.type)}:${item.name}${item.note ? `(${item.note})` : ''}`)
    .join(' ')


  // 技术规格行：给外部图像模型明确镜头控制，不只给关键词。
  const techSpecs: string[] = []
  if (shot.shot_type) {
    const cn = SHOT_TYPE_CN[shot.shot_type] || shot.shot_type
    techSpecs.push(`景别：${cn}(${shot.shot_type})`)
  }
  if (shot.camera_angle) techSpecs.push(`拍摄角度：${shot.camera_angle}`)

  const scene = shot.scene || '当前场景'
  const emotion = shot.emotion_tag || '按剧本情绪'
  return [
    `【景别与机位】${techSpecs.join(' | ') || '按剧情选择清晰景别'}；电影级 3D 动画分镜，镜头稳定，主体动作可读。`,
    `【构图与站位】角色位于画面视觉中心或三分线位置，前景保留少量环境遮挡，中景交代角色与${scene}的空间关系，背景保持服务剧情不抢戏。`,
    `【表演动作】${shot.description} 动作要有清楚的起势、停顿和反应，便于后续图生视频延展。`,
    `【表情与情绪】通过眼神、眉毛、嘴角、呼吸、肩颈、手指和身体姿态表达${emotion}，不要使用问号、感叹号、灯泡、文字泡、气泡等漫画符号。`,
    `【场景与光线】${scene}内保持连续光源；主光方向明确，角色面部有可读阴影，背景使用轻微景深分离主体。`,
    assetText ? `【资产引用】${assetText}；只引用用户提供的角色/场景/道具参考图，不重新设计资产外观。` : '【资产引用】使用用户提供的角色/场景/道具参考图，不重新设计资产外观。',
    '【世界观约束】严格遵守项目世界观；如果角色设定为悬浮或飞行，必须保持离地悬浮，不写站地、走路、脚底发力或落地。',
  ].join('\n')
}

/** 构建批量镜头的提示词（兼容旧格式） */
export function buildPrompts(shots: Pick<AnalyzedShot, 'description' | 'scene' | 'script_text' | 'asset_mentions' | 'shot_type' | 'camera_angle' | 'emotion_tag' | 'comedy_amplify'>[]) {
  return shots.map((shot) => buildPrompt(shot))
}
