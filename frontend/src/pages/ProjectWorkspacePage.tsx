import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DatabaseBackup, FileText, MessageSquareText, TableProperties, UploadCloud } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  approveShotVersion,
  createShot,
  deleteShot,
  deleteShotVersion,
  getProject,
  getPromptGrids,
  listBackups,
  me,
  restoreBackup,
  unapproveShotVersion,
  updateShot,
  uploadShotImage,
} from '../api'
import { ImagePreview } from '../components/ImagePreview/ImagePreview'
import { ArtistUploadBoard } from '../components/ArtistUploadBoard/ArtistUploadBoard'
import { PromptPanel } from '../components/PromptPanel/PromptPanel'
import { ReviewTable } from '../components/ReviewTable/ReviewTable'
import { useUiStore } from '../stores/uiStore'
import type { Shot } from '../types'

type WorkspaceTab = 'review' | 'upload' | 'prompt'

export function ProjectWorkspacePage() {
  const { projectId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const user = useQuery({ queryKey: ['me'], queryFn: me })
  const initialTab = searchParams.get('tab') === 'prompt' ? 'prompt' : searchParams.get('tab') === 'upload' ? 'upload' : 'review'
  const defaultTab = user.data?.role === 'artist' && initialTab === 'review' ? 'upload' : initialTab
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(defaultTab)
  const [preview, setPreview] = useState<{ src: string; title: string }>()
  const [backupOpen, setBackupOpen] = useState(false)
  const didApplyArtistDefault = useRef(false)
  const selectedShotId = useUiStore((state) => state.selectedShotId)
  const setSelectedShotId = useUiStore((state) => state.setSelectedShotId)
  const project = useQuery({ queryKey: ['project', projectId], queryFn: () => getProject(projectId), enabled: Boolean(projectId) })
  const promptGrids = useQuery({
    queryKey: ['prompt-grids', projectId, project.data?.updated_at],
    queryFn: () => getPromptGrids(projectId),
    enabled: Boolean(projectId) && activeTab === 'prompt',
  })
  const backups = useQuery({
    queryKey: ['backups', projectId],
    queryFn: () => listBackups(projectId),
    enabled: Boolean(projectId) && backupOpen && user.data?.role === 'admin',
  })

  const canReview = user.data?.role === 'admin' || user.data?.role === 'director'
  const canEditPrompt = user.data?.role === 'admin'
  const canUpload = user.data?.role === 'admin' || user.data?.role === 'artist'
  const canDeleteVersion = (version: Shot['versions'][number]) => {
    if (canReview) return true
    if (user.data?.role !== 'artist') return false
    return version.uploaded_by_id ? version.uploaded_by_id === user.data.id : version.uploaded_by === user.data.name
  }

  useEffect(() => {
    if (didApplyArtistDefault.current) return
    if (user.data?.role === 'artist' && !searchParams.get('tab') && activeTab === 'review') {
      didApplyArtistDefault.current = true
      setActiveTab('upload')
      setSearchParams({ tab: 'upload' })
    }
  }, [activeTab, searchParams, setSearchParams, user.data?.role])

  const changeTab = (tab: WorkspaceTab) => {
    setActiveTab(tab)
    if (tab === 'prompt') setSearchParams({ tab: 'prompt' })
    else if (tab === 'upload') setSearchParams({ tab: 'upload' })
    else setSearchParams({})
  }

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['project', projectId] })
  const createMutation = useMutation({
    mutationFn: (afterShot?: Shot) => createShot(projectId, {
      shot_code: nextShotCode(project.data?.shots ?? [], afterShot),
      description: '',
      prompt: '',
      after_shot_id: afterShot?.id ?? null,
    }),
    onSuccess: (shot) => {
      setSelectedShotId(shot.id)
      invalidate()
    },
  })
  const updateMutation = useMutation({
    mutationFn: ({ shot, patch }: { shot: Shot; patch: Partial<Shot> }) => updateShot(projectId, shot.id, patch),
    onSuccess: invalidate,
  })
  const deleteMutation = useMutation({
    mutationFn: (shot: Shot) => deleteShot(projectId, shot.id),
    onSuccess: invalidate,
  })
  const uploadMutation = useMutation({
    mutationFn: ({ shot, file }: { shot: Shot; file: File }) => uploadShotImage(projectId, shot.id, file),
    onSuccess: invalidate,
  })
  const deleteVersionMutation = useMutation({
    mutationFn: ({ shot, version }: { shot: Shot; version: number }) => deleteShotVersion(projectId, shot.id, version),
    onSuccess: invalidate,
  })
  const approveMutation = useMutation({
    mutationFn: ({ shot, version }: { shot: Shot; version: number }) => approveShotVersion(projectId, shot.id, version),
    onSuccess: invalidate,
  })
  const unapproveMutation = useMutation({
    mutationFn: ({ shot, version }: { shot: Shot; version: number }) => unapproveShotVersion(projectId, shot.id, version),
    onSuccess: invalidate,
  })
  const restoreMutation = useMutation({
    mutationFn: (backupId: string) => restoreBackup(projectId, backupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['backups', projectId] })
    },
  })

  const selected = useMemo(() => {
    const shots = project.data?.shots ?? []
    return shots.find((shot) => shot.id === selectedShotId) ?? shots[0]
  }, [project.data?.shots, selectedShotId])

  if (project.isLoading) return <div className="empty-state">加载项目中</div>
  if (!project.data) return <div className="empty-state">项目不存在</div>

  return (
    <section className="workspace">
      <div className="workspace-header">
        <div>
          <h1>{project.data.title}</h1>
        </div>
        <div className="actions">
          {user.data?.role === 'admin' && (
            <button className="secondary-button" onClick={() => setBackupOpen((open) => !open)}>
              <DatabaseBackup size={16} />
              备份
            </button>
          )}
          <Link className="secondary-button" to={`/projects/${projectId}/script`}>
            <FileText size={16} />
            剧本
          </Link>
        </div>
      </div>

      {backupOpen && (
        <div className="backup-panel">
          <div>
            <h2>自动备份</h2>
          </div>
          {backups.isLoading ? (
            <span className="muted">读取备份中</span>
          ) : backups.data?.length ? (
            <div className="backup-list">
              {backups.data.slice(0, 8).map((backup) => (
                <div key={backup.id} className="backup-item">
                  <span>{new Date(backup.created_at).toLocaleString()} · {backup.shot_count} 镜头</span>
                  <small>{backup.reason}</small>
                  <button
                    className="secondary-button"
                    disabled={restoreMutation.isPending}
                    onClick={() => window.confirm('恢复这个备份？当前状态会先自动备份。') && restoreMutation.mutate(backup.id)}
                  >
                    恢复
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <span className="muted">还没有备份。修改并保存项目后会自动生成。</span>
          )}
        </div>
      )}

      <div className="workspace-tabs" role="tablist" aria-label="工作区切换">
        <button className={activeTab === 'review' ? 'workspace-tab active' : 'workspace-tab'} onClick={() => changeTab('review')}>
          <TableProperties size={17} />
          审核表格
        </button>
        {canUpload && (
          <button className={activeTab === 'upload' ? 'workspace-tab active' : 'workspace-tab'} onClick={() => changeTab('upload')}>
            <UploadCloud size={17} />
            上传工作台
          </button>
        )}
        <button className={activeTab === 'prompt' ? 'workspace-tab active' : 'workspace-tab'} onClick={() => changeTab('prompt')}>
          <MessageSquareText size={17} />
          提示词面板
        </button>
      </div>

      {(createMutation.error || updateMutation.error || uploadMutation.error || approveMutation.error || unapproveMutation.error || deleteVersionMutation.error || restoreMutation.error) && (
        <div className="error-banner">
          {createMutation.error?.message || updateMutation.error?.message || uploadMutation.error?.message || approveMutation.error?.message || unapproveMutation.error?.message || deleteVersionMutation.error?.message || restoreMutation.error?.message}
        </div>
      )}

      {activeTab === 'upload' ? (
        <ArtistUploadBoard
          project={project.data}
          canDeleteVersion={canDeleteVersion}
          onUpload={(shot, file) => uploadMutation.mutate({ shot, file })}
          onDeleteVersion={(shot, version) => window.confirm(`删除 ${shot.shot_code} 的 v${version} 候选图？`) && deleteVersionMutation.mutate({ shot, version })}
          onPreview={(src, title) => setPreview({ src, title })}
        />
      ) : activeTab === 'review' ? (
        <ReviewTable
          project={project.data}
          canReview={canReview}
          canEditPrompt={canEditPrompt}
          canUpload={canUpload}
          canDeleteVersion={canDeleteVersion}
          onCreateShot={(afterShot) => createMutation.mutate(afterShot)}
          onDeleteShot={(shot) => window.confirm(`删除镜头 ${shot.shot_code}？`) && deleteMutation.mutate(shot)}
          onUpdateShot={(shot, patch) => updateMutation.mutateAsync({ shot, patch })}
          onUpload={(shot, file) => uploadMutation.mutate({ shot, file })}
          onDeleteVersion={(shot, version) => window.confirm(`删除 ${shot.shot_code} 的 v${version} 候选图？`) && deleteVersionMutation.mutate({ shot, version })}
          onApprove={(shot, version) => approveMutation.mutate({ shot, version })}
          onUnapprove={(shot, version) => unapproveMutation.mutate({ shot, version })}
          onPreview={(src, title) => setPreview({ src, title })}
          onSelectShot={setSelectedShotId}
        />
      ) : (
        <PromptPanel
          projectId={projectId}
          shots={project.data.shots}
          promptGrids={promptGrids.data ?? []}
          gridsLoading={promptGrids.isLoading}
          selectedShotId={selected?.id}
          onSelect={setSelectedShotId}
        />
      )}

      <ImagePreview src={preview?.src} title={preview?.title} onClose={() => setPreview(undefined)} />
    </section>
  )
}

function nextShotCode(shots: Shot[], afterShot?: Shot) {
  if (afterShot) {
    const index = shots.findIndex((shot) => shot.id === afterShot.id)
    const current = Number(afterShot.shot_code)
    const next = Number(shots[index + 1]?.shot_code)
    if (Number.isFinite(current) && Number.isFinite(next) && next - current > 1) {
      return String(Math.floor((current + next) / 2)).padStart(4, '0')
    }
    if (Number.isFinite(current) && !shots.some((shot) => Number(shot.shot_code) === current + 1)) {
      return String(current + 1).padStart(4, '0')
    }
  }
  const max = shots.reduce((acc, shot) => {
    const num = Number(shot.shot_code)
    return Number.isFinite(num) ? Math.max(acc, num) : acc
  }, 0)
  return String(max + 10).padStart(4, '0')
}
