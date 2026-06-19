import type { FastifyReply, FastifyRequest } from 'fastify'
import { nanoid } from 'nanoid'
import type { User, UserRole } from '../types.js'
import { config } from '../config.js'

interface StoredUser extends User {
  password: string
}

const users: StoredUser[] = [
  { id: 'user_admin', username: 'admin', password: 'admin123', name: '管理员', role: 'admin' },
  { id: 'user_director', username: 'director', password: 'director123', name: '导演', role: 'director' },
  { id: 'user_artist', username: 'artist', password: 'artist123', name: '制作人员', role: 'artist' },
]

const sessions = new Map<string, User>()

export function publicUser(user: StoredUser): User {
  return { id: user.id, username: user.username, name: user.name, role: user.role }
}

export function login(username: string, password: string) {
  const user = users.find((item) => item.username === username && item.password === password)
  if (!user) return null
  const token = `sess_${nanoid(32)}`
  const safe = publicUser(user)
  sessions.set(token, safe)
  return { token, user: safe }
}

export function getUserByToken(token?: string): User | null {
  if (config.authDevBypass) return publicUser(users[0])
  if (!token) return null
  return sessions.get(token) ?? null
}

export function currentUser(request: FastifyRequest): User | null {
  const header = request.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined
  return getUserByToken(token)
}

export function requireUser(request: FastifyRequest, reply: FastifyReply): User | null {
  const user = currentUser(request)
  if (!user) {
    reply.code(401).send({ error: 'UNAUTHORIZED', message: '请先登录' })
    return null
  }
  return user
}

export function requireRole(request: FastifyRequest, reply: FastifyReply, roles: UserRole[]): User | null {
  const user = requireUser(request, reply)
  if (!user) return null
  if (!roles.includes(user.role)) {
    reply.code(403).send({ error: 'FORBIDDEN', message: '当前账号没有权限执行这个操作' })
    return null
  }
  return user
}
