import { Copy } from 'lucide-react'
import type { Shot } from '../../types'

interface PromptPanelProps {
  shots: Shot[]
  selectedShotId?: string
  onSelect: (shotId: string) => void
}

function mentionLabel(type: string) {
  if (type === 'character') return '角色'
  if (type === 'scene') return '场景'
  return '道具'
}

function promptText(shot: Shot) {
  const mentions = shot.asset_mentions
    .map((item) => `@${mentionLabel(item.type)}:${item.name}${item.note ? ` (${item.note})` : ''}`)
    .join(' ')
  return [
    `镜头号：${shot.shot_code}`,
    shot.scene ? `场景：${shot.scene}` : '',
    shot.script_text ? `剧本：${shot.script_text}` : '',
    `画面描述：${shot.description}`,
    mentions ? `资产说明：${mentions}` : '',
    `提示词：${shot.prompt}`,
    shot.director_note ? `导演意见：${shot.director_note}` : '',
  ].filter(Boolean).join('\n')
}

export function PromptPanel({ shots, selectedShotId, onSelect }: PromptPanelProps) {
  const selected = shots.find((shot) => shot.id === selectedShotId) ?? shots[0]
  const copyOne = async () => {
    if (selected) await navigator.clipboard.writeText(promptText(selected))
  }
  const copyAll = async () => {
    await navigator.clipboard.writeText(shots.map(promptText).join('\n\n---\n\n'))
  }

  return (
    <aside className="prompt-panel">
      <div className="panel-title">
        <div>
          <h2>提示词</h2>
          <p>制作人员复制到外部工具使用。</p>
        </div>
        <button className="secondary-button" onClick={copyAll} disabled={!shots.length}>
          <Copy size={15} />
          全部复制
        </button>
      </div>
      <div className="prompt-list">
        {shots.map((shot) => (
          <button
            key={shot.id}
            className={shot.id === selected?.id ? 'prompt-list-item active' : 'prompt-list-item'}
            onClick={() => onSelect(shot.id)}
          >
            <span>{shot.shot_code}</span>
            <strong>{shot.scene || shot.description || '未命名镜头'}</strong>
          </button>
        ))}
      </div>
      {selected ? (
        <div className="prompt-detail">
          <div className="asset-tags">
            {selected.asset_mentions.map((item, index) => (
              <span key={`${item.type}-${item.name}-${index}`} className={`asset-tag ${item.type}`}>
                @{mentionLabel(item.type)}:{item.name}
              </span>
            ))}
          </div>
          <textarea readOnly value={promptText(selected)} />
          <button className="primary-button" onClick={copyOne}>
            <Copy size={16} />
            复制当前镜头
          </button>
        </div>
      ) : (
        <div className="empty-state">还没有镜头</div>
      )}
    </aside>
  )
}
