import { ChangeEvent, DragEvent, useMemo, useState } from 'react'
import { Copy, Eye, Upload, X } from 'lucide-react'
import { mediaUrl } from '../../api'
import type { ProjectDetail, Shot } from '../../types'

interface ArtistUploadBoardProps {
  project: ProjectDetail
  canDeleteVersion: (version: Shot['versions'][number]) => boolean
  onUpload: (shot: Shot, file: File) => void
  onDeleteVersion: (shot: Shot, version: number) => void
  onPreview: (src: string, title: string) => void
}

const statusText: Record<Shot['review_status'], string> = {
  todo: '未提交',
  submitted: '待审核',
  changes_requested: '退回修改',
  approved: '已通过',
}

function formatPromptForReading(value: string) {
  return value.replace(/\s*【/g, '\n【').trim()
}

export function ArtistUploadBoard(props: ArtistUploadBoardProps) {
  const [dragShotId, setDragShotId] = useState<string>()
  const [copiedShotId, setCopiedShotId] = useState<string>()
  const pendingShots = useMemo(
    () => props.project.shots.filter((shot) => shot.review_status !== 'approved'),
    [props.project.shots],
  )
  const shownShots = pendingShots.length ? pendingShots : props.project.shots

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

  const copyPrompt = async (shot: Shot) => {
    await navigator.clipboard.writeText(shot.prompt)
    setCopiedShotId(shot.id)
    window.setTimeout(() => setCopiedShotId((current) => current === shot.id ? undefined : current), 1400)
  }

  return (
    <section className="artist-board">
      <div className="table-toolbar">
        <div>
          <h2>上传工作台</h2>
          <p>{props.project.shots.length} 镜头 · 优先显示未通过</p>
        </div>
      </div>
      <div className="artist-shot-list">
        {shownShots.map((shot) => (
          <article key={shot.id} className="artist-shot-card">
            <div className="artist-shot-main">
              <div className="artist-shot-meta">
                <strong>{shot.shot_code}</strong>
                <span className={`status-pill ${shot.review_status}`}>{statusText[shot.review_status]}</span>
                {shot.tier && <span className={`tier-chip tier-${shot.tier}`}>{shot.tier} 级</span>}
              </div>
              <p>{shot.scene || '未填写场景'}</p>
              <textarea readOnly value={shot.prompt ? formatPromptForReading(shot.prompt) : '暂无提示词'} />
              {shot.director_note && <div className="artist-note">导演意见：{shot.director_note}</div>}
              <button className="secondary-button artist-copy-button" onClick={() => copyPrompt(shot)} disabled={!shot.prompt}>
                <Copy size={15} />
                {copiedShotId === shot.id ? '已复制' : '复制提示词'}
              </button>
            </div>
            <div
              className={dragShotId === shot.id ? 'artist-upload-zone active' : 'artist-upload-zone'}
              onDragOver={(event) => event.preventDefault()}
              onDragEnter={() => setDragShotId(shot.id)}
              onDragLeave={() => setDragShotId(undefined)}
              onDrop={(event) => dropFile(shot, event)}
            >
              <label className="upload-button artist-upload-button" title="上传候选图">
                <Upload size={22} />
                <span>上传图片</span>
                <input type="file" accept="image/*" onChange={(event) => uploadFromInput(shot, event)} />
              </label>
              <div className="artist-version-grid">
                {shot.versions.map((version) => {
                  const src = mediaUrl(props.project.id, shot.id, version.filename)
                  return (
                    <div key={version.version} className="version-thumb">
                      <img draggable src={src} alt={`v${version.version}`} />
                      <div className="thumb-actions">
                        <button title="预览" onClick={() => props.onPreview(src, `${shot.shot_code} v${version.version}`)}>
                          <Eye size={15} />
                        </button>
                        {props.canDeleteVersion(version) && (
                          <button title="删除候选图" onClick={() => props.onDeleteVersion(shot, version.version)}>
                            <X size={15} />
                          </button>
                        )}
                      </div>
                      <span>v{version.version} · {version.uploaded_by}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
