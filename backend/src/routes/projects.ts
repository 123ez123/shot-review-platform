import type { FastifyInstance } from 'fastify'
import { analyzeScriptPipeline } from '../services/scriptAnalyzer.js'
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

  fastify.patch<{ Params: { id: string }; Body: { script?: string; title?: string } }>(
    '/projects/:id/script',
    async (request, reply) => {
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
    }
  )

  // 四阶段流水线接口（返回 review + beats 元数据）
  fastify.post<{ Params: { id: string }; Body: { script?: string } }>(
    '/projects/:id/analyze-script',
    async (request, reply) => {
      if (!requireRole(request, reply, ['admin'])) return reply
      const script = request.body.script?.trim()
      if (!script) return reply.code(400).send({ error: 'INVALID_INPUT', message: '剧本不能为空' })
      try {
        const project = await readProject(request.params.id)
        project.script = script
        project.updated_at = new Date().toISOString()
        await writeProject(project)

        const { shots, review, beats } = await analyzeScriptPipeline(script)

        await replaceShots(
          request.params.id,
          shots.map((shot) => ({
            shot_code: shot.shot_code,
            scene: shot.scene,
            script_text: shot.script_text,
            description: shot.description,
            prompt: shot.prompt,
            asset_mentions: shot.asset_mentions,
            shot_type: shot.shot_type,
            camera_angle: shot.camera_angle,
            emotion_tag: shot.emotion_tag,
            comedy_amplify: shot.comedy_amplify,
            beat_id: shot.beat_id,
            tier: shot.tier,
          }))
        )

        const detail = await readProjectDetail(request.params.id)
        return {
          ...detail,
          review_result: review ?? undefined,
          beats: beats?.beats ?? undefined,
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '拆分失败'
        return reply.code(500).send({ error: 'ANALYZE_FAILED', message })
      }
    }
  )

  // SSE 流式进度端点：POST /projects/:id/analyze-script-stream
  fastify.post<{ Params: { id: string }; Body: { script?: string } }>(
    '/projects/:id/analyze-script-stream',
    async (request, reply) => {
      if (!requireRole(request, reply, ['admin'])) return reply

      const script = request.body.script?.trim()
      if (!script) return reply.code(400).send({ error: 'INVALID_INPUT', message: '剧本不能为空' })

      // 切换到 SSE 模式
      const raw = reply.raw
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })

      let aborted = false
      const ABORT_ERROR = Symbol('SSE_ABORT')

      const onClose = () => { aborted = true }
      raw.on('close', onClose)

      const send = (type: string, data: unknown) => {
        if (aborted) return
        raw.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
      }

      try {
        const project = await readProject(request.params.id)
        project.script = script
        project.updated_at = new Date().toISOString()
        await writeProject(project)

        const { shots, review, beats } = await analyzeScriptPipeline(script, (phase, detail) => {
          if (aborted) throw ABORT_ERROR as unknown as Error
          send('progress', { phase, detail })
        })

        await replaceShots(
          request.params.id,
          shots.map((shot) => ({
            shot_code: shot.shot_code,
            scene: shot.scene,
            script_text: shot.script_text,
            description: shot.description,
            prompt: shot.prompt,
            asset_mentions: shot.asset_mentions,
            shot_type: shot.shot_type,
            camera_angle: shot.camera_angle,
            emotion_tag: shot.emotion_tag,
            comedy_amplify: shot.comedy_amplify,
            beat_id: shot.beat_id,
            tier: shot.tier,
          }))
        )

        const detailResult = await readProjectDetail(request.params.id)
        send('done', {
          ...detailResult,
          review_result: review ?? undefined,
          beats: beats?.beats ?? undefined,
        })
      } catch (err) {
        if ((err as unknown) === ABORT_ERROR) return
        const message = err instanceof Error ? err.message : '拆分失败'
        send('error', { message })
      } finally {
        raw.off('close', onClose)
        raw.end()
      }
    }
  )
}
