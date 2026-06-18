import type { FastifyInstance } from 'fastify'
import { currentUser, login } from '../services/authStore.js'

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: { username?: string; password?: string } }>('/auth/login', async (request, reply) => {
    const result = login(request.body.username ?? '', request.body.password ?? '')
    if (!result) {
      return reply.code(401).send({ error: 'INVALID_LOGIN', message: '用户名或密码不正确' })
    }
    return result
  })

  fastify.get('/auth/me', async (request, reply) => {
    const user = currentUser(request)
    if (!user) return reply.code(401).send({ error: 'UNAUTHORIZED', message: '请先登录' })
    return { user }
  })
}
