import type { FastifyInstance } from 'fastify'
import { analyzeScript } from '../services/scriptAnalyzer.js'
import { requireRole, requireUser } from '../services/authStore.js'
import {
  createProject,
  deleteProject,
  listProjects,
  readProject,
  readProjectDetail,
  replaceShots,
  writeProject,
} from '../services/fileStore.js'

export async function projectsRoutes(fastify: FastifyInstance) {
  fastify.get('/projects', async (request, reply) => {
    if (!requireUser(request, reply)) return reply
    return listProjects()
  })

  fastify.post<{ Body: { title?: string } }>('/projects', async (request, reply) => {
    if (!requireRole(request, reply, ['admin'])) return reply
    const title = request.body.title?.trim()
    if (!title) return reply.code(400).send({ error: 'INVALID_INPUT', message: '项目名称不能为空' })
    return reply.code(201).send(await createProject(title))
  })

  fastify.get<{ Params: { id: string } }>('/projects/:id', async (request, reply) => {
    if (!requireUser(request, reply)) return reply
    try {
      return await readProjectDetail(request.params.id)
    } catch {
      return reply.code(404).send({ error: 'NOT_FOUND', message: '项目不存在' })
    }
  })

  fastify.delete<{ Params: { id: string } }>('/projects/:id', async (request, reply) => {
    if (!requireRole(request, reply, ['admin'])) return reply
    try {
      await deleteProject(request.params.id)
      return reply.code(204).send()
    } catch {
      return reply.code(404).send({ error: 'NOT_FOUND', message: '项目不存在' })
    }
  })

  fastify.patch<{ Params: { id: string }; Body: { script?: string; title?: string } }>('/projects/:id/script', async (request, reply) => {
    if (!requireRole(request, reply, ['admin'])) return reply
    try {
      const project = await readProject(request.params.id)
      if (request.body.title !== undefined) project.title = request.body.title.trim() || project.title
      if (request.body.script !== undefined) project.script = request.body.script
      project.updated_at = new Date().toISOString()
      await writeProject(project)
      return await readProjectDetail(request.params.id)
    } catch {
      return reply.code(404).send({ error: 'NOT_FOUND', message: '项目不存在' })
    }
  })

  fastify.post<{ Params: { id: string }; Body: { script?: string } }>('/projects/:id/analyze-script', async (request, reply) => {
    if (!requireRole(request, reply, ['admin'])) return reply
    const script = request.body.script?.trim()
    if (!script) return reply.code(400).send({ error: 'INVALID_INPUT', message: '剧本不能为空' })
    try {
      const project = await readProject(request.params.id)
      project.script = script
      project.updated_at = new Date().toISOString()
      await writeProject(project)
      const shots = await analyzeScript(script)
      await replaceShots(request.params.id, shots.map((shot) => ({
        shot_code: shot.shot_code,
        scene: shot.scene,
        script_text: shot.script_text,
        description: shot.description,
        prompt: shot.prompt,
        asset_mentions: shot.asset_mentions,
      })))
      return await readProjectDetail(request.params.id)
    } catch (err) {
      const message = err instanceof Error ? err.message : '拆分失败'
      return reply.code(500).send({ error: 'ANALYZE_FAILED', message })
    }
  })
}
