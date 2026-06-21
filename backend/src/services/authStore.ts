import type { FastifyReply, FastifyRequest } from 'fastify'
import fs from 'fs'
import path from 'path'
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'crypto'
import { nanoid } from 'nanoid'
import type { User, UserRole } from '../types.js'
import { config } from '../config.js'

interface StoredUser extends User {
  password_hash: string
  password_salt: string
  password?: string
}

const defaultUsers = [
  { id: 'user_admin', username: 'admin', password: 'admin123', name: '管理员', role: 'admin' as const },
  { id: 'user_director', username: 'director', password: 'director123', name: '导演', role: 'director' as const },
  { id: 'user_artist', username: 'artist', password: 'artist123', name: '制作人员', role: 'artist' as const },
]

const sessions = new Map<string, User>()
let usersCache: StoredUser[] | null = null

function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const hash = pbkdf2Sync(password, salt, 120_000, 32, 'sha256').toString('hex')
  return { password_hash: hash, password_salt: salt }
}

function verifyPassword(password: string, user: StoredUser) {
  if (user.password) return user.password === password
  const expected = Buffer.from(user.password_hash, 'hex')
  const actual = Buffer.from(hashPassword(password, user.password_salt).password_hash, 'hex')
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function writeDefaultUsersFile() {
  const users = defaultUsers.map((user) => ({
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    ...hashPassword(user.password),
  }))
  fs.mkdirSync(path.dirname(config.usersFile), { recursive: true })
  fs.writeFileSync(config.usersFile, `${JSON.stringify({ users }, null, 2)}\n`, 'utf8')
  return users
}

export function loadUsers() {
  if (usersCache) return usersCache
  if (!fs.existsSync(config.usersFile)) {
    usersCache = writeDefaultUsersFile()
    return usersCache
  }

  const raw = JSON.parse(fs.readFileSync(config.usersFile, 'utf8')) as { users?: StoredUser[] }
  usersCache = Array.isArray(raw.users) ? raw.users : writeDefaultUsersFile()

  // 兼容旧格式：如果用户手工写了明文 password，启动时自动转成哈希，避免长期明文保存。
  const migrated = usersCache.some((user) => user.password)
  if (migrated) {
    usersCache = usersCache.map((user) => {
      if (!user.password) return user
      const { password, ...safeUser } = user
      return { ...safeUser, ...hashPassword(password) }
    })
    fs.writeFileSync(config.usersFile, `${JSON.stringify({ users: usersCache }, null, 2)}\n`, 'utf8')
  }

  return usersCache
}

export function publicUser(user: StoredUser): User {
  return { id: user.id, username: user.username, name: user.name, role: user.role }
}

export function login(username: string, password: string) {
  const user = loadUsers().find((item) => item.username === username && verifyPassword(password, item))
  if (!user) return null
  const token = `sess_${nanoid(32)}`
  const safe = publicUser(user)
  sessions.set(token, safe)
  return { token, user: safe }
}

export function getUserByToken(token?: string): User | null {
  if (config.authDevBypass) return publicUser(loadUsers()[0])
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
