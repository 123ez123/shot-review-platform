import { ChangeEvent, DragEvent, Fragment, MouseEvent as ReactMouseEvent, useEffect, useMemo, useState } from 'react'
import { Check, Eye, Plus, Trash2, Upload, X } from 'lucide-react'
import type { ProjectDetail, ReviewStatus, Shot } from '../../types'
import { mediaUrl } from '../../api'

interface ReviewTableProps {
  project: ProjectDetail
  canReview: boolean
  canUpload: boolean
  onCreateShot: (afterShot?: Shot) => void
  onDeleteShot: (shot: Shot) => void
  onUpdateShot: (shot: Shot, patch: Partial<Shot>) => void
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
  { key: 'description', label: '画面描述', width: 340, minWidth: 200 },
  { key: 'versions', label: '候选分镜', width: 600, minWidth: 280 },
  { key: 'note', label: '导演意见', width: 240, minWidth: 150 },
  { key: 'approved', label: '确认分镜', width: 380, minWidth: 220 },
  { key: 'status', label: '状态', width: 120, minWidth: 96 },
  { key: 'actions', label: '操作', width: 80, minWidth: 68 },
] as const

type ColumnKey = typeof columns[number]['key']
type ColumnWidths = Record<ColumnKey, number>

const defaultColumnWidths = columns.reduce((acc, column) => {
  acc[column.key] = column.width
  return acc
}, {} as ColumnWidths)

function statusLabel(status: ReviewStatus) {
  return statusOptions.find((item) => item.value === status)?.label ?? status
}

export function ReviewTable(props: ReviewTableProps) {
  const [dragShotId, setDragShotId] = useState<string>()
  const [columnWidths, setColumnWidths] = useState<ColumnWidths>(defaultColumnWidths)
  const approvedCount = useMemo(
    () => props.project.shots.filter((shot) => shot.review_status === 'approved').length,
    [props.project.shots],
  )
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
          <p>{props.project.shots.length} 个镜头，{approvedCount} 个已通过</p>
        </div>
        {props.canReview && (
          <button className="primary-button" onClick={() => props.onCreateShot()}>
            <Plus size={16} />
            新增镜头
          </button>
        )}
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
            {props.project.shots.map((shot) => {
              const approvedVersions = (shot.approved_versions?.length ? shot.approved_versions : shot.approved_version ? [shot.approved_version] : [])
              const approved = shot.versions.filter((version) => approvedVersions.includes(version.version))
              return (
                <Fragment key={shot.id}>
                <tr onClick={() => props.onSelectShot(shot.id)}>
                  <td>
                    <EditableCell
                      value={shot.shot_code}
                      disabled={!props.canReview}
                      onCommit={(value) => props.onUpdateShot(shot, { shot_code: value })}
                    />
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
                    <EditableArea
                      value={shot.description}
                      disabled={!props.canReview}
                      placeholder="画面描述"
                      onCommit={(value) => props.onUpdateShot(shot, { description: value })}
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
                                {(props.canUpload || props.canReview) && (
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
                            <Upload size={22} />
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
          </tbody>
        </table>
      </div>
    </section>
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
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
    />
  )
}
