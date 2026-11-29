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
 * Convert hex string to bytes
 */
export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Concatenate multiple byte arrays
 */
export function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}
