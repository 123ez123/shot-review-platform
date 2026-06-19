import { FormEvent, MouseEvent, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderOpen, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { createProject, deleteProject, listProjects } from '../api'
import type { ProjectSummary } from '../types'

export function ProjectListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const projects = useQuery({ queryKey: ['projects'], queryFn: listProjects })
  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: (project) => {
      setTitle('')
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      navigate(`/projects/${project.id}/script`)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: deleteProject,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (title.trim()) createMutation.mutate(title.trim())
  }

  const removeProject = (event: MouseEvent, project: ProjectSummary) => {
    event.preventDefault()
    event.stopPropagation()
    if (window.confirm(`确定删除项目「${project.title}」吗？项目里的镜头和图片都会删除。`)) {
      deleteMutation.mutate(project.id)
    }
  }

  return (
    <section className="page-stack">
      <div className="page-heading">
        <div>
          <h1>项目</h1>
          <p>每个项目独立保存剧本、镜头表格和上传候选图。</p>
        </div>
        <form className="inline-form" onSubmit={submit}>
          <input required placeholder="新项目名称" value={title} onChange={(event) => setTitle(event.target.value)} />
          <button type="submit" className="primary-button" disabled={createMutation.isPending}>
            <Plus size={16} />
            {createMutation.isPending ? '新建中' : '新建'}
          </button>
        </form>
      </div>
      {createMutation.error && <div className="error-banner">{createMutation.error.message}</div>}
      {deleteMutation.error && <div className="error-banner">{deleteMutation.error.message}</div>}
      <div className="project-grid">
        {projects.data?.map((project) => (
          <Link key={project.id} className="project-card" to={project.shot_count > 0 ? `/projects/${project.id}/workspace` : `/projects/${project.id}/script`}>
            <button className="project-delete-button" title="删除项目" onClick={(event) => removeProject(event, project)}>
              <Trash2 size={16} />
            </button>
            {project.thumbnail ? <img src={project.thumbnail} alt="" /> : <div className="empty-thumb"><FolderOpen size={28} /></div>}
            <div>
              <h2>{project.title}</h2>
              <p>{project.shot_count} 个镜头</p>
              <small>更新：{new Date(project.updated_at).toLocaleString()}</small>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
