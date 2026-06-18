import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import { config } from './config.js'
import { ensureDataDirs } from './services/fileStore.js'
import { authRoutes } from './routes/auth.js'
import { projectsRoutes } from './routes/projects.js'
import { shotsRoutes } from './routes/shots.js'
import { uploadsRoutes } from './routes/uploads.js'
import { mediaRoutes } from './routes/media.js'
import { settingsRoutes } from './routes/settings.js'

const fastify = Fastify({
  logger: {
    transport: {
      target: 'pino-pretty',
      options: { translateTime: 'SYS:standard', ignore: 'pid,hostname' },
    },
  },
})

await ensureDataDirs()

await fastify.register(cors, {
  origin: true,
  credentials: true,
})
await fastify.register(multipart, {
  limits: { fileSize: 50 * 1024 * 1024 },
})

fastify.get('/health', async () => ({ ok: true }))

await fastify.register(authRoutes, { prefix: '/api' })
await fastify.register(projectsRoutes, { prefix: '/api' })
await fastify.register(shotsRoutes, { prefix: '/api' })
await fastify.register(uploadsRoutes, { prefix: '/api' })
await fastify.register(settingsRoutes, { prefix: '/api' })
await fastify.register(mediaRoutes)

await fastify.listen({ port: config.port, host: config.host })
