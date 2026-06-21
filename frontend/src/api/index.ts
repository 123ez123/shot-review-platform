import { api } from './client'
import type { BackupSummary, DeletedProjectSummary, ProjectDetail, ProjectSummary, PromptGrid, ReviewStatus, Shot, User } from '../types'

// ----- 提示词整体返回类型 -----
export interface AllPrompts {
  script_analyze_system_prompt: string
  phase0_prompt: string
  phaseA_prompt: string
  phaseB_prompt: string
  review_prompt: string
}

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

export async function listDeletedProjects() {
  const res = await api.get<DeletedProjectSummary[]>('/projects/trash')
  return res.data
}

export async function restoreDeletedProject(trashId: string) {
  const res = await api.post<ProjectDetail>(`/projects/trash/${encodeURIComponent(trashId)}/restore`)
  return res.data
}

export async function getProject(projectId: string) {
  const res = await api.get<ProjectDetail>(`/projects/${projectId}`)
  return res.data
}

export async function getPromptGrids(projectId: string) {
  const res = await api.get<PromptGrid[]>(`/projects/${projectId}/prompt-grids`)
  return res.data
}

export async function polishPromptGrid(projectId: string, gridId: string) {
  const res = await api.post<{ prompt: string }>(`/projects/${projectId}/prompt-grids/${encodeURIComponent(gridId)}/polish`)
  return res.data
}

export async function listBackups(projectId: string) {
  const res = await api.get<BackupSummary[]>(`/projects/${projectId}/backups`)
  return res.data
}

export async function restoreBackup(projectId: string, backupId: string) {
  const res = await api.post<ProjectDetail>(`/projects/${projectId}/backups/${encodeURIComponent(backupId)}/restore`)
  return res.data
}

export async function saveScript(projectId: string, script: string, worldview?: string) {
  const res = await api.patch<ProjectDetail>(`/projects/${projectId}/script`, { script, worldview })
  return res.data
}

export async function analyzeScript(projectId: string, script: string) {
  const res = await api.post<ProjectDetail>(`/projects/${projectId}/analyze-script`, { script })
  return res.data
}

// SSE 流式拆分（实时进度 + 胶片动画）
export function analyzeScriptStream(
  projectId: string,
  script: string,
  worldview: string,
  onProgress: (phase: string, detail?: string) => void,
): Promise<ProjectDetail> {
  return new Promise((resolve, reject) => {
    const token = localStorage.getItem('shot_review_token')
    const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api'
    fetch(`${baseUrl}/projects/${encodeURIComponent(projectId)}/analyze-script-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({ script, worldview }),
    }).then(async (response) => {
      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: '请求失败' }))
        reject(new Error(err.message || '请求失败'))
        return
      }
      const reader = response.body?.getReader()
      if (!reader) { reject(new Error('无法读取响应流')); return }
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        let eventType = ''
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            eventType = line.slice(7).trim()
          } else if (line.startsWith('data: ')) {
            const raw = line.slice(6)
            try {
              const data = JSON.parse(raw)
              if (eventType === 'progress') {
                onProgress(data.phase, data.detail)
              } else if (eventType === 'done') {
                resolve(data as ProjectDetail)
              } else if (eventType === 'error') {
                reject(new Error(data.message || '拆分失败'))
              }
            } catch {
              // skip bad json lines
            }
            eventType = ''
          }
        }
      }
    }).catch(reject)
  })
}

// 获取所有提示词（返回 5 个阶段的完整对象）
export async function getScriptAnalyzePrompt() {
  const res = await api.get<AllPrompts>('/settings/script-analyze-prompt')
  return res.data
}

// 保存提示词（传哪个就更新哪个，不传的不动）
export async function saveScriptAnalyzePrompt(prompts: Partial<AllPrompts>) {
  const res = await api.patch<AllPrompts>('/settings/script-analyze-prompt', prompts)
  return res.data
}

export async function resetScriptAnalyzePrompts() {
  const empty: AllPrompts = {
    script_analyze_system_prompt: '',
    phase0_prompt: '',
    phaseA_prompt: '',
    phaseB_prompt: '',
    review_prompt: '',
  }
  return saveScriptAnalyzePrompt(empty)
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
  const token = localStorage.getItem('shot_review_token')
  const suffix = token ? `?token=${encodeURIComponent(token)}` : ''
  return `/media/projects/${encodeURIComponent(projectId)}/shots/${encodeURIComponent(shotId)}/${encodeURIComponent(filename)}${suffix}`
}
