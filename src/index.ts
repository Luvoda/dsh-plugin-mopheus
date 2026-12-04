import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

/** Output kept per stream; anything beyond this is truncated. */
const MAX_STREAM_CHARS = 200_000
/** Default upper bound for a single CLI invocation. */
const DEFAULT_TIMEOUT_MS = 120_000

export const name = 'dsh-plugin-mopheus'
export const inject = ['tools']

export interface Config {
  /** Path or name of the Mopheus executable. Defaults to `mopheus` on PATH. */
  binary?: string
  /** Workspace injected as MOPHEUS_WORKSPACE_ID when the call omits one. */
  defaultWorkspaceId?: string
  /** Default timeout in milliseconds. */
  timeoutMs?: number
}

interface CliResult {
  stdout: string
  stderr: string
  exitCode: number
}

class CliSpawnError extends Error {}

function truncate(text: string): string {
  if (text.length <= MAX_STREAM_CHARS) return text
  return `${text.slice(0, MAX_STREAM_CHARS)}\n…[truncated ${text.length - MAX_STREAM_CHARS} characters]`
}

function runCli(
  binary: string,
  argv: string[],
  options: { cwd?: string; env: NodeJS.ProcessEnv; timeoutMs: number; signal: AbortSignal },
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, argv, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = (result: CliResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      options.signal.removeEventListener('abort', onAbort)
      resolve(result)
    }

    const fail = (error: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      options.signal.removeEventListener('abort', onAbort)
      reject(error)
    }

    const onAbort = () => {
      child.kill('SIGTERM')
      const error = new Error('mopheus call aborted')
      error.name = 'AbortError'
      fail(error)
    }

    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      fail(new Error(`mopheus call timed out after ${options.timeoutMs}ms`))
    }, options.timeoutMs)

    if (options.signal.aborted) {
      onAbort()
      return
    }
    options.signal.addEventListener('abort', onAbort, { once: true })

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout = truncate(stdout + chunk)
    })
    child.stderr.on('data', (chunk: string) => {
      stderr = truncate(stderr + chunk)
    })

    child.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') {
        fail(new CliSpawnError(`找不到 mopheus 可执行文件（${binary}）。请确认它已安装并在 PATH 中。`))
        return
      }
      fail(error)
    })

    child.on('close', (code, signal) => {
      finish({
        stdout,
        stderr,
        exitCode: typeof code === 'number' ? code : signal ? -1 : 0,
      })
    })
  })
}

export function apply(ctx: Context, config: Config = {}) {
  const binary = config.binary ?? 'mopheus'
  const defaultTimeout = config.timeoutMs ?? DEFAULT_TIMEOUT_MS

  ctx.tools.register(defineTool({
    name: 'mopheus',
    description: [
      '运行 Mopheus CLI 子命令并返回结果。',
      '参数 args 是传给 mopheus 的完整参数数组，不包含 mopheus 本身，例如 ["ticket","list","--output","json"]。',
      '常用子命令：ticket、project、agent、skill、workspace、search、repo、team、user、config。',
      '需要结构化结果时建议加 --output json。',
      '返回 stdout、stderr 和 exitCode；退出码非 0 不代表工具调用失败，请结合 stderr 判断。',
    ].join('\n'),
    parameters: {
      args: {
        type: 'array',
        items: { type: 'string' },
        required: true,
        description: '传给 mopheus 的参数数组，例如 ["ticket","list","--output","json"]。不要包含开头的 mopheus。',
      },
      cwd: {
        type: 'string',
        description: '执行命令的工作目录，默认沿用 DSH 进程的当前目录。',
      },
      workspaceId: {
        type: 'string',
        description: '工作区 ID，会作为 MOPHEUS_WORKSPACE_ID 环境变量传入；省略时使用插件配置或 CLI 默认值。',
      },
      timeoutMs: {
        type: 'integer',
        description: `超时时间（毫秒），默认 ${defaultTimeout}。`,
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          stdout: { type: 'string', required: true, description: '标准输出。' },
          stderr: { type: 'string', required: true, description: '标准错误。' },
          exitCode: { type: 'integer', required: true, description: '进程退出码，被信号终止时为 -1。' },
        },
      },
      render: (_args, value) => {
        const parts: string[] = []
        if (value.stdout.trim()) parts.push(value.stdout.trimEnd())
        if (value.stderr.trim()) parts.push(`[stderr]\n${value.stderr.trimEnd()}`)
        if (value.exitCode !== 0) parts.push(`[exit code] ${value.exitCode}`)
        return [{ type: 'text', text: parts.length > 0 ? parts.join('\n\n') : '(no output)' }]
      },
    },
    async execute(args, exec) {
      const workspaceId = args.workspaceId ?? config.defaultWorkspaceId
      const env: NodeJS.ProcessEnv = { ...process.env }
      if (workspaceId) env.MOPHEUS_WORKSPACE_ID = workspaceId

      return runCli(binary, args.args, {
        cwd: args.cwd,
        env,
        timeoutMs: args.timeoutMs ?? defaultTimeout,
        signal: exec.signal,
      })
    },
  }))
}
