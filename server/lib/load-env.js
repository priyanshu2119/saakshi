/**
 * Minimal .env loader for running the server outside Docker.
 *
 * The container gets its environment from compose, and .dockerignore keeps .env
 * out of the image entirely, so this is a no-op there. Locally, `npm start` has
 * no such help, and asking someone to export five variables by hand is a reliable
 * way to end up with a half-configured run where TTS works but ASR does not.
 *
 * Rules:
 *   - a value already present in the real environment always wins, so a shell
 *     export beats the file
 *   - values are never logged, only the key names
 *   - a missing file is not an error, because running without keys is supported
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

export function loadEnv(file = path.resolve(process.cwd(), '.env')) {
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return { loaded: false, keys: [] };
  }

  const keys = [];

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) continue;

    const equals = trimmed.indexOf('=');
    if (equals === -1) continue;

    const key = trimmed.slice(0, equals).trim();
    if (key.length === 0) continue;

    let value = trimmed.slice(equals + 1).trim();
    const quoted =
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted && value.length >= 2) value = value.slice(1, -1);

    if (process.env[key] === undefined) {
      process.env[key] = value;
      keys.push(key);
    }
  }

  return { loaded: true, keys };
}