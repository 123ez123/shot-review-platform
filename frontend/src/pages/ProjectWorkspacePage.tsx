import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, MessageSquareText, TableProperties } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  approveShotVersion,
  createShot,
  deleteShot,
  deleteShotVersion,
  getProject,
  me,
  unapproveShotVersion,
  updateShot,
  uploadShotImage,
} from '../api'
import { ImagePreview } from '../components/ImagePreview/ImagePreview'
import { PromptPanel } from '../components/PromptPanel/PromptPanel'
import { ReviewTable } from '../components/ReviewTable/ReviewTable'
import { useUiStore } from '../stores/uiStore'
import type { Shot } from '../types'

type WorkspaceTab = 'review' | 'prompt'

export function ProjectWorkspacePage() {
  const { projectId = '' } = useParams()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('review')
  const [preview, setPreview] = useState<{ src: string; title: string }>()
  const selectedShotId = useUiStore((state) => state.selectedShotId)
  const setSelectedShotId = useUiStore((state) => state.setSelectedShotId)
  const user = useQuery({ queryKey: ['me'], queryFn: me })
  const project = useQuery({ queryKey: ['project', projectId], queryFn: () => getProject(projectId), enabled: Boolean(projectId) })

  const canReview = user.data?.role === 'admin' || user.data?.role === 'director'
  const canUpload = user.data?.role === 'admin' || user.data?.role === 'artist'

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
          <p>审核表格确认分镜，提示词面板供制作人员复制到外部工具。</p>
        </div>
        <Link className="secondary-button" to={`/projects/${projectId}/script`}>
          <FileText size={16} />
          剧本
        </Link>
      </div>

      <div className="workspace-tabs" role="tablist" aria-label="工作区切换">
        <button className={activeTab === 'review' ? 'workspace-tab active' : 'workspace-tab'} onClick={() => setActiveTab('review')}>
          <TableProperties size={17} />
          审核表格
        </button>
        <button className={activeTab === 'prompt' ? 'workspace-tab active' : 'workspace-tab'} onClick={() => setActiveTab('prompt')}>
          <MessageSquareText size={17} />
          提示词面板
        </button>
      </div>

      {(createMutation.error || updateMutation.error || uploadMutation.error || approveMutation.error || unapproveMutation.error || deleteVersionMutation.error) && (
        <div className="error-banner">
          {createMutation.error?.message || updateMutation.error?.message || uploadMutation.error?.message || approveMutation.error?.message || unapproveMutation.error?.message || deleteVersionMutation.error?.message}
        </div>
      )}

      {activeTab === 'review' ? (
        <ReviewTable
          project={project.data}
          canReview={canReview}
          canUpload={canUpload}
          onCreateShot={(afterShot) => createMutation.mutate(afterShot)}
          onDeleteShot={(shot) => window.confirm(`删除镜头 ${shot.shot_code}？`) && deleteMutation.mutate(shot)}
          onUpdateShot={(shot, patch) => updateMutation.mutate({ shot, patch })}
          onUpload={(shot, file) => uploadMutation.mutate({ shot, file })}
          onDeleteVersion={(shot, version) => window.confirm(`删除 ${shot.shot_code} 的 v${version} 候选图？`) && deleteVersionMutation.mutate({ shot, version })}
          onApprove={(shot, version) => approveMutation.mutate({ shot, version })}
          onUnapprove={(shot, version) => unapproveMutation.mutate({ shot, version })}
          onPreview={(src, title) => setPreview({ src, title })}
          onSelectShot={setSelectedShotId}
        />
      ) : (
        <PromptPanel
          shots={project.data.shots}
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
