import { ChangeEvent, DragEvent, Fragment, MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Eye, Plus, Trash2, Upload, X } from 'lucide-react'
import type { ProjectDetail, ReviewStatus, Shot } from '../../types'
import { mediaUrl } from '../../api'

interface ReviewTableProps {
  project: ProjectDetail
  canReview: boolean
  canEditPrompt: boolean
  canUpload: boolean
  canDeleteVersion: (version: Shot['versions'][number]) => boolean
  onCreateShot: (afterShot?: Shot) => void
  onDeleteShot: (shot: Shot) => void
  onUpdateShot: (shot: Shot, patch: Partial<Shot>) => Promise<unknown> | void
  onUpload: (shot: Shot, file: File) => void
  onDeleteVersion: (shot: Shot, version: number) => void
  onApprove: (shot: Shot, version: number) => void
  onUnapprove: (shot: Shot, version: number) => void
  onPreview: (src: string, title: string) => void
  onSelectShot: (shotId: string) => void
}

const statusOptions: Array<{ value: ReviewStatus; label: string }> = [
  { value: 'todo', label: '未提交' },
  { value: 'submitted', label: '待审核' },
  { value: 'changes_requested', label: '退回修改' },
  { value: 'approved', label: '已通过' },
]

const columns = [
  { key: 'shot', label: '镜头', width: 90, minWidth: 72 },
  { key: 'scene', label: '场景', width: 150, minWidth: 100 },
  { key: 'script', label: '剧本', width: 280, minWidth: 160 },
  { key: 'prompt', label: '生成提示词', width: 420, minWidth: 260 },
  { key: 'versions', label: '候选分镜', width: 600, minWidth: 280 },
  { key: 'note', label: '导演意见', width: 240, minWidth: 150 },
  { key: 'approved', label: '确认分镜', width: 380, minWidth: 220 },
  { key: 'status', label: '状态', width: 120, minWidth: 96 },
  { key: 'actions', label: '操作', width: 80, minWidth: 68 },
] as const

type ColumnKey = typeof columns[number]['key']
type ColumnWidths = Record<ColumnKey, number>
type ReviewFilter = 'all' | ReviewStatus | 'not_uploaded' | 'tier_s' | 'tier_a' | 'tier_b' | 'tier_c'

const defaultColumnWidths = columns.reduce((acc, column) => {
  acc[column.key] = column.width
  return acc
}, {} as ColumnWidths)

function statusLabel(status: ReviewStatus) {
  return statusOptions.find((item) => item.value === status)?.label ?? status
}

function formatPromptForReading(value: string) {
  return value.replace(/\s*【/g, '\n【').trim()
}

function textareaRows(value: string, minRows = 2, maxRows = 5) {
  const lineCount = (value || '').split('\n').length
  return Math.min(maxRows, Math.max(minRows, lineCount))
}

export function ReviewTable(props: ReviewTableProps) {
  const [dragShotId, setDragShotId] = useState<string>()
  const [columnWidths, setColumnWidths] = useState<ColumnWidths>(defaultColumnWidths)
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const approvedCount = useMemo(
    () => props.project.shots.filter((shot) => shot.review_status === 'approved').length,
    [props.project.shots],
  )
  const filteredShots = useMemo(() => {
    if (filter === 'all') return props.project.shots
    if (filter === 'not_uploaded') return props.project.shots.filter((shot) => shot.versions.length === 0)
    if (filter.startsWith('tier_')) return props.project.shots.filter((shot) => shot.tier?.toLowerCase() === filter.slice(-1))
    return props.project.shots.filter((shot) => shot.review_status === filter)
  }, [filter, props.project.shots])
  const tableWidth = useMemo(
    () => columns.reduce((sum, column) => sum + columnWidths[column.key], 0),
    [columnWidths],
  )

  const startColumnResize = (columnKey: ColumnKey, event: ReactMouseEvent<HTMLSpanElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const column = columns.find((item) => item.key === columnKey)
    if (!column) return
    const startX = event.clientX
    const startWidth = columnWidths[columnKey]

    const resize = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(column.minWidth, startWidth + moveEvent.clientX - startX)
      setColumnWidths((current) => ({ ...current, [columnKey]: nextWidth }))
    }
    const stopResize = () => {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResize)
      document.body.classList.remove('is-column-resizing')
    }

    document.body.classList.add('is-column-resizing')
    window.addEventListener('mousemove', resize)
    window.addEventListener('mouseup', stopResize)
  }

  const uploadFromInput = (shot: Shot, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) props.onUpload(shot, file)
    event.target.value = ''
  }

  const dropFile = (shot: Shot, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragShotId(undefined)
    const file = [...event.dataTransfer.files].find((item) => item.type.startsWith('image/'))
    if (file) props.onUpload(shot, file)
  }

  return (
    <section className="review-section">
      <div className="table-toolbar">
        <div>
          <h2>审核表格</h2>
          <p>{props.project.shots.length} 镜头 · 已通过 {approvedCount} · 显示 {filteredShots.length}</p>
        </div>
        {props.canReview && (
          <button className="primary-button" onClick={() => props.onCreateShot()}>
            <Plus size={16} />
            新增镜头
          </button>
        )}
      </div>
      <div className="review-filters" aria-label="审核筛选">
        <button className={filter === 'all' ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter('all')}>全部</button>
        {statusOptions.map((item) => (
          <button key={item.value} className={filter === item.value ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
        <button className={filter === 'not_uploaded' ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter('not_uploaded')}>未上传图</button>
        {(['S', 'A', 'B', 'C'] as const).map((tier) => (
          <button key={tier} className={filter === `tier_${tier.toLowerCase()}` ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter(`tier_${tier.toLowerCase()}` as ReviewFilter)}>
            {tier} 级
          </button>
        ))}
      </div>
      <div className="review-table-wrap">
        <table className="review-table" style={{ width: tableWidth, minWidth: tableWidth }}>
          <colgroup>
            {columns.map((column) => (
              <col key={column.key} style={{ width: columnWidths[column.key] }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>
                  <span className="th-label">{column.label}</span>
                  {column.key !== 'actions' && (
                    <span
                      className="column-resize-handle"
                      aria-hidden="true"
                      onMouseDown={(event) => startColumnResize(column.key, event)}
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredShots.map((shot) => {
              const approvedVersions = (shot.approved_versions?.length ? shot.approved_versions : shot.approved_version ? [shot.approved_version] : [])
              const approved = shot.versions.filter((version) => approvedVersions.includes(version.version))
              return (
                <Fragment key={shot.id}>
                <tr onClick={() => props.onSelectShot(shot.id)}>
                  <td>
                    <TierBadge
                      tier={shot.tier}
                      editable={props.canReview}
                      onChange={(next) => props.onUpdateShot(shot, { tier: next })}
                    >
                      <EditableCell
                        value={shot.shot_code}
                        disabled={!props.canReview}
                        onCommit={(value) => props.onUpdateShot(shot, { shot_code: value })}
                      />
                    </TierBadge>
                  </td>
                  <td>
                    <EditableCell
                      value={shot.scene}
                      disabled={!props.canReview}
                      placeholder="场景"
                      onCommit={(value) => props.onUpdateShot(shot, { scene: value })}
                    />
                  </td>
                  <td>
                    <EditableArea
                      value={shot.script_text}
                      disabled={!props.canReview}
                      placeholder="剧本内容"
                      onCommit={(value) => props.onUpdateShot(shot, { script_text: value })}
                    />
                  </td>
                  <td>
                    <AutoSaveArea
                      value={shot.prompt}
                      disabled={!props.canEditPrompt}
                      placeholder="AI 生成提示词"
                      onSave={(value) => props.onUpdateShot(shot, { prompt: value })}
                    />
                  </td>
                  <td>
                    <div
                      className={dragShotId === shot.id ? 'upload-drop active' : 'upload-drop'}
                      onDragOver={(event) => event.preventDefault()}
                      onDragEnter={() => setDragShotId(shot.id)}
                      onDragLeave={() => setDragShotId(undefined)}
                      onDrop={(event) => dropFile(shot, event)}
                    >
                      <div className="version-strip">
                        {shot.versions.map((version) => {
                          const src = mediaUrl(props.project.id, shot.id, version.filename)
                          return (
                            <div key={version.version} className="version-thumb">
                              <img draggable src={src} alt={`v${version.version}`} />
                              <div className="thumb-actions">
                                <button title="预览" onClick={(event) => { event.stopPropagation(); props.onPreview(src, `${shot.shot_code} v${version.version}`) }}>
                                  <Eye size={15} />
                                </button>
                                {props.canDeleteVersion(version) && (
                                  <button title="删除候选图" onClick={(event) => { event.stopPropagation(); props.onDeleteVersion(shot, version.version) }}>
                                    <X size={15} />
                                  </button>
                                )}
                                {props.canReview && (
                                  <button title="设为确认" onClick={(event) => { event.stopPropagation(); props.onApprove(shot, version.version) }}>
                                    <Check size={15} />
                                  </button>
                                )}
                              </div>
                              <span>v{version.version}</span>
                            </div>
                          )
                        })}
                        {props.canUpload && (
                          <label className="upload-button" title="上传候选图" onClick={(event) => event.stopPropagation()}>
                            <Upload size={18} />
                            <span>上传</span>
                            <input type="file" accept="image/*" onChange={(event) => uploadFromInput(shot, event)} />
                          </label>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <EditableArea
                      value={shot.director_note}
                      disabled={!props.canReview}
                      placeholder="导演意见"
                      onCommit={(value) => props.onUpdateShot(shot, { director_note: value })}
                    />
                  </td>
                  <td>
                    {approved.length ? (
                      <div className="approved-strip">
                        {approved.map((version) => {
                          const src = mediaUrl(props.project.id, shot.id, version.filename)
                          return (
                            <div key={version.version} className="approved-thumb">
                              <img
                                draggable
                                src={src}
                                alt=""
                                onClick={(event) => {
                                  event.stopPropagation()
                                  props.onPreview(src, `${shot.shot_code} 确认版 v${version.version}`)
                                }}
                              />
                              {props.canReview && (
                                <button title="从确认分镜移除" onClick={(event) => { event.stopPropagation(); props.onUnapprove(shot, version.version) }}>
                                  <X size={15} />
                                </button>
                              )}
                              <span>确认 v{version.version}</span>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <span className="muted">未确认</span>
                    )}
                  </td>
                  <td>
                    {props.canReview ? (
                      <select
                        value={shot.review_status}
                        onChange={(event) => props.onUpdateShot(shot, { review_status: event.target.value as ReviewStatus })}
                      >
                        {statusOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    ) : (
                      <span className={`status-pill ${shot.review_status}`}>{statusLabel(shot.review_status)}</span>
                    )}
                  </td>
                  <td>
                    {props.canReview && (
                      <button className="danger-button" title="删除镜头" onClick={(event) => { event.stopPropagation(); props.onDeleteShot(shot) }}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
                {props.canReview && (
                  <tr className="insert-shot-row">
                    <td colSpan={columns.length}>
                      <button
                        className="insert-shot-button"
                        title={`在镜头 ${shot.shot_code} 下方新增镜头`}
                        onClick={(event) => {
                          event.stopPropagation()
                          props.onCreateShot(shot)
                        }}
                      >
                        <Plus size={16} />
                      </button>
                    </td>
                  </tr>
                )}
                </Fragment>
              )
            })}
            {!filteredShots.length && (
              <tr>
                <td colSpan={columns.length}>
                  <div className="empty-state">当前筛选下没有镜头</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TierBadge({ tier, editable, onChange, children }: {
  tier?: string
  editable: boolean
  onChange: (next: 'S' | 'A' | 'B' | 'C' | undefined) => void
  children: React.ReactNode
}) {
  const TIER_COLORS: Record<string, string> = {
    S: 'rgba(239,68,68,0.5)',
    A: 'rgba(249,115,22,0.45)',
    B: 'rgba(59,130,246,0.4)',
    C: 'rgba(107,114,128,0.3)',
  }
  const color = tier ? TIER_COLORS[tier] : undefined

  const handleClick = () => {
    if (!editable) return
    const cycle = ['S', 'A', 'B', 'C'] as const
    const idx = tier ? cycle.indexOf(tier as typeof cycle[number]) : -1
    if (idx >= 0 && idx < 3) {
      onChange(cycle[idx + 1])
    } else {
      onChange(undefined)
    }
  }

  return (
    <span className="tier-shot-wrapper">
      <span
        className={`tier-indicator${editable ? ' editable' : ''}`}
        style={color ? { backgroundColor: color } : undefined}
        onClick={handleClick}
        title={tier ? `${tier} 级${editable ? ' — 点击切换' : ''}` : (editable ? '点击设置等级' : '')}
      />
      {children}
    </span>
  )
}

function EditableCell({ value, disabled, placeholder, onCommit }: {
  value: string
  disabled: boolean
  placeholder?: string
  onCommit: (value: string) => void
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <input
      className="cell-input"
      disabled={disabled}
      value={draft}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
      onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
    />
  )
}

function EditableArea({ value, disabled, placeholder, onCommit }: {
  value: string
  disabled: boolean
  placeholder?: string
  onCommit: (value: string) => void
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <textarea
      className="cell-textarea"
      disabled={disabled}
      value={draft}
      rows={textareaRows(draft)}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
    />
  )
}

function AutoSaveArea({ value, disabled, placeholder, onSave }: {
  value: string
  disabled: boolean
  placeholder?: string
  onSave: (value: string) => Promise<unknown> | void
}) {
  const [draft, setDraft] = useState(value)
  const [status, setStatus] = useState<'idle' | 'editing' | 'saving' | 'saved' | 'error'>('idle')
  const latestValue = useRef(value)
  useEffect(() => {
    latestValue.current = value
    setDraft(value)
    setStatus('idle')
  }, [value])

  const save = async (next: string) => {
    if (disabled || next === latestValue.current) return
    setStatus('saving')
    try {
      await onSave(next)
      latestValue.current = next
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }

  useEffect(() => {
    if (disabled || draft === latestValue.current) return
    setStatus('editing')
    const timer = window.setTimeout(() => { void save(draft) }, 800)
    return () => window.clearTimeout(timer)
  }, [draft, disabled])

  const label = status === 'editing' ? '编辑中' : status === 'saving' ? '保存中' : status === 'saved' ? '已保存' : status === 'error' ? '保存失败' : ''

  if (disabled) {
    const formatted = formatPromptForReading(value)
    return (
      <textarea
        className="cell-textarea compact-reading-textarea"
        disabled
        value={formatted}
        rows={textareaRows(formatted)}
        placeholder={placeholder}
      />
    )
  }

  return (
    <div className="autosave-cell">
      <textarea
        className="cell-textarea"
        disabled={disabled}
        value={draft}
        rows={textareaRows(draft)}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => { void save(draft) }}
      />
      {label && <span className={`autosave-status ${status}`}>{label}</span>}
    </div>
  )
}
