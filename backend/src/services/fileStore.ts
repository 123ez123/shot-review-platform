import fs from 'fs/promises'
import path from 'path'
import { nanoid } from 'nanoid'
import { config } from '../config.js'
import type { Project, ProjectDetail, ProjectSummary, Shot, ShotVersion } from '../types.js'

function nowIso() {
  return new Date().toISOString()
}

function safeName(value: string, fallback = 'file') {
  const cleaned = value.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^_+|_+$/g, '')
  return cleaned.slice(0, 80) || fallback
}

function projectDir(projectId: string) {
  return path.join(config.projectsDir, projectId)
}

function shotsDir(projectId: string) {
  return path.join(projectDir(projectId), 'shots')
}

function shotDir(projectId: string, shotId: string) {
  return path.join(shotsDir(projectId), shotId)
}

function shotFile(projectId: string, shotId: string) {
  return path.join(shotDir(projectId, shotId), 'shot.json')
}

function projectFile(projectId: string) {
  return path.join(projectDir(projectId), 'project.json')
}

export function versionMediaUrl(projectId: string, shotId: string, filename: string) {
  return `/media/projects/${encodeURIComponent(projectId)}/shots/${encodeURIComponent(shotId)}/${encodeURIComponent(filename)}`
}

export async function ensureDataDirs() {
  await fs.mkdir(config.projectsDir, { recursive: true })
  await fs.mkdir(config.assetsDir, { recursive: true })
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await ensureDataDirs()
  const entries = await fs.readdir(config.projectsDir, { withFileTypes: true })
  const summaries: ProjectSummary[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    try {
      const project = await readProject(entry.name)
      const shots = await readShots(entry.name)
      const thumbnailShot = shots.find((shot) => (shot.approved_versions?.length ?? 0) > 0 || shot.approved_version) ?? shots.find((shot) => shot.versions.length)
      const approvedVersion = thumbnailShot?.approved_versions?.[0] ?? thumbnailShot?.approved_version
      const thumbnailVersion = thumbnailShot?.versions.find((version) => version.version === approvedVersion)
        ?? thumbnailShot?.versions[thumbnailShot.versions.length - 1]
      summaries.push({
        id: project.id,
        title: project.title,
        shot_count: shots.length,
        thumbnail: thumbnailShot && thumbnailVersion ? versionMediaUrl(project.id, thumbnailShot.id, thumbnailVersion.filename) : undefined,
        created_at: project.created_at,
        updated_at: project.updated_at,
      })
    } catch (err) {
      console.warn(`[listProjects] 跳过损坏的项目目录 "${entry.name}":`, (err as Error).message ?? err)
    }
  }
  return summaries.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

export async function createProject(title: string): Promise<Project> {
  await ensureDataDirs()
  const timestamp = nowIso()
  const project: Project = {
    id: `proj_${nanoid(10)}`,
    title,
    script: '',
    shot_order: [],
    created_at: timestamp,
    updated_at: timestamp,
  }
  await fs.mkdir(projectDir(project.id), { recursive: true })
  await fs.mkdir(shotsDir(project.id), { recursive: true })
  await writeProject(project)
  return project
}

export async function deleteProject(projectId: string) {
  await readProject(projectId)
  await fs.rm(projectDir(projectId), { recursive: true, force: true })
}

export async function readProject(projectId: string): Promise<Project> {
  const raw = await fs.readFile(projectFile(projectId), 'utf8')
  const project = JSON.parse(raw) as Project
  return {
    ...project,
    script: project.script ?? '',
    shot_order: project.shot_order ?? [],
  }
}

export async function writeProject(project: Project) {
  await fs.mkdir(projectDir(project.id), { recursive: true })
  await fs.writeFile(projectFile(project.id), `${JSON.stringify(project, null, 2)}\n`, 'utf8')
}

export async function readShots(projectId: string): Promise<Shot[]> {
  const project = await readProject(projectId)
  const shots: Shot[] = []
  for (const shotId of project.shot_order) {
    try {
      shots.push(await readShot(projectId, shotId))
    } catch {
      // 允许单个镜头文件损坏时项目仍可打开。
    }
  }
  return shots
}

export async function readProjectDetail(projectId: string): Promise<ProjectDetail> {
  const project = await readProject(projectId)
  const shots = await readShots(projectId)
  return { ...project, shots }
}

export async function readShot(projectId: string, shotId: string): Promise<Shot> {
  const raw = await fs.readFile(shotFile(projectId, shotId), 'utf8')
  const shot = JSON.parse(raw) as Shot
  const approvedVersions = shot.approved_versions?.length
    ? shot.approved_versions
    : shot.approved_version
      ? [shot.approved_version]
      : []
  return {
    ...shot,
    asset_mentions: shot.asset_mentions ?? [],
    director_note: shot.director_note ?? '',
    review_status: shot.review_status ?? 'todo',
    versions: shot.versions ?? [],
    approved_versions: approvedVersions,
  }
}

export async function writeShot(shot: Shot) {
  await fs.mkdir(shotDir(shot.project_id, shot.id), { recursive: true })
  await fs.writeFile(shotFile(shot.project_id, shot.id), `${JSON.stringify(shot, null, 2)}\n`, 'utf8')
}

export async function replaceShots(projectId: string, inputs: Array<Partial<Shot> & Pick<Shot, 'description' | 'prompt'>>) {
  const project = await readProject(projectId)
  const oldShotIds = [...project.shot_order]
  const timestamp = nowIso()
  const shotIds: string[] = []
  for (const [index, input] of inputs.entries()) {
    const shot: Shot = {
      id: `shot_${nanoid(10)}`,
      project_id: projectId,
      shot_code: input.shot_code || String((index + 1) * 10).padStart(4, '0'),
      scene: input.scene ?? '',
      script_text: input.script_text ?? '',
      description: input.description,
      prompt: input.prompt,
      asset_mentions: input.asset_mentions ?? [],
      director_note: input.director_note ?? '',
      review_status: input.review_status ?? 'todo',
      versions: [],
      approved_versions: [],
      created_at: timestamp,
      updated_at: timestamp,
      // 动画增强字段（从 AnalyzedShot 传入）
      shot_type: (input as Record<string, unknown>).shot_type as string | undefined,
      camera_angle: (input as Record<string, unknown>).camera_angle as string | undefined,
      emotion_tag: (input as Record<string, unknown>).emotion_tag as string | undefined,
      comedy_amplify: (input as Record<string, unknown>).comedy_amplify as boolean | undefined,
      beat_id: (input as Record<string, unknown>).beat_id as number | undefined,
      tier: (input as Record<string, unknown>).tier as 'S' | 'A' | 'B' | 'C' | undefined,
    }
    shotIds.push(shot.id)
    await writeShot(shot)
  }
  project.shot_order = shotIds
  project.updated_at = timestamp
  await writeProject(project)
  for (const oldShotId of oldShotIds) {
    if (!shotIds.includes(oldShotId)) {
      await fs.rm(shotDir(projectId, oldShotId), { recursive: true, force: true })
    }
  }
}

export async function createShot(projectId: string, input: Partial<Shot> = {}, afterShotId?: string | null): Promise<Shot> {
  const project = await readProject(projectId)
  const timestamp = nowIso()
  const shot: Shot = {
    id: `shot_${nanoid(10)}`,
    project_id: projectId,
    shot_code: input.shot_code || String((project.shot_order.length + 1) * 10).padStart(4, '0'),
    scene: input.scene ?? '',
    script_text: input.script_text ?? '',
    description: input.description ?? '',
    prompt: input.prompt ?? '',
    asset_mentions: input.asset_mentions ?? [],
    director_note: input.director_note ?? '',
    review_status: input.review_status ?? 'todo',
    versions: [],
    approved_versions: [],
    created_at: timestamp,
    updated_at: timestamp,
  }
  await writeShot(shot)
  const insertAt = afterShotId ? project.shot_order.indexOf(afterShotId) + 1 : project.shot_order.length
  project.shot_order.splice(insertAt > 0 ? insertAt : project.shot_order.length, 0, shot.id)
  project.updated_at = timestamp
  await writeProject(project)
  return shot
}

export async function updateShot(projectId: string, shotId: string, patch: Partial<Shot>): Promise<Shot> {
  const shot = await readShot(projectId, shotId)
  const updated: Shot = {
    ...shot,
    ...patch,
    id: shot.id,
    project_id: shot.project_id,
    versions: patch.versions ?? shot.versions,
    updated_at: nowIso(),
  }
  await writeShot(updated)
  const project = await readProject(projectId)
  project.updated_at = updated.updated_at
  await writeProject(project)
  return updated
}

export async function deleteShot(projectId: string, shotId: string) {
  const project = await readProject(projectId)
  project.shot_order = project.shot_order.filter((id) => id !== shotId)
  project.updated_at = nowIso()
  await writeProject(project)
  await fs.rm(shotDir(projectId, shotId), { recursive: true, force: true })
}

export async function reorderShots(projectId: string, shotOrder: string[]) {
  const project = await readProject(projectId)
  const known = new Set(project.shot_order)
  if (shotOrder.length !== project.shot_order.length || shotOrder.some((id) => !known.has(id))) {
    throw new Error('INVALID_SHOT_ORDER')
  }
  project.shot_order = shotOrder
  project.updated_at = nowIso()
  await writeProject(project)
  return project
}

export async function saveShotVersion(projectId: string, shotId: string, input: {
  buffer: Buffer
  originalName: string
  uploadedBy: string
  note?: string
}): Promise<Shot> {
  const shot = await readShot(projectId, shotId)
  const nextVersion = shot.versions.length > 0 ? Math.max(...shot.versions.map((item) => item.version)) + 1 : 1
  const ext = path.extname(input.originalName).toLowerCase() || '.png'
  const base = safeName(path.basename(input.originalName, ext), 'upload')
  const filename = `v${String(nextVersion).padStart(3, '0')}_${base}${ext}`
  const versionDir = path.join(shotDir(projectId, shotId), 'versions')
  await fs.mkdir(versionDir, { recursive: true })
  await fs.writeFile(path.join(versionDir, filename), input.buffer)
  const version: ShotVersion = {
    version: nextVersion,
    filename,
    original_name: input.originalName,
    uploaded_by: input.uploadedBy,
    uploaded_at: nowIso(),
    note: input.note,
  }
  shot.versions.push(version)
  shot.review_status = 'submitted'
  shot.updated_at = nowIso()
  await writeShot(shot)
  const project = await readProject(projectId)
  project.updated_at = shot.updated_at
  await writeProject(project)
  return shot
}

export async function deleteShotVersion(projectId: string, shotId: string, version: number): Promise<Shot> {
  const shot = await readShot(projectId, shotId)
  const target = shot.versions.find((item) => item.version === version)
  if (!target) throw new Error('VERSION_NOT_FOUND')
  await fs.rm(path.join(shotDir(projectId, shotId), 'versions', target.filename), { force: true })
  shot.versions = shot.versions.filter((item) => item.version !== version)
  shot.approved_versions = (shot.approved_versions ?? []).filter((item) => item !== version)
  if (!shot.versions.length) {
    shot.review_status = 'todo'
  }
  if (shot.approved_version === version) {
    shot.approved_version = undefined
  }
  if (shot.versions.length && !(shot.approved_versions?.length)) {
    shot.review_status = 'submitted'
  }
  shot.updated_at = nowIso()
  await writeShot(shot)
  const project = await readProject(projectId)
  project.updated_at = shot.updated_at
  await writeProject(project)
  return shot
}

export function resolveVersionPath(projectId: string, shotId: string, filename: string) {
  const safeFile = path.basename(filename)
  return path.join(shotDir(projectId, shotId), 'versions', safeFile)
}
