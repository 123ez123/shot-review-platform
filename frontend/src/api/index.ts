import { api } from './client'
import type { ProjectDetail, ProjectSummary, ReviewStatus, Shot, User } from '../types'

export async function login(username: string, password: string) {
  const res = await api.post<{ token: string; user: User }>('/auth/login', { username, password })
  return res.data
}

export async function me() {
  const res = await api.get<{ user: User }>('/auth/me')
  return res.data.user
}

export async function listProjects() {
  const res = await api.get<ProjectSummary[]>('/projects')
  return res.data
}

export async function createProject(title: string) {
  const res = await api.post<ProjectDetail>('/projects', { title })
  return res.data
}

export async function deleteProject(projectId: string) {
  await api.delete(`/projects/${projectId}`)
}

export async function getProject(projectId: string) {
  const res = await api.get<ProjectDetail>(`/projects/${projectId}`)
  return res.data
}

export async function saveScript(projectId: string, script: string) {
  const res = await api.patch<ProjectDetail>(`/projects/${projectId}/script`, { script })
  return res.data
}

export async function analyzeScript(projectId: string, script: string) {
  const res = await api.post<ProjectDetail>(`/projects/${projectId}/analyze-script`, { script })
  return res.data
}

export async function getScriptAnalyzePrompt() {
  const res = await api.get<{ prompt: string }>('/settings/script-analyze-prompt')
  return res.data.prompt
}

export async function saveScriptAnalyzePrompt(prompt: string) {
  const res = await api.patch<{ prompt: string }>('/settings/script-analyze-prompt', { prompt })
  return res.data.prompt
}

export async function createShot(projectId: string, input: Partial<Shot> & { after_shot_id?: string | null }) {
  const res = await api.post<Shot>(`/projects/${projectId}/shots`, input)
  return res.data
}

export async function updateShot(projectId: string, shotId: string, input: Partial<Shot> & { review_status?: ReviewStatus }) {
  const res = await api.patch<Shot>(`/projects/${projectId}/shots/${shotId}`, input)
  return res.data
}

export async function deleteShot(projectId: string, shotId: string) {
  await api.delete(`/projects/${projectId}/shots/${shotId}`)
}

export async function reorderShots(projectId: string, shot_order: string[]) {
  const res = await api.patch<ProjectDetail>(`/projects/${projectId}/reorder`, { shot_order })
  return res.data
}

export async function uploadShotImage(projectId: string, shotId: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  const res = await api.post<Shot>(`/projects/${projectId}/shots/${shotId}/upload`, form)
  return res.data
}

export async function deleteShotVersion(projectId: string, shotId: string, version: number) {
  const res = await api.delete<Shot>(`/projects/${projectId}/shots/${shotId}/versions/${version}`)
  return res.data
}

export async function approveShotVersion(projectId: string, shotId: string, version: number) {
  const res = await api.patch<Shot>(`/projects/${projectId}/shots/${shotId}/approve/${version}`)
  return res.data
}

export async function unapproveShotVersion(projectId: string, shotId: string, version: number) {
  const res = await api.delete<Shot>(`/projects/${projectId}/shots/${shotId}/approve/${version}`)
  return res.data
}

export function mediaUrl(projectId: string, shotId: string, filename: string) {
  return `/media/projects/${encodeURIComponent(projectId)}/shots/${encodeURIComponent(shotId)}/${encodeURIComponent(filename)}`
}
