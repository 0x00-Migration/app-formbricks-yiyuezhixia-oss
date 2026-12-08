/**
 * Formbricks for Dopame OS.
 *
 * One app backend owns the whole stack:
 *   - PostgreSQL 17 (bundled, loopback port picked at start)
 *   - Redis 8 (bundled, loopback port picked at start)
 *   - Formbricks web, Next.js standalone (loopback port picked at start)
 *
 * The page only talks to this backend (same origin, `http://acde.local`).
 * The backend also serves a small operator panel and a few internal APIs that
 * make the five core tasks (and four added features) operable by an assistant
 * that reads accessible names instead of pixels.
 */
import {
  createServer as createHttpServer,
  request as httpRequest,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import { connect as netConnect } from 'node:net'
import { spawn, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  chmodSync,
  chownSync,
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { randomBytes } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const HERE = dirname(fileURLToPath(import.meta.url))
const RUNTIME = join(HERE, 'runtime')
const DATA = process.env.ACDE_APP_DATA || join(HERE, '.formbricks-data')
const CONFIG_FILE = join(DATA, 'config.json')
const INSTANCE_FILE = join(DATA, 'instance.json')
const IPC_SOCKET = join(DATA, 'sock', 'api.sock')
const PUBLIC_URL = (process.env.FORMBRICKS_PUBLIC_URL || 'http://acde.local').replace(/\/+$/, '')
const AUTH_URL = (process.env.FORMBRICKS_AUTH_URL || 'http://localhost').replace(/\/+$/, '')
const INTERNAL_PREFIX = '/__formbricks/'
const IS_WINDOWS = process.platform === 'win32'
const IS_ROOT = typeof process.getuid === 'function' && process.getuid() === 0
const NOBODY_UID = 65534
const NOBODY_GID = 65534
const LISTEN_PORT = Number(process.env.PORT) || 3000

type Json = any
type Phase = 'starting' | 'ready' | 'failed'
type Config = { authSecret: string; encryptionKey: string; cronSecret: string }

let phase: Phase = 'starting'
let lastError = ''
let starting: Promise<void> | null = null
let stopping = false
let databaseUrl = ''
let publicUrl = PUBLIC_URL
let config: Config = { authSecret: '', encryptionKey: '', cronSecret: '' }
let pool: any = null
let panelScript = ''
/** 第二个窗口不重复起栈，所有请求反代到这个已在跑的实例。 */
let sharedSocket = ''
let ipcServer: ReturnType<typeof createHttpServer> | null = null

const children: { postgres?: ChildProcess; redis?: ChildProcess; web?: ChildProcess } = {}
const ports = { postgres: 0, redis: 0, web: 0 }
const usedPorts = new Set<number>()
const CHILD_STDIO: ('ignore' | 'inherit')[] = ['ignore', 'inherit', 'inherit']

function log(message: string): void {
  const line = `[${new Date().toISOString()}] [formbricks] ${message}`
  process.stdout.write(`${line}\n`)
}

function loadConfig(): Config {
  mkdirSync(DATA, { recursive: true })
  let saved: Partial<Config> = {}
  try {
    saved = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as Partial<Config>
  } catch {
    saved = {}
  }
  let changed = false
  const next: Config = {
    authSecret: typeof saved.authSecret === 'string' ? saved.authSecret : '',
    encryptionKey: typeof saved.encryptionKey === 'string' ? saved.encryptionKey : '',
    cronSecret: typeof saved.cronSecret === 'string' ? saved.cronSecret : '',
  }
  if (!next.authSecret) {
    next.authSecret = randomBytes(32).toString('base64url')
    changed = true
  }
  if (!next.encryptionKey || next.encryptionKey.length !== 32) {
    next.encryptionKey = randomBytes(24).toString('base64url').slice(0, 32)
    changed = true
  }
  if (!next.cronSecret) {
    next.cronSecret = randomBytes(32).toString('base64url')
    changed = true
  }
  if (changed) saveConfig(next)
  return next
}

function saveConfig(value: Config): void {
  mkdirSync(DATA, { recursive: true })
  writeFileSync(CONFIG_FILE, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
}

function childEnv(extra: Record<string, string>): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue
    if (key === 'BUN_OPTIONS' || key === 'NODE_OPTIONS') continue
    if (key.startsWith('ACDE_APP_') && key !== 'ACDE_APP_DATA') continue
    env[key] = value
  }
  return { ...env, ...extra }
}

function logFile(name: string): { path: string; message: string } {
  return { path: join(DATA, `${name}.log`), message: `log: ${join(DATA, `${name}.log`)}` }
}

function spawnLogged(
  name: string,
  command: string,
  args: string[],
  options: { cwd?: string; env: Record<string, string>; uid?: number; gid?: number },
): ChildProcess {
  const file = logFile(name)
  mkdirSync(DATA, { recursive: true })
  const fd = openSync(file.path, 'a')
  try {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      uid: options.uid,
      gid: options.gid,
      stdio: ['ignore', fd, fd],
    })
    child.once('exit', (code, signal) => {
      if (!stopping) log(`${name} exited (${code ?? signal ?? 'unknown'})`)
    })
    return child
  } finally {
    closeSync(fd)
  }
}

function tailLog(name: string, lines = 30): string {
  try {
    const text = readFileSync(logFile(name).path, 'utf8')
    return text.trim().split(/\r?\n/).slice(-lines).join('\n')
  } catch {
    return ''
  }
}

function restrictTree(path: string): void {
  try {
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      chmodSync(path, 0o700)
      for (const entry of readdirSync(path)) restrictTree(join(path, entry))
    } else {
      chmodSync(path, 0o600)
    }
  } catch {
    // Windows has no POSIX mode bits; the package is built for Linux.
  }
}

function chownTree(path: string, uid: number, gid: number): void {
  try {
    const stat = lstatSync(path)
    chownSync(path, uid, gid)
    if (stat.isDirectory()) {
      for (const entry of readdirSync(path)) chownTree(join(path, entry), uid, gid)
    }
  } catch {
    // Running as a normal user: nothing to change.
  }
}

function ensurePgData(): string {
  const pgdata = join(DATA, 'pgdata')
  if (existsSync(join(pgdata, 'PG_VERSION'))) return pgdata
  const template = join(RUNTIME, 'postgres', 'pgdata-template')
  if (!existsSync(join(template, 'PG_VERSION'))) {
    throw new Error(`找不到随包 PostgreSQL 模板：${template}`)
  }
  mkdirSync(DATA, { recursive: true })
  const staging = `${pgdata}.new-${process.pid}`
  rmSync(staging, { recursive: true, force: true })
  log(`copying PostgreSQL template to ${pgdata}`)
  cpSync(template, staging, { recursive: true, force: true })
  rmSync(join(staging, 'postmaster.pid'), { force: true })
  restrictTree(staging)
  try {
    chmodSync(DATA, 0o755)
  } catch {
    // Windows
  }
  if (IS_ROOT) {
    chmodSync(staging, 0o700)
    chownTree(staging, NOBODY_UID, NOBODY_GID)
  }
  renameSync(staging, pgdata)
  return pgdata
}

// The template comes from git, which keeps no empty folders: put back the ones PostgreSQL 17 needs that initdb
// leaves empty (pg_notify, pg_tblspc, …). Without them postgres stops at once ("could not open directory").
const PG_EMPTY_DIRS = [
  'pg_commit_ts', 'pg_dynshmem', 'pg_notify', 'pg_replslot', 'pg_serial', 'pg_snapshots', 'pg_stat_tmp',
  'pg_tblspc', 'pg_twophase', 'pg_logical/mappings', 'pg_logical/snapshots', 'pg_wal/archive_status',
  'pg_wal/summaries',
]

// Debian's postgres reads time zones from /usr/share/zoneinfo. Hosts without that folder (NixOS, Dopame OS) make
// the template's 'Etc/UTC' an invalid value, and postgres refuses the whole postgresql.conf ("contains errors").
// 'GMT' is built into postgres and is the same zone; hosts that have the folder keep 'Etc/UTC'.
function pinPgTimezone(pgdata: string): void {
  if (existsSync('/usr/share/zoneinfo')) return
  const conf = join(pgdata, 'postgresql.conf')
  const text = readFileSync(conf, 'utf8')
  const pinned = text.replace(/^(\s*(?:log_)?timezone\s*=\s*)'Etc\/UTC'/gm, "$1'GMT'")
  if (pinned !== text) writeFileSync(conf, pinned)
}

function ensurePgDirs(pgdata: string): void {
  for (const dir of PG_EMPTY_DIRS) {
    const path = join(pgdata, dir)
    if (existsSync(path)) continue
    mkdirSync(path, { recursive: true, mode: 0o700 })
    if (IS_ROOT) chownTree(path, NOBODY_UID, NOBODY_GID)
  }
}

function probeTcp(host: string, port: number, timeoutMs = 1500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = netConnect({ host, port })
    let settled = false
    const done = (ok: boolean): void => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(timeoutMs, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

type InstanceInfo = { pid: number; socket: string }

function probeUnix(path: string, timeoutMs = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = netConnect({ path })
    let settled = false
    const done = (ok: boolean): void => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(timeoutMs, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

function readInstance(): InstanceInfo | null {
  try {
    const info = JSON.parse(readFileSync(INSTANCE_FILE, 'utf8')) as InstanceInfo
    if (Number.isInteger(info?.pid) && typeof info?.socket === 'string') return info
  } catch {
    // no instance file yet
  }
  return null
}

function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function writeInstance(): void {
  mkdirSync(DATA, { recursive: true })
  writeFileSync(INSTANCE_FILE, `${JSON.stringify({ pid: process.pid, socket: IPC_SOCKET }, null, 2)}\n`)
}

function clearInstance(): void {
  try {
    if (readInstance()?.pid === process.pid) unlinkSync(INSTANCE_FILE)
  } catch {
    // already gone
  }
}

/**
 * 已有窗口在跑就接到它：acde 的 3000 是虚拟端口，实例之间只能用共享目录里的
 * Unix socket 通信。接上后第二个窗口不再起 PostgreSQL/Redis/Next。
 */
async function attachToRunning(): Promise<boolean> {
  const info = readInstance()
  if (!info || !pidAlive(info.pid)) return false
  if (!(await probeUnix(info.socket))) return false
  sharedSocket = info.socket
  log(`attached to running instance (pid ${info.pid}) over ${info.socket}`)
  return true
}

async function freePort(used: Set<number>): Promise<number> {
  for (;;) {
    const port = 20000 + Math.floor(Math.random() * 10000)
    if (used.has(port)) continue
    if (await probeTcp('127.0.0.1', port, 250)) continue
    used.add(port)
    return port
  }
}

async function waitTcp(port: number, timeoutMs: number, child?: ChildProcess): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error(`子进程在端口 ${port} 就绪前退出（${child.exitCode}）\n${tailLog('postgres')}`)
    }
    if (await probeTcp('127.0.0.1', port, 700)) return
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`127.0.0.1:${port} 在 ${timeoutMs}ms 内没有就绪`)
}

function httpStatus(port: number, path: string, timeoutMs = 2500): Promise<number> {
  return new Promise((resolve) => {
    const req = httpRequest(
      { host: '127.0.0.1', port, path, method: 'GET', headers: { connection: 'close' }, timeout: timeoutMs },
      (res) => {
        res.resume()
        resolve(res.statusCode || 0)
      },
    )
    req.on('timeout', () => {
      req.destroy()
      resolve(0)
    })
    req.on('error', () => resolve(0))
    req.end()
  })
}

async function waitHttp(port: number, path: string, timeoutMs: number, child?: ChildProcess): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error(`Web 子进程在 ${path} 就绪前退出（${child.exitCode}）\n${tailLog('web')}`)
    }
    const status = await httpStatus(port, path)
    if (status >= 200 && status < 500) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`${path} 在 ${timeoutMs}ms 内没有就绪\n${tailLog('web')}`)
}

function bundledBun(): string | null {
  const direct = join(RUNTIME, 'bun', 'bun')
  if (existsSync(direct)) {
    try {
      chmodSync(direct, 0o755)
    } catch {
      // packaged read-only: the build already made it executable
    }
    return direct
  }
  const packed = join(RUNTIME, 'bun', 'bun.gz')
  if (!existsSync(packed)) return null
  const cached = join(DATA, 'bin', 'bun')
  const stamp = join(DATA, 'bin', 'bun.gz.size')
  const packedSize = String(statSync(packed).size)
  let cachedSize = ''
  try {
    cachedSize = readFileSync(stamp, 'utf8').trim()
  } catch {
    cachedSize = ''
  }
  try {
    if (!existsSync(cached) || cachedSize !== packedSize) {
      mkdirSync(dirname(cached), { recursive: true })
      log(`unpacking bundled bun (${packedSize} bytes)`)
      writeFileSync(cached, gunzipSync(readFileSync(packed)), { mode: 0o755 })
      writeFileSync(stamp, packedSize)
    }
    chmodSync(cached, 0o755)
    return cached
  } catch (error) {
    lastError = `无法解压随包 Bun：${error instanceof Error ? error.message : String(error)}`
    log(lastError)
    return null
  }
}

function childRuntime(): string {
  if (!IS_WINDOWS) return bundledBun() ?? 'bun'
  const which = typeof Bun !== 'undefined' ? Bun.which('bun') : null
  if (which) return which
  const local = join(process.env.USERPROFILE || '', '.bun', 'bin', 'bun.exe')
  if (existsSync(local)) return local
  return process.execPath
}

// 上一次的 PostgreSQL 随沙箱一起被结束时（关闭或重装 APP 时可能来不及正常退出），postmaster.pid 会留在数据目录里。
// 新沙箱里的 PID 从头编号，锁里记的 PID 常常正好是别的进程，postgres 就以为还有实例在跑，报
// lock file "postmaster.pid" already exists 后拒绝启动。锁里记着那个实例的 Unix socket：连不上就说明它已经不在了。
async function clearStalePgLock(pgdata: string): Promise<void> {
  const lock = join(pgdata, 'postmaster.pid')
  let lines: string[]
  try {
    lines = readFileSync(lock, 'utf8').split('\n')
  } catch {
    return
  }
  const port = lines[3]?.trim()
  const socketDir = lines[4]?.trim()
  if (port && socketDir && (await probeUnix(join(socketDir, `.s.PGSQL.${port}`)))) return
  log(`removing stale ${lock} (pid ${lines[0]?.trim() || '?'}; nothing listens on its socket)`)
  rmSync(lock, { force: true })
}

function startPostgres(port: number): ChildProcess {
  const pgdata = ensurePgData()
  ensurePgDirs(pgdata)
  pinPgTimezone(pgdata)
  const socketDir = join(DATA, 'sock')
  mkdirSync(socketDir, { recursive: true })
  try {
    chmodSync(socketDir, 0o700)
  } catch {
    // Windows
  }
  if (IS_ROOT) chownTree(socketDir, NOBODY_UID, NOBODY_GID)

  const binDir = join(RUNTIME, 'postgres', 'usr', 'lib', 'postgresql', '17', 'bin')
  const binary = join(binDir, 'postgres')
  if (!existsSync(binary)) throw new Error(`找不到随包 PostgreSQL：${binary}`)
  try {
    chmodSync(binary, 0o755)
  } catch {
    // Windows
  }
  log(`starting PostgreSQL on 127.0.0.1:${port} (data ${pgdata})`)
  return spawnLogged('postgres', binary, [
    '-D',
    pgdata,
    '-k',
    socketDir,
    '-p',
    String(port),
    '-c',
    'listen_addresses=127.0.0.1',
    '-c',
    'jit=off',
  ], {
    cwd: DATA,
    env: childEnv({
      LD_LIBRARY_PATH: join(RUNTIME, 'postgres', 'libs'),
      PATH: `${binDir}:${process.env.PATH || ''}`,
    }),
    uid: IS_ROOT ? NOBODY_UID : undefined,
    gid: IS_ROOT ? NOBODY_GID : undefined,
  })
}

function startRedis(port: number): ChildProcess {
  const dir = join(RUNTIME, 'redis')
  const server = join(dir, 'redis-server')
  const loader = join(dir, 'ld-musl-x86_64.so.1')
  const redisData = join(DATA, 'redis')
  mkdirSync(redisData, { recursive: true })
  try {
    chmodSync(server, 0o755)
    chmodSync(loader, 0o755)
  } catch {
    // Windows
  }
  log(`starting Redis on 127.0.0.1:${port}`)
  return spawnLogged('redis', loader, [
    '--library-path',
    dir,
    server,
    '--port',
    String(port),
    '--bind',
    '127.0.0.1',
    '--protected-mode',
    'no',
    '--save',
    '',
    '--appendonly',
    'no',
    '--daemonize',
    'no',
    '--dir',
    redisData,
  ], {
    cwd: redisData,
    env: childEnv({}),
  })
}

function startWeb(port: number, dbUrl: string, redisUrl: string): ChildProcess {
  const webDir = join(RUNTIME, 'web', 'apps', 'web')
  const entry = join(webDir, 'server.js')
  if (!existsSync(entry)) throw new Error(`找不到 Next standalone 入口：${entry}`)
  const runtime = childRuntime()
  log(`starting Formbricks web on 127.0.0.1:${port} with ${runtime}`)
  return spawnLogged('web', runtime, [entry], {
    cwd: webDir,
    env: childEnv({
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      DATABASE_URL: dbUrl,
      REDIS_URL: redisUrl,
      WEBAPP_URL: publicUrl,
      NEXTAUTH_URL: publicUrl,
      BETTER_AUTH_URL: AUTH_URL,
      NEXTAUTH_SECRET: config.authSecret,
      BETTER_AUTH_SECRET: config.authSecret,
      ENCRYPTION_KEY: config.encryptionKey,
      CRON_SECRET: config.cronSecret,
      HUB_API_URL: 'http://127.0.0.1:9',
      HUB_API_KEY: 'local-placeholder',
      CUBEJS_API_URL: 'http://127.0.0.1:9',
      CUBEJS_API_SECRET: 'local-placeholder',
      EMAIL_VERIFICATION_DISABLED: '1',
      PASSWORD_HIBP_CHECK_DISABLED: '1',
    }),
  })
}

async function stopStack(): Promise<void> {
  stopping = true
  const list = [children.web, children.redis, children.postgres].filter(Boolean) as ChildProcess[]
  children.web = undefined
  children.redis = undefined
  children.postgres = undefined
  await Promise.all(
    list.map(
      (child) =>
        new Promise<void>((resolve) => {
          if (child.exitCode !== null) return resolve()
          const timer = setTimeout(() => {
            try {
              child.kill('SIGKILL')
            } catch {
              // already gone
            }
            resolve()
          }, 5000)
          child.once('exit', () => {
            clearTimeout(timer)
            resolve()
          })
          try {
            child.kill('SIGTERM')
          } catch {
            clearTimeout(timer)
            resolve()
          }
        }),
    ),
  )
  stopping = false
}

async function startStack(): Promise<void> {
  await stopStack()
  usedPorts.clear()
  const externalDb = process.env.FORMBRICKS_DATABASE_URL
  const externalRedis = process.env.FORMBRICKS_REDIS_URL

  if (!externalDb && IS_WINDOWS) {
    throw new Error('Windows 开发环境请设置 FORMBRICKS_DATABASE_URL 与 FORMBRICKS_REDIS_URL；Dopame OS 会自动启动随包服务。')
  }

  if (externalDb) {
    databaseUrl = externalDb
    log('using external PostgreSQL')
  } else {
    ports.postgres = await freePort(usedPorts)
    await clearStalePgLock(join(DATA, 'pgdata'))
    children.postgres = startPostgres(ports.postgres)
    await waitTcp(ports.postgres, 90000, children.postgres)
    databaseUrl = `postgresql://formbricks@127.0.0.1:${ports.postgres}/formbricks?schema=public`
    log('PostgreSQL ready')
  }

  let redisUrl = ''
  if (externalRedis) {
    redisUrl = externalRedis
    log('using external Redis')
  } else {
    ports.redis = await freePort(usedPorts)
    children.redis = startRedis(ports.redis)
    await waitTcp(ports.redis, 30000, children.redis)
    redisUrl = `redis://127.0.0.1:${ports.redis}`
    log('Redis ready')
  }

  let webError: unknown = null
  for (let attempt = 0; attempt < 3; attempt++) {
    ports.web = await freePort(usedPorts)
    children.web = startWeb(ports.web, databaseUrl, redisUrl)
    try {
      await waitHttp(ports.web, '/', 240000, children.web)
      webError = null
      break
    } catch (error) {
      webError = error
      log(`web did not come up on 127.0.0.1:${ports.web}; retrying`)
      children.web?.kill('SIGKILL')
      children.web = undefined
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
  if (webError) throw webError
  log('Formbricks ready')
}

function startIpc(): void {
  if (ipcServer) return
  try {
    mkdirSync(dirname(IPC_SOCKET), { recursive: true })
    try {
      if (existsSync(IPC_SOCKET)) unlinkSync(IPC_SOCKET)
    } catch {
      // stale socket
    }
    ipcServer = createHttpServer((req, res) => {
      void handleRequest(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('Formbricks ipc error')
      })
    })
    ipcServer.on('error', (error: Error) => log(`ipc socket error: ${error.message}`))
    ipcServer.listen(IPC_SOCKET, () => log(`ipc listening on ${IPC_SOCKET}`))
  } catch (error) {
    log(`ipc unavailable: ${error instanceof Error ? error.message : String(error)}`)
  }
}

async function ensureStack(): Promise<void> {
  if (starting) return starting
  if (phase === 'ready') return
  starting = (async () => {
    phase = 'starting'
    lastError = ''
    try {
      if (await attachToRunning()) {
        phase = 'ready'
        return
      }
      config = loadConfig()
      await startStack()
      startIpc()
      writeInstance()
      phase = 'ready'
    } catch (error) {
      phase = 'failed'
      lastError = error instanceof Error ? error.message : String(error)
      log(`启动失败：${lastError}`)
    } finally {
      starting = null
    }
  })()
  return starting
}

async function waitReady(maxMs = 300000): Promise<boolean> {
  const deadline = Date.now() + maxMs
  while (Date.now() < deadline) {
    if (phase === 'ready') return true
    if (phase === 'failed') return false
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return phase === 'ready'
}

function loadPg(): any {
  const require = createRequire(import.meta.url)
  const candidates = [
    join(RUNTIME, 'web', 'node_modules', 'pg', 'lib', 'index.js'),
    'pg',
  ]
  let last: unknown = null
  for (const candidate of candidates) {
    try {
      return require(candidate)
    } catch (error) {
      last = error
    }
  }
  throw last instanceof Error ? last : new Error('无法加载 pg')
}

function getPool(): any {
  if (pool) return pool
  const { Pool } = loadPg()
  pool = new Pool({ connectionString: databaseUrl, max: 10, idleTimeoutMillis: 30000 })
  pool.on('error', (error: Error) => log(`pg pool error: ${error.message}`))
  return pool
}

async function query(text: string, values: unknown[] = []): Promise<any[]> {
  const result = await getPool().query(text, values)
  return result.rows
}

function newId(): string {
  return randomBytes(12).toString('hex')
}

function textOf(value: any): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (typeof value === 'object') {
    if (typeof value.default === 'string') return value.default
    if (typeof value.en === 'string') return value.en
    const first = Object.values(value).find((entry) => typeof entry === 'string')
    if (typeof first === 'string') return first
  }
  return ''
}

function plainHeadline(value: any): string {
  return textOf(value).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

function questionsOf(survey: any): any[] {
  const blocks = Array.isArray(survey?.blocks) ? survey.blocks : []
  const out: any[] = []
  for (const block of blocks) {
    for (const element of Array.isArray(block?.elements) ? block.elements : []) out.push(element)
  }
  return out
}

function questionLabel(question: any, index: number): string {
  const headline = plainHeadline(question?.headline)
  return headline || `问题 ${index + 1}`
}

function csvEscape(value: unknown): string {
  const text = value == null ? '' : String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function safeFilename(value: string, fallback: string): string {
  const text = (value || fallback).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim()
  return text || fallback
}

async function firstWorkspace(): Promise<any | null> {
  const rows = await query(`SELECT id, name FROM "Workspace" ORDER BY created_at ASC LIMIT 1`)
  return rows[0] || null
}

async function firstUser(): Promise<any | null> {
  const rows = await query(`SELECT id FROM "User" ORDER BY created_at ASC LIMIT 1`)
  return rows[0] || null
}

async function latestSurvey(): Promise<any | null> {
  const rows = await query(
    `SELECT * FROM "Survey" WHERE "archivedAt" IS NULL ORDER BY created_at DESC LIMIT 1`,
  )
  return rows[0] || null
}

async function getSurvey(id?: string): Promise<any | null> {
  if (!id) return latestSurvey()
  const rows = await query(`SELECT * FROM "Survey" WHERE id = $1 LIMIT 1`, [id])
  return rows[0] || null
}

function makeWelcomeCard(): Json {
  return {
    enabled: false,
    headline: { default: '欢迎！' },
    subheader: { default: '感谢参与本次问卷。' },
    buttonLabel: { default: '开始' },
    timeToFinish: false,
    showResponseCount: false,
  }
}

function makeDemoQuestions(): Json[] {
  return [
    {
      id: newId(),
      type: 'openText',
      headline: { default: '请留下你的建议' },
      required: false,
      charLimit: { enabled: false },
      inputType: 'text',
      placeholder: { default: '在此输入您的答案...' },
      insightsEnabled: false,
    },
    {
      id: newId(),
      type: 'multipleChoiceSingle',
      choices: [
        { id: newId(), label: { default: '内容质量' } },
        { id: newId(), label: { default: '使用体验' } },
      ],
      headline: { default: '你最喜欢的部分是什么？' },
      required: false,
      shuffleOption: 'none',
    },
    {
      id: newId(),
      type: 'rating',
      range: 5,
      scale: 'star',
      headline: { default: '整体满意度（1-5 分）' },
      required: false,
      lowerLabel: { default: '不好' },
      upperLabel: { default: '非常好' },
      isColorCodingEnabled: false,
    },
  ]
}

function makeDemoEnding(): Json {
  return {
    id: newId(),
    type: 'endScreen',
    headline: { default: '谢谢！' },
    subheader: { default: '我们已经收到你的反馈。' },
    buttonLabel: { default: '完成' },
  }
}

async function insertSurvey(options: {
  workspaceId: string
  createdBy?: string | null
  name: string
  questions?: Json[]
  welcomeCard?: Json
  endings?: Json[]
}): Promise<any> {
  const questions = options.questions || makeDemoQuestions()
  const block = {
    id: newId(),
    name: '第 1 块',
    elements: questions,
    buttonLabel: { default: '下一步' },
  }
  const endings = options.endings || [makeDemoEnding()]
  const id = newId()
  const welcomeCard = options.welcomeCard || makeWelcomeCard()
  await query(
    `INSERT INTO "Survey"
      (id, created_at, updated_at, name, type, "workspaceId", "createdBy", status,
       "welcomeCard", questions, blocks, endings, "hiddenFields", variables,
       "displayOption", "singleUse", recaptcha, metadata)
     VALUES
      ($1, now(), now(), $2, 'link', $3, $4, 'inProgress',
       $5::jsonb, '[]'::jsonb, ARRAY[$6::jsonb], ARRAY[$7::jsonb], $8::jsonb, '[]'::jsonb,
       'displayOnce', $9::jsonb, $10::jsonb, '{}'::jsonb)`,
    [
      id,
      options.name,
      options.workspaceId,
      options.createdBy || null,
      JSON.stringify(welcomeCard),
      JSON.stringify(block),
      JSON.stringify(endings[0]),
      JSON.stringify({ enabled: true, fieldIds: [] }),
      JSON.stringify({ enabled: false, isEncrypted: true }),
      JSON.stringify({ enabled: false, threshold: 0.1 }),
    ],
  )
  return { id, name: options.name, questions, endings, blocks: [block] }
}

function normalizeAnswer(question: any, value: any): any {
  if (value == null) return null
  if (question.type === 'multipleChoiceSingle') {
    const choices = Array.isArray(question.choices) ? question.choices : []
    const match = choices.find(
      (choice: any) => choice.id === value || textOf(choice.label) === String(value),
    )
    return match ? textOf(match.label) : String(value)
  }
  if (question.type === 'multipleChoiceMulti') {
    const list = Array.isArray(value) ? value : [value]
    const choices = Array.isArray(question.choices) ? question.choices : []
    return list.map((entry: any) => {
      const match = choices.find(
        (choice: any) => choice.id === entry || textOf(choice.label) === String(entry),
      )
      return match ? textOf(match.label) : String(entry)
    })
  }
  if (['rating', 'nps', 'csat', 'ces'].includes(question.type)) {
    const number = Number(value)
    return Number.isFinite(number) ? number : value
  }
  return String(value)
}

function answerEntries(answers: any): Array<{ key: string; value: any }> {
  if (Array.isArray(answers)) {
    return answers.map((entry, index) => {
      if (entry && typeof entry === 'object') {
        const key = entry.questionId || entry.id || entry.question || String(entry.index ?? index + 1)
        return { key: String(key), value: entry.value ?? entry.answer ?? entry.text ?? '' }
      }
      return { key: String(index + 1), value: entry }
    })
  }
  if (answers && typeof answers === 'object') {
    return Object.entries(answers).map(([key, value]) => ({ key, value }))
  }
  return []
}

async function insertResponse(survey: any, answers: any): Promise<any> {
  const questions = questionsOf(survey)
  const entries = answerEntries(answers)
  if (entries.length === 0) throw new Error('answers 不能为空：请按题目顺序传入 1、2、3 或题目 ID')
  const data: Record<string, any> = {}
  for (const entry of entries) {
    let question = questions.find((item: any) => item.id === entry.key)
    if (!question && /^\d+$/.test(entry.key)) question = questions[Number(entry.key) - 1]
    if (!question) {
      const label = plainHeadline(entry.key)
      question = questions.find((item: any) => plainHeadline(item.headline) === label)
    }
    if (!question) throw new Error(`找不到题目：${entry.key}`)
    data[question.id] = normalizeAnswer(question, entry.value)
  }
  const displayId = newId()
  await query(
    `INSERT INTO "Display" (id, created_at, updated_at, "surveyId") VALUES ($1, now(), now(), $2)`,
    [displayId, survey.id],
  )
  const responseId = newId()
  const ending = Array.isArray(survey.endings) && survey.endings.length ? survey.endings[0] : null
  await query(
    `INSERT INTO "Response"
      (id, created_at, updated_at, finished, "surveyId", "displayId", "endingId",
       data, variables, ttc, meta)
     VALUES ($1, now(), now(), true, $2, $3, $4, $5::jsonb, '{}'::jsonb, $6::jsonb, $7::jsonb)`,
    [
      responseId,
      survey.id,
      displayId,
      ending?.id || null,
      JSON.stringify(data),
      JSON.stringify({ _total: 12000 }),
      JSON.stringify({
        url: `${publicUrl}/s/${survey.id}`,
        userAgent: { os: 'Linux', device: 'desktop', browser: 'Formbricks' },
      }),
    ],
  )
  return { responseId, data }
}

async function createSurveyAction(args: any): Promise<any> {
  const workspace = args?.workspaceId
    ? (await query(`SELECT id, name FROM "Workspace" WHERE id = $1 LIMIT 1`, [args.workspaceId]))[0]
    : await firstWorkspace()
  if (!workspace) throw new Error('还没有工作区。请先在应用里完成注册并创建组织与工作区。')
  const creator = await firstUser()
  const name = String(args?.name || `链接问卷 ${new Date().toLocaleString('zh-CN')}`)
  const survey = await insertSurvey({
    workspaceId: workspace.id,
    createdBy: creator?.id || null,
    name,
  })
  return {
    surveyId: survey.id,
    name: survey.name,
    link: `${publicUrl}/s/${survey.id}`,
    path: `/s/${survey.id}`,
    questions: survey.questions.map((question: any, index: number) => ({
      index: index + 1,
      id: question.id,
      type: question.type,
      headline: questionLabel(question, index),
    })),
  }
}

async function submitResponseAction(args: any): Promise<any> {
  const survey = await getSurvey(args?.surveyId)
  if (!survey) throw new Error('还没有问卷。请先调用 create_survey。')
  const result = await insertResponse(survey, args?.answers)
  return {
    responseId: result.responseId,
    surveyId: survey.id,
    link: `${publicUrl}/s/${survey.id}`,
    answers: result.data,
  }
}

async function exportCsvAction(args: any): Promise<any> {
  const survey = await getSurvey(args?.surveyId)
  if (!survey) throw new Error('还没有问卷。请先调用 create_survey。')
  const questions = questionsOf(survey)
  let responses = await query(
    `SELECT id, created_at, finished, data FROM "Response" WHERE "surveyId" = $1 ORDER BY created_at ASC`,
    [survey.id],
  )
  const keyword = String(args?.q || '').trim().toLowerCase()
  if (keyword) {
    const index = Number(args?.question)
    const question = Number.isFinite(index) && index > 0 ? questions[index - 1] : null
    responses = responses.filter((response: any) => {
      const values = question ? [response.data?.[question.id]] : Object.values(response.data || {})
      return values.some((value: any) => {
        const text = Array.isArray(value) ? value.join(' ') : value ?? ''
        return String(text).toLowerCase().includes(keyword)
      })
    })
  }
  const header = [
    'Response ID',
    'Submitted at',
    'Finished',
    ...questions.map((question: any, index: number) => `Q${index + 1}: ${questionLabel(question, index)}`),
  ]
  const rows = responses.map((response: any) => [
    response.id,
    new Date(response.created_at).toISOString(),
    response.finished ? 'yes' : 'no',
    ...questions.map((question: any) => {
      const value = response.data?.[question.id]
      return Array.isArray(value) ? value.join(' | ') : value ?? ''
    }),
  ])
  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n')
  return {
    surveyId: survey.id,
    surveyName: survey.name,
    rows: rows.length,
    filename: `${safeFilename(survey.name, 'survey')}-responses.csv`,
    csv,
  }
}

async function seedDemoResponses(surveyId: string, count = 2): Promise<any> {
  const survey = await getSurvey(surveyId)
  if (!survey) throw new Error('找不到问卷')
  const questions = questionsOf(survey)
  const samples = [
    ['整体很好，模板和题目类型都很丰富。', '内容质量', 5],
    ['希望后续增加更多导出格式和分析视图。', '使用体验', 3],
  ]
  const created: string[] = []
  for (let index = 0; index < Math.max(1, Math.min(count, 10)); index++) {
    const sample = samples[index % samples.length]
    const answers: Record<string, any> = {}
    let openIndex = 0
    let choiceIndex = 0
    let ratingIndex = 0
    for (const question of questions) {
      if (question.type === 'openText') answers[question.id] = sample[0]
      else if (question.type === 'multipleChoiceSingle' || question.type === 'multipleChoiceMulti') {
        const choices = Array.isArray(question.choices) ? question.choices : []
        const label = sample[1]
        const match = choices.find((choice: any) => textOf(choice.label) === label) || choices[choiceIndex % choices.length]
        answers[question.id] = question.type === 'multipleChoiceMulti'
          ? [textOf(match?.label || label)]
          : textOf(match?.label || label)
        choiceIndex++
      } else if (['rating', 'nps', 'csat', 'ces'].includes(question.type)) {
        answers[question.id] = sample[2]
        ratingIndex++
      }
    }
    const result = await insertResponse(survey, answers)
    created.push(result.responseId)
  }
  return { surveyId: survey.id, created, count: created.length }
}

async function exportSurvey(surveyId: string): Promise<any> {
  const survey = await getSurvey(surveyId)
  if (!survey) throw new Error('找不到问卷')
  return {
    format: 'formbricks-survey/v1',
    exportedAt: new Date().toISOString(),
    survey: {
      name: survey.name,
      welcomeCard: survey.welcomeCard,
      questions: survey.questions,
      blocks: survey.blocks,
      endings: survey.endings,
      displayOption: survey.displayOption,
      isBackButtonHidden: survey.isBackButtonHidden,
      isAutoProgressingEnabled: survey.isAutoProgressingEnabled,
      styling: survey.styling,
    },
  }
}

function reidSurvey(input: any): any {
  const survey = JSON.parse(JSON.stringify(input))
  for (const block of Array.isArray(survey.blocks) ? survey.blocks : []) {
    block.id = newId()
    for (const element of Array.isArray(block.elements) ? block.elements : []) {
      element.id = newId()
      for (const choice of Array.isArray(element.choices) ? element.choices : []) choice.id = newId()
    }
  }
  for (const ending of Array.isArray(survey.endings) ? survey.endings : []) ending.id = newId()
  return survey
}

async function importSurvey(payload: any): Promise<any> {
  const data = payload?.data ?? payload
  const source = data?.survey ?? data
  if (!source || !Array.isArray(source.blocks) || source.blocks.length === 0) {
    throw new Error('JSON 里没有 blocks，无法导入')
  }
  const workspace = await firstWorkspace()
  if (!workspace) throw new Error('还没有工作区。请先在应用里完成注册并创建组织与工作区。')
  const creator = await firstUser()
  const copy = reidSurvey(source)
  const name = String(source.name || '导入问卷') + '（导入）'
  const questions = questionsOf(copy)
  const endings = Array.isArray(copy.endings) && copy.endings.length ? copy.endings : [makeDemoEnding()]
  const id = newId()
  await query(
    `INSERT INTO "Survey"
      (id, created_at, updated_at, name, type, "workspaceId", "createdBy", status,
       "welcomeCard", questions, blocks, endings, "hiddenFields", variables,
       "displayOption", "singleUse", recaptcha, metadata, styling)
     VALUES
      ($1, now(), now(), $2, 'link', $3, $4, 'inProgress',
       $5::jsonb, '[]'::jsonb, $6::jsonb[], $7::jsonb[], $8::jsonb, '[]'::jsonb,
       'displayOnce', $9::jsonb, $10::jsonb, '{}'::jsonb, $11::jsonb)`,
    [
      id,
      name,
      workspace.id,
      creator?.id || null,
      JSON.stringify(copy.welcomeCard || makeWelcomeCard()),
      copy.blocks.map((block: any) => JSON.stringify(block)),
      endings.map((ending: any) => JSON.stringify(ending)),
      JSON.stringify({ enabled: true, fieldIds: [] }),
      JSON.stringify({ enabled: false, isEncrypted: true }),
      JSON.stringify({ enabled: false, threshold: 0.1 }),
      copy.styling ? JSON.stringify(copy.styling) : null,
    ],
  )
  return {
    surveyId: id,
    name,
    link: `${publicUrl}/s/${id}`,
    questions: questions.length,
    blocks: copy.blocks.length,
  }
}

function markdownReport(survey: any, responses: any[]): string {
  const questions = questionsOf(survey)
  const lines: string[] = []
  lines.push(`# ${survey.name} · 答卷报告`)
  lines.push('')
  lines.push(`- 导出时间：${new Date().toISOString()}`)
  lines.push(`- 问卷状态：${survey.status}`)
  lines.push(`- 答卷数：${responses.length}`)
  lines.push('')
  lines.push('## 题目统计')
  lines.push('')
  questions.forEach((question: any, index: number) => {
    const values = responses
      .map((response) => response.data?.[question.id])
      .filter((value) => value !== undefined && value !== null && value !== '')
    lines.push(`### ${index + 1}. ${questionLabel(question, index)}`)
    lines.push('')
    lines.push(`- 类型：${question.type}`)
    lines.push(`- 回答数：${values.length}`)
    if (['rating', 'nps', 'csat', 'ces'].includes(question.type)) {
      const numbers = values.map(Number).filter(Number.isFinite)
      const average = numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : 0
      lines.push(`- 平均值：${average.toFixed(2)}`)
      const distribution = new Map<number, number>()
      for (const number of numbers) distribution.set(number, (distribution.get(number) || 0) + 1)
      lines.push(`- 分布：${[...distribution.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => `${value} 分 × ${count}`).join('，') || '无'}`)
    } else if (question.type === 'multipleChoiceSingle' || question.type === 'multipleChoiceMulti') {
      const counts = new Map<string, number>()
      for (const value of values) {
        const list = Array.isArray(value) ? value : [value]
        for (const item of list) counts.set(String(item), (counts.get(String(item)) || 0) + 1)
      }
      lines.push(`- 选项分布：${[...counts.entries()].map(([value, count]) => `${value} × ${count}`).join('，') || '无'}`)
    } else {
      lines.push('- 文本回答：')
      for (const value of values) lines.push(`  - ${String(value).replace(/\r?\n/g, ' ')}`)
      if (!values.length) lines.push('  - 无')
    }
    lines.push('')
  })
  lines.push('## 全部答卷')
  lines.push('')
  responses.forEach((response, index) => {
    lines.push(`### 答卷 ${index + 1}`)
    lines.push('')
    lines.push(`- 响应 ID：${response.id}`)
    lines.push(`- 提交时间：${new Date(response.created_at).toISOString()}`)
    lines.push(`- 完成：${response.finished ? '是' : '否'}`)
    questions.forEach((question: any, questionIndex: number) => {
      const value = response.data?.[question.id]
      lines.push(`- ${questionLabel(question, questionIndex)}：${Array.isArray(value) ? value.join(' / ') : value ?? '（未回答）'}`)
    })
    lines.push('')
  })
  return lines.join('\n')
}

async function healthReport(): Promise<any> {
  const surveys = await query(
    `SELECT id, name, status, blocks, endings FROM "Survey" WHERE "archivedAt" IS NULL ORDER BY created_at DESC`,
  )
  const issues: any[] = []
  for (const survey of surveys) {
    const questions = questionsOf(survey)
    const endings = Array.isArray(survey.endings) ? survey.endings : []
    if (!survey.name || !String(survey.name).trim()) {
      issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: '问卷没有名称' })
    }
    if (questions.length === 0) {
      issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: '没有任何题目' })
      continue
    }
    if (endings.length === 0) {
      issues.push({ surveyId: survey.id, name: survey.name, level: 'warn', message: '没有结束卡片' })
    }
    const seen = new Set<string>()
    for (const [index, question] of questions.entries()) {
      if (!question?.id) {
        issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: `第 ${index + 1} 题没有 ID` })
      } else if (seen.has(question.id)) {
        issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: `题目 ID 重复：${question.id}` })
      } else {
        seen.add(question.id)
      }
      if (!plainHeadline(question.headline)) {
        issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: `第 ${index + 1} 题没有题干` })
      }
      if (question.type === 'multipleChoiceSingle' || question.type === 'multipleChoiceMulti') {
        const choices = Array.isArray(question.choices) ? question.choices : []
        if (choices.length < 2) {
          issues.push({ surveyId: survey.id, name: survey.name, level: 'error', message: `第 ${index + 1} 题选项少于 2 个` })
        }
      }
      if (['rating', 'nps'].includes(question.type) && !(Number(question.range) >= 2)) {
        issues.push({ surveyId: survey.id, name: survey.name, level: 'warn', message: `第 ${index + 1} 题评分范围无效` })
      }
    }
    if (survey.status === 'draft') {
      issues.push({ surveyId: survey.id, name: survey.name, level: 'info', message: '问卷仍是草稿，公开链接不可用' })
    }
  }
  return {
    generatedAt: new Date().toISOString(),
    total: surveys.length,
    healthy: surveys.filter((survey: any) => !issues.some((issue) => issue.surveyId === survey.id && issue.level === 'error')).length,
    issues,
  }
}

async function searchResponses(keyword: string): Promise<any> {
  const text = keyword.trim()
  if (!text) throw new Error('搜索关键词不能为空')
  const lower = text.toLowerCase()
  const surveys = await query(`SELECT id, name, blocks FROM "Survey" WHERE "archivedAt" IS NULL`)
  const surveyById = new Map(surveys.map((survey: any) => [survey.id, survey]))
  const responses = await query(
    `SELECT id, "surveyId", created_at, data FROM "Response" ORDER BY created_at DESC LIMIT 2000`,
  )
  const matches: any[] = []
  for (const response of responses) {
    const survey = surveyById.get(response.surveyId)
    if (!survey) continue
    const questions = questionsOf(survey)
    for (const question of questions) {
      const value = response.data?.[question.id]
      const textValue = Array.isArray(value) ? value.join(' / ') : value == null ? '' : String(value)
      if (!textValue.toLowerCase().includes(lower)) continue
      const at = textValue.toLowerCase().indexOf(lower)
      matches.push({
        responseId: response.id,
        surveyId: survey.id,
        surveyName: survey.name,
        submittedAt: response.created_at,
        question: questionLabel(question, questions.indexOf(question)),
        answer: textValue,
        snippet: textValue.slice(Math.max(0, at - 30), at + text.length + 50),
      })
      if (matches.length >= 100) return { keyword: text, count: matches.length, matches }
    }
  }
  return { keyword: text, count: matches.length, matches }
}

async function overview(): Promise<any> {
  const workspaces = await query(`SELECT id, name FROM "Workspace" ORDER BY created_at ASC LIMIT 10`)
  const surveys = await query(
    `SELECT id, name, status, created_at, "workspaceId", array_length(blocks, 1) AS block_count
     FROM "Survey" WHERE "archivedAt" IS NULL ORDER BY created_at DESC LIMIT 50`,
  )
  return {
    publicUrl,
    workspaces,
    surveys,
    currentWorkspaceId: surveys[0]?.workspaceId || workspaces[0]?.id || null,
    latestSurveyId: surveys[0]?.id || null,
  }
}

async function runAction(name: string, args: any): Promise<any> {
  if (name === 'create_survey') return createSurveyAction(args || {})
  if (name === 'submit_response') return submitResponseAction(args || {})
  if (name === 'export_responses_csv') return exportCsvAction(args || {})
  throw new Error(`未知 action：${name}`)
}

function htmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function setupPage(): string {
  const details = phase === 'starting'
    ? '正在启动随包的 PostgreSQL、Redis 和 Formbricks Web 进程，请稍候。'
    : `启动失败：${lastError || '未知错误'}`
  const title = phase === 'starting' ? 'Formbricks 正在启动' : 'Formbricks 启动失败'
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Formbricks · ${title}</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0; font: 15px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif; background: #f5f6f8; color: #1f2328; }
main { max-width: 680px; margin: 12vh auto; background: #fff; border: 1px solid #e4e7ec; border-radius: 14px; padding: 32px 36px; box-shadow: 0 12px 40px rgb(16 24 40 / 8%); }
h1 { margin: 0 0 8px; font-size: 22px; }
p { margin: 0 0 14px; color: #475467; }
code { background: #f2f4f7; padding: 1px 6px; border-radius: 5px; }
.state { margin-top: 18px; padding: 12px 14px; border-radius: 8px; background: #fff7e6; border: 1px solid #ffe0a3; color: #7a4d00; white-space: pre-wrap; }
button { margin-top: 14px; padding: 9px 18px; border: 0; border-radius: 8px; background: #1f6feb; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
@media (prefers-color-scheme: dark) {
  body { background: #0d1117; color: #e6edf3; }
  main { background: #161b22; border-color: #30363d; }
  p { color: #9aa4af; }
  code { background: #21262d; }
  .state { background: #2b2111; border-color: #5c4413; color: #e3b341; }
}
</style>
</head>
<body>
<main>
  <h1>${title}</h1>
  <p>Formbricks 的 PostgreSQL 与 Redis 都随应用打包，不需要另外安装。</p>
  <p>数据目录：<code>${htmlEscape(DATA)}</code></p>
  <div class="state">${htmlEscape(details)}</div>
  <button type="button" onclick="fetch('/__formbricks/retry',{method:'POST'}).then(()=>location.reload())">重试</button>
</main>
<script>
(() => {
  const tick = async () => {
    try {
      const res = await fetch('/__formbricks/status', { cache: 'no-store' })
      const status = await res.json()
      if (status.phase === 'ready') {
        location.reload()
        return
      }
    } catch {}
    setTimeout(tick, 2000)
  }
  setTimeout(tick, 2000)
})()
</script>
</body>
</html>`
}

function sendHtml(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

function sendJson(res: ServerResponse, status: number, value: unknown): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(value))
}

function sendDownload(res: ServerResponse, filename: string, contentType: string, body: Buffer | string): void {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8')
  res.writeHead(200, {
    'content-type': contentType,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    'content-length': String(buffer.length),
    'cache-control': 'no-store',
  })
  res.end(buffer)
}

function readBody(req: IncomingMessage, limit = 5 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function injectUi(html: string): string {
  if (!panelScript || html.includes('__formbricksPanelInstalled')) return html
  const script = `<script>${panelScript}</script>`
  if (html.includes('</body>')) return html.replace('</body>', `${script}</body>`)
  return `${html}${script}`
}

function prepareHtml(html: string): string {
  // Dopame renders the contents of <noscript> as visible text. Keep the node
  // (Next.js hydrates against it) and hide it with CSS instead.
  const style = '<style>noscript{display:none!important}</style>'
  let next = html.includes('</head>') ? html.replace('</head>', `${style}</head>`) : `${style}${html}`
  const back = `<script>(function(){if(!location.pathname.startsWith('/s/'))return;var a=document.createElement('a');a.href='/';a.textContent='返回管理台';a.style.cssText='position:fixed;right:16px;top:12px;z-index:2147483647;padding:8px 14px;border-radius:8px;background:#111827;color:#fff;font:600 13px/1.4 system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 16px rgb(15 23 42 / 28%)';a.onclick=function(e){e.preventDefault();window.close();setTimeout(function(){location.href='/'},180)};document.body.appendChild(a)})()</script>`
  if (next.includes('</body>')) return next.replace('</body>', `${back}</body>`)
  return `${next}${back}`
}

function shouldInject(url: string): boolean {
  const path = (url || '/').split('?')[0]
  if (path.startsWith('/s/')) return false
  if (path.startsWith('/_next/')) return false
  if (path.startsWith('/api/')) return false
  if (path.startsWith(INTERNAL_PREFIX)) return false
  if (path.startsWith('/setup')) return false
  return true
}

type ProxyTarget = { port: number } | { socketPath: string }

function proxyHttp(req: IncomingMessage, res: ServerResponse, target: ProxyTarget, passthrough = false): void {
  const headers: Record<string, any> = { ...req.headers }
  const isDocument = String(req.headers.accept || '').includes('text/html')
  if (isDocument) headers['accept-encoding'] = 'identity'
  const upstream = httpRequest(
    {
      ...('socketPath' in target
        ? { socketPath: target.socketPath }
        : { host: '127.0.0.1', port: target.port }),
      method: req.method,
      path: req.url,
      headers,
    },
    (response) => {
      const contentType = String(response.headers['content-type'] || '')
      if (
        !passthrough &&
        response.statusCode === 200 &&
        contentType.includes('text/html')
      ) {
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('end', () => {
          const original = Buffer.concat(chunks).toString('utf8')
          const prepared = prepareHtml(original)
          const body = shouldInject(req.url || '/') ? injectUi(prepared) : prepared
          const nextHeaders = { ...response.headers, 'content-length': String(Buffer.byteLength(body)) }
          delete nextHeaders['transfer-encoding']
          delete nextHeaders['content-encoding']
          res.writeHead(response.statusCode || 502, nextHeaders)
          res.end(body)
        })
        return
      }
      res.writeHead(response.statusCode || 502, response.headers)
      response.pipe(res)
    },
  )
  upstream.on('error', (error) => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(`Formbricks upstream error: ${error.message}`)
  })
  req.pipe(upstream)
}

function proxyUpgrade(
  req: IncomingMessage,
  socket: NodeJS.ReadWriteStream,
  head: Buffer,
  target: ProxyTarget = { port: ports.web },
): void {
  const onConnect = (): void => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`]
    for (let index = 0; index < req.rawHeaders.length; index += 2) {
      lines.push(`${req.rawHeaders[index]}: ${req.rawHeaders[index + 1]}`)
    }
    upstream.write(`${lines.join('\r\n')}\r\n\r\n`)
    if (head.length) upstream.write(head)
    socket.pipe(upstream)
    upstream.pipe(socket)
  }
  const upstream =
    'socketPath' in target
      ? netConnect({ path: target.socketPath }, onConnect)
      : netConnect(target.port, '127.0.0.1', onConnect)
  upstream.on('error', () => socket.destroy())
  socket.on('error', () => upstream.destroy())
}

async function handleInternal(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  if (!path.startsWith(INTERNAL_PREFIX)) return false
  if (path === '/__formbricks/status') {
    sendJson(res, 200, { phase, error: lastError, ports, publicUrl, data: DATA })
    return true
  }
  if (path === '/__formbricks/retry') {
    void ensureStack()
    sendJson(res, 200, { ok: true, phase })
    return true
  }
  if (phase !== 'ready') {
    // The page (and an assistant's action call) can reach us before the stack is
    // ready; hold application API calls until startup finishes instead of failing.
    if (path.startsWith(`${INTERNAL_PREFIX}api/`) && (await waitReady(240000))) {
      // ready now, continue
    } else {
      sendJson(res, 503, { error: 'formbricks_not_ready', phase, detail: lastError })
      return true
    }
  }

  const url = new URL(req.url || '/', 'http://acde.local')
  const method = req.method || 'GET'
  try {
    if (path === '/__formbricks/api/overview' && method === 'GET') {
      sendJson(res, 200, await overview())
      return true
    }
    if (path === '/__formbricks/api/action' && method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}')
      sendJson(res, 200, { ok: true, result: await runAction(String(body.name || ''), body.args ?? body.arguments ?? {}) })
      return true
    }
    if (path === '/__formbricks/api/demo-responses' && method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}')
      const survey = await getSurvey(body.surveyId)
      if (!survey) throw new Error('请先创建问卷')
      sendJson(res, 200, { ok: true, result: await seedDemoResponses(survey.id, Number(body.count) || 2) })
      return true
    }
    if (path === '/__formbricks/api/health' && method === 'GET') {
      sendJson(res, 200, await healthReport())
      return true
    }
    if (path === '/__formbricks/api/search' && method === 'GET') {
      sendJson(res, 200, await searchResponses(url.searchParams.get('q') || ''))
      return true
    }
    if (path === '/__formbricks/api/export/survey' && method === 'GET') {
      const survey = await getSurvey(url.searchParams.get('id') || '')
      if (!survey) throw new Error('找不到问卷')
      const exported = await exportSurvey(survey.id)
      sendDownload(
        res,
        `${safeFilename(survey.name, 'survey')}.json`,
        'application/json; charset=utf-8',
        JSON.stringify(exported, null, 2),
      )
      return true
    }
    if (path === '/__formbricks/api/import/survey' && method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}')
      sendJson(res, 200, { ok: true, result: await importSurvey(body) })
      return true
    }
    if (path === '/__formbricks/api/report' && method === 'GET') {
      const survey = await getSurvey(url.searchParams.get('id') || '')
      if (!survey) throw new Error('找不到问卷')
      const responses = await query(
        `SELECT id, created_at, finished, data FROM "Response" WHERE "surveyId" = $1 ORDER BY created_at ASC`,
        [survey.id],
      )
      const markdown = markdownReport(survey, responses)
      sendDownload(
        res,
        `${safeFilename(survey.name, 'survey')}-report.md`,
        'text/markdown; charset=utf-8',
        markdown,
      )
      return true
    }
    if (path === '/__formbricks/api/export/responses.csv' && method === 'GET') {
      const survey = await getSurvey(url.searchParams.get('id') || '')
      if (!survey) throw new Error('找不到问卷')
      const result = await exportCsvAction({
        surveyId: survey.id,
        q: url.searchParams.get('q') || '',
        question: url.searchParams.get('question') || '',
      })
      sendDownload(res, result.filename, 'text/csv; charset=utf-8', `\uFEFF${result.csv}`)
      return true
    }
    if (path === '/__formbricks/api/save' && method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}')
      const name = safeFilename(String(body.name || 'download.txt'), 'download.txt')
      const dir = join(process.env.HOME || DATA, '下载')
      mkdirSync(dir, { recursive: true })
      const file = join(dir, name)
      writeFileSync(file, String(body.content ?? ''), 'utf8')
      sendJson(res, 200, { ok: true, name, path: file })
      return true
    }
    sendJson(res, 404, { error: 'not_found' })
    return true
  } catch (error) {
    sendJson(res, 400, {
      error: { code: 'formbricks_feature_error', message: error instanceof Error ? error.message : String(error) },
    })
    return true
  }
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = req.url || '/'
  const path = url.split('?')[0]

  if (sharedSocket) {
    proxyHttp(req, res, { socketPath: sharedSocket }, true)
    return
  }

  if (await handleInternal(req, res, path)) return

  if (phase !== 'ready') {
    const wantsJson = String(req.headers.accept || '').includes('application/json')
    if (!wantsJson && phase === 'starting' && (await waitReady(300000))) {
      proxyHttp(req, res, { port: ports.web })
      return
    }
    if (wantsJson) {
      sendJson(res, 503, { error: 'formbricks_not_ready', phase, detail: lastError })
      return
    }
    sendHtml(res, 200, injectUi(setupPage()))
    return
  }

  proxyHttp(req, res, { port: ports.web })
}

const server = createHttpServer((req, res) => {
  void handleRequest(req, res).catch((error) => {
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(`Formbricks backend error: ${error instanceof Error ? error.message : String(error)}`)
  })
})

server.on('upgrade', (req, socket, head) => {
  if (phase !== 'ready') {
    socket.destroy()
    return
  }
  proxyUpgrade(
    req,
    socket as NodeJS.ReadWriteStream,
    head,
    sharedSocket ? { socketPath: sharedSocket } : { port: ports.web },
  )
})

try {
  panelScript = readFileSync(join(HERE, 'src', 'panel.js'), 'utf8')
} catch {
  panelScript = ''
}
server.listen(LISTEN_PORT, () => {
  log(`listening on ${LISTEN_PORT} (runtime ${RUNTIME})`)
  log(`data ${DATA}`)
  void ensureStack()
})

setInterval(() => {
  if (phase === 'failed') void ensureStack()
}, 5000).unref?.()

async function shutdown(): Promise<void> {
  log('shutting down')
  try {
    await pool?.end?.()
  } catch {
    // ignore
  }
  if (!sharedSocket) {
    try {
      ipcServer?.close()
    } catch {
      // ignore
    }
    try {
      if (existsSync(IPC_SOCKET)) unlinkSync(IPC_SOCKET)
    } catch {
      // ignore
    }
    clearInstance()
    await stopStack()
  }
  process.exit(0)
}

process.on('uncaughtException', (error) => {
  log(`uncaught exception: ${error?.stack || String(error)}`)
  process.exit(1)
})

process.on('unhandledRejection', (reason) => {
  log(`unhandled rejection: ${(reason as Error)?.stack || String(reason)}`)
})

process.once('SIGTERM', () => void shutdown())
process.once('SIGINT', () => void shutdown())
