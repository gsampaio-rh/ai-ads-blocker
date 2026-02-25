const PREFIX = '[CIG]';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

let minLevel: LogLevel = process.env.NODE_ENV === 'production' ? 'warn' : 'debug';

function shouldLog(level: LogLevel): boolean {
  return LEVEL_ORDER[level] >= LEVEL_ORDER[minLevel];
}

export const log = {
  setLevel(level: LogLevel): void {
    minLevel = level;
  },

  debug(...args: unknown[]): void {
    if (shouldLog('debug')) console.debug(PREFIX, ...args);
  },

  info(...args: unknown[]): void {
    if (shouldLog('info')) console.info(PREFIX, ...args);
  },

  warn(...args: unknown[]): void {
    if (shouldLog('warn')) console.warn(PREFIX, ...args);
  },

  error(...args: unknown[]): void {
    if (shouldLog('error')) console.error(PREFIX, ...args);
  },
};
