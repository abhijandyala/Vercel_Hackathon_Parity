/** Reads a required env var at call time, so a missing one fails the call that needs it, by name only. */
export function requireEnv(name: string): string {
  const value = process.env[name]
  if (value === undefined || value.trim() === '') {
    throw new Error(`${name} is not set`)
  }
  return value
}

/** An env var that may be absent: undefined when unset or blank. */
export function optionalEnv(name: string): string | undefined {
  const value = process.env[name]
  return value === undefined || value.trim() === '' ? undefined : value
}

/** Error for a non-2xx answer from an external API. Carries status and a short body excerpt, never request secrets. */
export class HttpStatusError extends Error {
  constructor(
    readonly service: string,
    readonly status: number,
    readonly bodyExcerpt: string,
  ) {
    super(`${service} answered ${status}: ${bodyExcerpt}`)
    this.name = 'HttpStatusError'
  }
}

export async function failFromResponse(service: string, res: Response): Promise<never> {
  let text = ''
  try {
    text = await res.text()
  } catch {
    // body unreadable; status is enough
  }
  throw new HttpStatusError(service, res.status, text.slice(0, 500))
}
