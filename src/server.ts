import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { renderDashboardHtml } from './dashboard.js'
import { runCli } from './cli.js'

export interface DashboardOptions {
  binary: string
  workspaceId?: string
  timeoutMs: number
  port: number
  signal: AbortSignal
}

interface CacheEntry {
  expiresAt: number
  body: string
}

const CACHE_TTL_MS = 15_000
const MAX_TICKETS_LIMIT = 200
const MAX_CLI_CHARS = 10_000_000

function sendJson(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

function sendHtml(res: ServerResponse, html: string): void {
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(html)
}

function buildArgs(url: URL): string[] {
  if (url.pathname === '/api/projects') {
    return ['project', 'list', '--output', 'json']
  }
  const args = ['ticket', 'list', '--output', 'json']
  const project = url.searchParams.get('project')
  const status = url.searchParams.get('status')
  const search = url.searchParams.get('q')
  const page = Number(url.searchParams.get('page') ?? '1')
  const rawLimit = Number(url.searchParams.get('limit') ?? '60')
  if (project) args.push('--project', project)
  if (status) args.push('--status', status)
  if (search) args.push('--search', search)
  args.push('--page', String(Number.isFinite(page) && page > 0 ? Math.floor(page) : 1))
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), MAX_TICKETS_LIMIT) : 40
  args.push('--limit', String(limit))
  return args
}

/** Drop the long free-text fields the dashboard never renders. */
function slimTickets(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  const source = value as { tickets?: unknown[] }
  if (!Array.isArray(source.tickets)) return value
  return {
    ...(value as Record<string, unknown>),
    tickets: source.tickets.map((ticket) => {
      if (!ticket || typeof ticket !== 'object') return ticket
      const t = ticket as Record<string, unknown>
      return {
        id: t.id,
        number: t.number,
        title: t.title,
        status: t.status,
        statusName: t.statusName,
        priority: t.priority,
        priorityName: t.priorityName,
        assigneeId: t.assigneeId,
        projectId: t.projectId,
        updatedAt: t.updatedAt,
        createdAt: t.createdAt,
      }
    }),
  }
}

/** Start the loopback-only dashboard server used by the sidebar iframe. */
export function startDashboardServer(options: DashboardOptions): Server {
  const cache = new Map<string, CacheEntry>()
  const html = renderDashboardHtml()

  const server = createServer((req, res) => {
    void handle(req, res)
  })

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      if (url.pathname === '/' || url.pathname === '/index.html') {
        sendHtml(res, html)
        return
      }
      if (url.pathname !== '/api/projects' && url.pathname !== '/api/tickets') {
        sendJson(res, 404, { error: 'not found' })
        return
      }

      const cacheKey = url.pathname + url.search
      const cached = cache.get(cacheKey)
      if (cached && cached.expiresAt > Date.now()) {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(cached.body)
        return
      }

      const env: NodeJS.ProcessEnv = { ...process.env }
      if (options.workspaceId) env.MOPHEUS_WORKSPACE_ID = options.workspaceId
      const result = await runCli(options.binary, buildArgs(url), {
        env,
        timeoutMs: options.timeoutMs,
        maxChars: MAX_CLI_CHARS,
        signal: options.signal,
      })
      if (result.exitCode !== 0) {
        sendJson(res, 502, { error: result.stderr.trim() || `mopheus exited with code ${result.exitCode}` })
        return
      }
      let payload: unknown
      try {
        const parsed = JSON.parse(result.stdout)
        payload = url.pathname === '/api/tickets' ? slimTickets(parsed) : parsed
      } catch {
        sendJson(res, 502, { error: 'mopheus returned non-JSON output' })
        return
      }
      const body = JSON.stringify(payload)
      cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, body })
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(body)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!res.headersSent) sendJson(res, 500, { error: message })
    }
  }

  server.on('error', (error) => {
    console.error(`[dsh-plugin-mopheus] dashboard server error: ${error.message}`)
  })
  server.listen(options.port, '127.0.0.1')
  return server
}
