import type { FastifyInstance } from 'fastify'
import { requireRole, requireUser } from '../services/authStore.js'
import { readScriptAnalyzePrompt, writeScriptAnalyzePrompt } from '../services/promptSettings.js'

export async function settingsRoutes(fastify: FastifyInstance) {
  fastify.get('/settings/script-analyze-prompt', async (request, reply) => {
    if (!requireUser(request, reply)) return reply
    return { prompt: await readScriptAnalyzePrompt() }
  })

  fastify.patch<{ Body: { prompt?: string } }>('/settings/script-analyze-prompt', async (request, reply) => {
    if (!requireRole(request, reply, ['admin'])) return reply
    return { prompt: await writeScriptAnalyzePrompt(request.body.prompt ?? '') }
  })
}
