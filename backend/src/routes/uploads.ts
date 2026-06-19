import type { FastifyInstance } from 'fastify'
import path from 'path'
import { requireRole } from '../services/authStore.js'
import { deleteShotVersion, saveShotVersion } from '../services/fileStore.js'

const allowedImageExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])

export async function uploadsRoutes(fastify: FastifyInstance) {
  fastify.post<{ Params: { id: string; shotId: string } }>('/projects/:id/shots/:shotId/upload', async (request, reply) => {
    const user = requireRole(request, reply, ['admin', 'artist'])
    if (!user) return reply
    const part = await request.file()
    if (!part) return reply.code(400).send({ error: 'NO_FILE', message: '没有找到上传图片' })
    if (!part.mimetype.startsWith('image/')) {
      return reply.code(400).send({ error: 'INVALID_FILE', message: '只能上传图片文件' })
    }
    const ext = path.extname(part.filename || '').toLowerCase()
    if (!allowedImageExts.has(ext)) {
      return reply.code(400).send({ error: 'INVALID_FILE', message: '只支持 png / jpg / jpeg / webp / gif 图片' })
    }
    const chunks: Buffer[] = []
    for await (const chunk of part.file) chunks.push(chunk)
    try {
      return await saveShotVersion(request.params.id, request.params.shotId, {
        buffer: Buffer.concat(chunks),
        originalName: part.filename || 'upload.png',
        uploadedBy: user.name,
      })
    } catch {
      return reply.code(404).send({ error: 'NOT_FOUND', message: '镜头不存在' })
    }
  })

  fastify.delete<{ Params: { id: string; shotId: string; version: string } }>(
    '/projects/:id/shots/:shotId/versions/:version',
    async (request, reply) => {
      if (!requireRole(request, reply, ['admin', 'director', 'artist'])) return reply
      const version = Number(request.params.version)
      if (!Number.isInteger(version) || version <= 0) {
        return reply.code(400).send({ error: 'INVALID_VERSION', message: '版本号不正确' })
      }
      try {
        return await deleteShotVersion(request.params.id, request.params.shotId, version)
      } catch {
        return reply.code(404).send({ error: 'NOT_FOUND', message: '图片版本不存在' })
      }
    }
  )
}
