import OpenAI from 'openai'
import { config } from '../config.js'
import type { AnalyzedShot, AssetMention } from '../types.js'
import { extractAssetMentions } from './assetMentionExtractor.js'
import { buildPrompt } from './promptBuilder.js'
import { readScriptAnalyzePrompt } from './promptSettings.js'

function firstMentionName(mentions: AssetMention[], type: AssetMention['type']) {
  return mentions.find((mention) => mention.type === type)?.name
}

function fallbackDescription(text: string, scene: string, mentions: AssetMention[]) {
  const character = firstMentionName(mentions, 'character') || '人物'
  const place = scene || firstMentionName(mentions, 'scene') || '场景中'
  return `中景，白天，平视角度拍摄，${character}在${place}根据剧本内容行动：${text}，静态3D动画分镜图，构图清晰。`
}

function fallbackAnalyze(script: string): AnalyzedShot[] {
  const chunks = script
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
  const rows = chunks.length ? chunks : [script.trim()]
  return rows.map((text, index) => {
    const mentions = extractAssetMentions(text)
    const scene = firstMentionName(mentions, 'scene') || ''
    const shot: AnalyzedShot = {
      shot_code: String((index + 1) * 10).padStart(4, '0'),
      scene,
      script_text: text,
      description: fallbackDescription(text, scene, mentions),
      prompt: '',
      asset_mentions: mentions,
    }
    shot.prompt = buildPrompt(shot)
    return shot
  })
}

function parseJsonFromModel(content: string) {
  const trimmed = content.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim()
  const candidate = fenced || trimmed
  try {
    return JSON.parse(candidate)
  } catch {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(candidate.slice(start, end + 1))
    throw new Error('模型没有返回合法 JSON')
  }
}

function normalizeAssetMention(value: unknown): AssetMention | null {
  const item = value as { type?: string; name?: string; note?: string }
  const type: AssetMention['type'] = item.type === 'scene' || item.type === 'prop' || item.type === 'character' ? item.type : 'prop'
  const name = String(item.name ?? '').trim()
  if (!name) return null
  return { type, name, note: item.note?.trim() || undefined }
}

function normalizeShots(value: unknown, script: string): AnalyzedShot[] {
  const maybeArray = Array.isArray(value)
    ? value
    : typeof value === 'object' && value && Array.isArray((value as { shots?: unknown }).shots)
      ? (value as { shots: unknown[] }).shots
      : null
  if (!maybeArray) return fallbackAnalyze(script)
  return maybeArray.map((item, index) => {
    const raw = item as Partial<AnalyzedShot>
    const scriptText = String(raw.script_text || raw.description || '').trim() || `镜头 ${index + 1}`
    const rawMentions = Array.isArray(raw.asset_mentions) ? raw.asset_mentions : []
    const modelMentions = rawMentions.map(normalizeAssetMention).filter((mention): mention is NonNullable<typeof mention> => Boolean(mention))
    const mentions = modelMentions.length ? modelMentions : extractAssetMentions(`${raw.scene ?? ''}\n${scriptText}\n${raw.description ?? ''}`)
    const scene = String(raw.scene || firstMentionName(mentions, 'scene') || '').trim()
    const description = String(raw.description || '').trim() || fallbackDescription(scriptText, scene, mentions)
    const shot: AnalyzedShot = {
      shot_code: raw.shot_code || String((index + 1) * 10).padStart(4, '0'),
      scene,
      script_text: scriptText,
      description,
      prompt: raw.prompt || '',
      asset_mentions: mentions,
    }
    shot.prompt = shot.prompt || buildPrompt(shot)
    return shot
  })
}

export async function analyzeScript(script: string): Promise<AnalyzedShot[]> {
  if (!config.llm.apiKey) return fallbackAnalyze(script)
  const client = new OpenAI({ apiKey: config.llm.apiKey, baseURL: config.llm.baseUrl })
  const systemPrompt = await readScriptAnalyzePrompt()
  const response = await client.chat.completions.create({
    model: config.llm.model,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: script },
    ],
  })
  const content = response.choices[0]?.message?.content ?? ''
  return normalizeShots(parseJsonFromModel(content), script)
}
