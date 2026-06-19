import { createReadStream } from 'fs'
import fs from 'fs/promises'
import path from 'path'
import type { FastifyInstance } from 'fastify'
import { resolveVersionPath } from '../services/fileStore.js'
import { getUserByToken } from '../services/authStore.js'

function mimeFromExt(filename: string) {
  const ext = path.extname(filename).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.gif') return 'image/gif'
  if (ext === '.svg') return 'image/svg+xml'
  return 'image/png'
}

export async function mediaRoutes(fastify: FastifyInstance) {
  fastify.get<{ Params: { id: string; shotId: string; filename: string }; Querystring: { token?: string } }>(
    '/media/projects/:id/shots/:shotId/:filename',
    async (request, reply) => {
      const header = request.headers.authorization
      const bearer = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined
      if (!getUserByToken(bearer || request.query.token)) {
        return reply.code(401).send({ error: 'UNAUTHORIZED', message: '请先登录' })
      }
      try {
        const filePath = resolveVersionPath(request.params.id, request.params.shotId, request.params.filename)
        await fs.access(filePath)
        return reply
          .type(mimeFromExt(filePath))
          .header('Content-Disposition', `inline; filename="${path.basename(filePath)}"`)
          .send(createReadStream(filePath))
      } catch {
        return reply.code(404).send({ error: 'NOT_FOUND', message: '图片不存在' })
      }
    }
  )
}
