/**
 * SHA-256 hashing utilities
 * 
 * Uses @noble/hashes for pure JavaScript implementation that works in both
 * browser and Node.js environments.
 */

import { sha256 } from '@noble/hashes/sha2.js';

/**
 * Hash bytes and return hex string
 */
export function hashBytes(bytes: Uint8Array): string {
  const hash = sha256(bytes);
  return bytesToHex(hash);
}

/**
 * Hash a string (UTF-8 encoded)
 */
export function hashString(str: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);
  return hashBytes(bytes);
}

/**
 * Convert bytes to hex string
 */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Convert hex string to bytes.
 *
 * Rejects malformed input instead of silently producing zero bytes: this
 * function parses untrusted manifest fields, and a quiet NaN would let a
 * corrupted capsule look structurally valid.
 *
 * @throws Error if the string is not even-length lowercase/uppercase hex
 */
export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error(`Invalid hex string of length ${hex.length}`);
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}
