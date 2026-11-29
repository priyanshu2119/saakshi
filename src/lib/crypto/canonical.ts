/**
 * RFC 8785 JSON Canonicalization Scheme (JCS)
 * 
 * Produces deterministic JSON serialization for cryptographic operations.
 * Keys are sorted by UTF-16 code units, whitespace is removed, and numbers
 * are serialized consistently.
 */

import canonicalize from 'canonicalize';

/**
 * Canonicalize a JSON value according to RFC 8785
 * 
 * @param value - JSON-serializable value
 * @returns Canonical JSON string
 * @throws Error if value contains non-JSON types (undefined, functions, etc.)
 */
export function canonicalJSON(value: unknown): string {
  const result = canonicalize(value);
  if (result === undefined) {
    throw new Error('Value contains non-JSON types (undefined, functions, symbols)');
  }
  return result;
}

/**
 * Canonicalize and encode as UTF-8 bytes
 * 
 * @param value - JSON-serializable value
 * @returns UTF-8 encoded canonical JSON
 */
export function canonicalBytes(value: unknown): Uint8Array {
  const json = canonicalJSON(value);
  return new TextEncoder().encode(json);
}

/**
 * Check if a value is JSON-serializable
 * 
 * @param value - Value to check
 * @returns true if value can be canonicalized
 */
export function isJSONSerializable(value: unknown): boolean {
  try {
    canonicalJSON(value);
    return true;
  } catch {
    return false;
  }
}
