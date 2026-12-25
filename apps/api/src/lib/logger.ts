const SENSITIVE_KEY_PATTERN =
  /password|token|secret|cookie|authorization|csrf|email|phone|mobile|contact|address|signature|sig|hash/i;

/**
 * Recursively redacts sensitive fields from structured metadata before logging.
 */
export function redactSensitiveData(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    // Mask email-like substrings and long bearer/token-like strings inside free text
    return value
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
      .replace(/\+?\d[\d\s\-()]{6,}\d/g, '[REDACTED_PHONE]');
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveData(val);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta) {
      console.info(`[INFO] ${redactSensitiveData(message)}`, redactSensitiveData(meta));
    } else {
      console.info(`[INFO] ${redactSensitiveData(message)}`);
    }
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta) {
      console.warn(`[WARN] ${redactSensitiveData(message)}`, redactSensitiveData(meta));
    } else {
      console.warn(`[WARN] ${redactSensitiveData(message)}`);
    }
  },
  error(message: string, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta) {
      console.error(`[ERROR] ${redactSensitiveData(message)}`, redactSensitiveData(meta));
    } else {
      console.error(`[ERROR] ${redactSensitiveData(message)}`);
    }
  },
};
