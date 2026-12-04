import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { renderDashboardHtml } from './dashboard.js'
import { runCli, type CliResult, type RunOptions } from './cli.js'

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
const NONE_PROJECT = '__none__'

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

function parseJson<T>(text: string): T | undefined {
  try {
    return JSON.parse(text) as T
  } catch {
    return undefined
  }
}

interface TicketLike {
  id?: unknown
  number?: unknown
  title?: unknown
  status?: unknown
  statusName?: unknown
  priority?: unknown
  priorityName?: unknown
  assigneeId?: unknown
  assigneeTypeName?: unknown
  projectId?: unknown
  updatedAt?: unknown
  createdAt?: unknown
  description?: unknown
  acceptanceCriteria?: unknown
  parentTicketId?: unknown
  dueDate?: unknown
  dependencyBlocked?: unknown
}

function slimTicket(ticket: TicketLike): Record<string, unknown> {
  return {
    id: ticket.id,
    number: ticket.number,
    title: ticket.title,
    status: ticket.status,
    statusName: ticket.statusName,
    priority: ticket.priority,
    priorityName: ticket.priorityName,
    assigneeId: ticket.assigneeId,
    assigneeTypeName: ticket.assigneeTypeName,
    projectId: ticket.projectId,
    updatedAt: ticket.updatedAt,
    createdAt: ticket.createdAt,
    description: ticket.description,
    acceptanceCriteria: ticket.acceptanceCriteria,
    parentTicketId: ticket.parentTicketId,
    dueDate: ticket.dueDate,
    dependencyBlocked: ticket.dependencyBlocked,
  }
}

function slimTickets(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  const source = value as { tickets?: TicketLike[] }
  if (!Array.isArray(source.tickets)) return value
  return {
    ...(value as Record<string, unknown>),
    tickets: source.tickets.map(slimTicket),
  }
}

function slimRuns(value: unknown): unknown {
  if (!Array.isArray(value)) return []
  return value.map((run) => {
    if (!run || typeof run !== 'object') return run
    const r = run as Record<string, unknown>
    return {
      id: r.id,
      status: r.status,
      statusName: r.statusName,
      priorityName: r.priorityName,
      attempt: r.attempt,
      maxAttempts: r.maxAttempts,
      createdAt: r.createdAt,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      error: typeof r.error === 'string' ? r.error.slice(0, 2000) : r.error,
    }
  })
}

function positiveNumber(raw: string | null, fallback: number, max?: number): number {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return fallback
  const floored = Math.floor(value)
  return max !== undefined ? Math.min(floored, max) : floored
}

function buildTicketsArgs(url: URL): string[] {
  const args = ['ticket', 'list', '--output', 'json']
  const project = url.searchParams.get('project')
  const status = url.searchParams.get('status')
  const priority = url.searchParams.get('priority')
  const search = url.searchParams.get('q')
  if (project && project !== NONE_PROJECT) args.push('--project', project)
  if (status) args.push('--status', status)
  if (priority) args.push('--priority', priority)
  if (search) args.push('--search', search)
  args.push('--page', String(positiveNumber(url.searchParams.get('page'), 1)))
  args.push('--limit', String(positiveNumber(url.searchParams.get('limit'), 40, MAX_TICKETS_LIMIT)))
  return args
}

/** Start the loopback-only dashboard server used by the sidebar iframe. */
export function startDashboardServer(options: DashboardOptions): Server {
  const cache = new Map<string, CacheEntry>()
  const html = renderDashboardHtml()

  const env: NodeJS.ProcessEnv = { ...process.env }
  if (options.workspaceId) env.MOPHEUS_WORKSPACE_ID = options.workspaceId
  const runOptions: RunOptions = {
    env,
    timeoutMs: options.timeoutMs,
    maxChars: MAX_CLI_CHARS,
    signal: options.signal,
  }

  const cli = (args: string[]): Promise<CliResult> => runCli(options.binary, args, runOptions)

  const json = async (args: string[]): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> => {
    const result = await cli(args)
    if (result.exitCode !== 0) {
      return { ok: false, error: result.stderr.trim() || `mopheus exited with code ${result.exitCode}` }
    }
    const value = parseJson(result.stdout)
    if (value === undefined) return { ok: false, error: 'mopheus returned non-JSON output' }
    return { ok: true, value }
  }

  const answer = async (url: URL): Promise<{ status: number; value: unknown }> => {
    const path = url.pathname

    if (path === '/api/projects') {
      const result = await json(['project', 'list', '--output', 'json'])
      return result.ok ? { status: 200, value: result.value } : { status: 502, value: { error: result.error } }
    }

    if (path === '/api/tickets') {
      const project = url.searchParams.get('project')
      const page = positiveNumber(url.searchParams.get('page'), 1)
      const limit = positiveNumber(url.searchParams.get('limit'), 40, MAX_TICKETS_LIMIT)
      if (project === NONE_PROJECT) {
        const result = await json(['ticket', 'list', '--output', 'json', '--limit', String(MAX_TICKETS_LIMIT)])
        if (!result.ok) return { status: 502, value: { error: result.error } }
        const all = (result.value as { tickets?: TicketLike[] }).tickets ?? []
        const filtered = all.filter(ticket => !ticket.projectId)
        const start = (page - 1) * limit
        return {
          status: 200,
          value: {
            tickets: filtered.slice(start, start + limit).map(slimTicket),
            page,
            perPage: limit,
            total: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
          },
        }
      }
      const result = await json(buildTicketsArgs(url))
      return result.ok ? { status: 200, value: slimTickets(result.value) } : { status: 502, value: { error: result.error } }
    }

    if (path.startsWith('/api/ticket/')) {
      const id = decodeURIComponent(path.slice('/api/ticket/'.length))
      if (!id) return { status: 400, value: { error: 'missing ticket id' } }
      const [ticketResult, commentsResult, depsResult, runsResult] = await Promise.all([
        json(['ticket', 'get', id, '--output', 'json']),
        json(['ticket', 'comment', 'list', id, '--output', 'json']),
        json(['ticket', 'dependency', 'list', id, '--output', 'json']),
        json(['ticket', 'runs', id, '--output', 'json']),
      ])
      if (!ticketResult.ok) return { status: 502, value: { error: ticketResult.error } }
      const comments = commentsResult.ok
        ? ((commentsResult.value as { comments?: unknown[] }).comments ?? [])
        : []
      return {
        status: 200,
        value: {
          ticket: ticketResult.value,
          comments,
          dependencies: depsResult.ok ? depsResult.value : {},
          runs: runsResult.ok ? slimRuns(runsResult.value) : [],
          partialErrors: [
            ...(commentsResult.ok ? [] : [`comments: ${commentsResult.error}`]),
            ...(depsResult.ok ? [] : [`dependencies: ${depsResult.error}`]),
            ...(runsResult.ok ? [] : [`runs: ${runsResult.error}`]),
          ],
        },
      }
    }

    if (path.startsWith('/api/project/')) {
      const id = decodeURIComponent(path.slice('/api/project/'.length))
      if (!id) return { status: 400, value: { error: 'missing project id' } }
      const result = await json(['project', 'get', id, '--output', 'json'])
      return result.ok ? { status: 200, value: result.value } : { status: 502, value: { error: result.error } }
    }

    return { status: 404, value: { error: 'not found' } }
  }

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
      const cacheKey = url.pathname + url.search
      const cached = cache.get(cacheKey)
      if (cached && cached.expiresAt > Date.now()) {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(cached.body)
        return
      }
      const { status, value } = await answer(url)
      const body = JSON.stringify(value)
      if (status === 200) cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, body })
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(body)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!res.headersSent) sendJson(res, 500, { error: message })
    }
  }

  const server = createServer((req, res) => {
    void handle(req, res)
  })

  server.on('error', (error) => {
    console.error(`[dsh-plugin-mopheus] dashboard server error: ${error.message}`)
  })
  server.listen(options.port, '127.0.0.1')
  return server
}
