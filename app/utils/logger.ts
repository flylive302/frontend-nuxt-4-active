/**
 * Provides logging functions that only output in development mode.
 * Use this instead of direct console logging to prevent log spam in production.
 *
 * @example
 * import { logger } from '~/utils/logger';
 * logger.debug('[Module]', 'Debug message');
 * logger.info('[Module]', 'Info message');
 * logger.warn('[Module]', 'Warning message'); // Always logs
 * logger.error('[Module]', 'Error message');  // Always logs
 */

/**
 * Check if we're in development mode.
 * Uses import.meta.env for Vite compatibility.
 */
const isDev = import.meta.env?.DEV ?? process.env.NODE_ENV !== 'production';

/**
 * @param prefix - Module name prefix (e.g., '[Mediasoup]')
 * @returns Logger instance with prefix
 */
export function createLogger(prefix: string) {
  return {
    debug: (...args: unknown[]) => isDev && console.debug(prefix, ...args),
    info: (...args: unknown[]) => isDev && console.info(prefix, ...args),
    warn: (...args: unknown[]) => console.warn(prefix, ...args),
    error: (...args: unknown[]) => console.error(prefix, ...args),
  };
}

export const logger = {
  debug: (...args: unknown[]) => isDev && console.debug(...args),

  info: (...args: unknown[]) => isDev && console.info(...args),

  warn: (...args: unknown[]) => console.warn(...args),

  error: (...args: unknown[]) => console.error(...args),
};


