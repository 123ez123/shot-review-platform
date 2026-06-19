import { Copy, Maximize2, Wand2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { polishPromptGrid } from '../../api'
import type { PromptGrid, Shot } from '../../types'

interface PromptPanelProps {
  projectId: string
  shots: Shot[]
  promptGrids: PromptGrid[]
  gridsLoading?: boolean
  selectedShotId?: string
  onSelect: (shotId: string) => void
}

type PolishStatus = 'idle' | 'loading' | 'done' | 'error'

export function PromptPanel({ projectId, shots, promptGrids, gridsLoading }: PromptPanelProps) {
  const [polishedPrompts, setPolishedPrompts] = useState<Record<string, string>>({})
  const [polishStatus, setPolishStatus] = useState<Record<string, PolishStatus>>({})
  const [activeGridId, setActiveGridId] = useState('')
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  useEffect(() => {
    if (!promptGrids.length) {
      setActiveGridId('')
      return
    }
    if (!promptGrids.some((grid) => grid.grid_id === activeGridId)) {
      setActiveGridId(promptGrids[0].grid_id)
    }
  }, [activeGridId, promptGrids])

  const activeGrid = useMemo(
    () => promptGrids.find((grid) => grid.grid_id === activeGridId) ?? promptGrids[0],
    [activeGridId, promptGrids],
  )

  const gridText = (grid: PromptGrid) => polishedPrompts[grid.grid_id] || grid.prompt

  const copyAllGrids = async () => {
    await navigator.clipboard.writeText(promptGrids.map((grid) => gridText(grid)).join('\n\n====================\n\n'))
  }
  const copyGrid = async (grid: PromptGrid) => {
    await navigator.clipboard.writeText(gridText(grid))
  }
  const polishGrid = async (grid: PromptGrid) => {
    setPolishStatus((current) => ({ ...current, [grid.grid_id]: 'loading' }))
    try {
      const result = await polishPromptGrid(projectId, grid.grid_id)
      setPolishedPrompts((current) => ({ ...current, [grid.grid_id]: result.prompt }))
      setPolishStatus((current) => ({ ...current, [grid.grid_id]: 'done' }))
    } catch {
      setPolishStatus((current) => ({ ...current, [grid.grid_id]: 'error' }))
    }
  }
  const statusLabel = (grid: PromptGrid) => {
    const status = polishStatus[grid.grid_id] || 'idle'
    if (status === 'loading') return '润色中'
    if (status === 'done') return '已润色'
    if (status === 'error') return '润色失败'
    return '未润色'
  }
  const activeText = activeGrid ? gridText(activeGrid) : ''
  const activeStatus = activeGrid ? polishStatus[activeGrid.grid_id] || 'idle' : 'idle'

  return (
    <aside className="prompt-panel">
      <div className="panel-title">
        <div>
          <h2>多宫格提示词</h2>
          <p>按九宫格组查看和复制，单镜头提示词留在后台作为素材。</p>
        </div>
        <button className="secondary-button" onClick={copyAllGrids} disabled={!promptGrids.length}>
          <Copy size={15} />
          复制全部多宫格
        </button>
      </div>
      {gridsLoading ? (
        <div className="empty-state">正在生成多宫格提示词</div>
      ) : promptGrids.length ? (
        <>
          <div className="grid-tabs" role="tablist" aria-label="九宫格提示词切换">
            {promptGrids.map((grid) => (
              <button
                key={grid.grid_id}
                className={grid.grid_id === activeGrid?.grid_id ? 'grid-tab active' : 'grid-tab'}
                onClick={() => setActiveGridId(grid.grid_id)}
              >
                <strong>第 {grid.index} 组</strong>
                <span>{grid.panel_count} 宫格 · {grid.layout}</span>
              </button>
            ))}
          </div>

          {activeGrid && (
            <div className="prompt-detail prompt-detail-focused">
              <div className="grid-prompt-workspace">
                <div className="grid-prompt-toolbar">
                  <div>
                    <h3>第 {activeGrid.index} 组 · {activeGrid.panel_count} 宫格 · {activeGrid.layout}</h3>
                    <p>{activeGrid.scene} · {activeGrid.summary}</p>
                    <small className={`polish-status ${activeStatus}`}>{statusLabel(activeGrid)}</small>
                  </div>
                  <div className="grid-card-actions">
                    <button
                      className="secondary-button"
                      disabled={activeStatus === 'loading'}
                      onClick={() => polishGrid(activeGrid)}
                    >
                      <Wand2 size={15} />
                      AI 润色
                    </button>
                    <button className="secondary-button" onClick={() => copyGrid(activeGrid)}>
                      <Copy size={15} />
                      复制
                    </button>
                    <button className="secondary-button" onClick={() => setFullscreenOpen(true)}>
                      <Maximize2 size={15} />
                      全屏
                    </button>
                  </div>
                </div>
                <textarea className="grid-prompt-main-textarea" readOnly value={activeText} />
              </div>
            </div>
          )}

          {fullscreenOpen && activeGrid && (
            <div className="modal-backdrop" onClick={() => setFullscreenOpen(false)}>
              <div className="prompt-fullscreen-dialog" onClick={(event) => event.stopPropagation()}>
                <div className="preview-header">
                  <div>
                    <strong>第 {activeGrid.index} 组 · {activeGrid.panel_count} 宫格 · {activeGrid.layout}</strong>
                    <span>{activeGrid.scene}</span>
                  </div>
                  <div className="grid-card-actions">
                    <button className="secondary-button" onClick={() => copyGrid(activeGrid)}>
                      <Copy size={15} />
                      复制
                    </button>
                    <button className="icon-button" title="关闭" onClick={() => setFullscreenOpen(false)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>
                <textarea className="prompt-fullscreen-textarea" readOnly value={activeText} />
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">{shots.length ? '还没有可生成多宫格的镜头' : '还没有镜头'}</div>
      )}
    </aside>
  )
}
