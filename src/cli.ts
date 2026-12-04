import { spawn } from 'node:child_process'

/** Output kept per stream; anything beyond this is truncated. */
const DEFAULT_MAX_STREAM_CHARS = 200_000
/** Default upper bound for a single CLI invocation. */
export const DEFAULT_TIMEOUT_MS = 120_000

export interface CliResult {
  stdout: string
  stderr: string
  exitCode: number
}

export class CliSpawnError extends Error {}

function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  return `${text.slice(0, maxChars)}\n…[truncated ${text.length - maxChars} characters]`
}

export interface RunOptions {
  cwd?: string
  env?: NodeJS.ProcessEnv
  timeoutMs?: number
  maxChars?: number
  signal?: AbortSignal
}

/** Run the Mopheus CLI and collect its output as a structured result. */
export function runCli(binary: string, argv: string[], options: RunOptions = {}): Promise<CliResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const maxChars = options.maxChars ?? DEFAULT_MAX_STREAM_CHARS
  return new Promise((resolve, reject) => {
    const child = spawn(binary, argv, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = (result: CliResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onAbort)
      resolve(result)
    }

    const fail = (error: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onAbort)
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
      fail(new Error(`mopheus call timed out after ${timeoutMs}ms`))
    }, timeoutMs)

    if (options.signal?.aborted) {
      onAbort()
      return
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout = truncate(stdout + chunk, maxChars)
    })
    child.stderr.on('data', (chunk: string) => {
      stderr = truncate(stderr + chunk, maxChars)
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
