/**
 * Ed25519 signing with dual backend support
 * 
 * Prefers WebCrypto Ed25519 (non-extractable keys) when available,
 * falls back to tweetnacl for broader compatibility.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from './hash';

export type KeyBackend = 'webcrypto' | 'tweetnacl';

export interface Signer {
  backend: KeyBackend;
  publicKey: Uint8Array;
  keyId: string;
  sign: (message: Uint8Array) => Promise<Uint8Array>;
  verify: (message: Uint8Array, signature: Uint8Array) => Promise<boolean>;
}

/**
 * Generate key ID from public key (first 16 hex chars of SHA256)
 */
function generateKeyId(publicKey: Uint8Array): string {
  const hash = sha256(publicKey);
  return bytesToHex(hash).slice(0, 16);
}

/**
 * WebCrypto expects a BufferSource backed by a plain ArrayBuffer. A Uint8Array
 * can be a view over a possibly-shared buffer, which the type checker rightly
 * refuses. Copying is trivial at these sizes and keeps the types honest instead
 * of papering over them with a cast.
 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

/**
 * Check if WebCrypto Ed25519 is supported
 */
async function isWebCryptoEd25519Supported(): Promise<boolean> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      return false;
    }
    
    // Try to generate a test key
    const testKey = await crypto.subtle.generateKey(
      { name: 'Ed25519' },
      true,
      ['sign', 'verify']
    );
    
    return testKey !== null;
  } catch {
    return false;
  }
}

/**
 * Create WebCrypto Ed25519 signer with non-extractable private key
 */
async function createWebCryptoSigner(): Promise<Signer> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'Ed25519' },
    false, // non-extractable
    ['sign', 'verify']
  );
  
  const publicKeyBuffer = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  const publicKey = new Uint8Array(publicKeyBuffer);
  const keyId = generateKeyId(publicKey);
  
  return {
    backend: 'webcrypto',
    publicKey,
    keyId,
    sign: async (message: Uint8Array) => {
      const signatureBuffer = await crypto.subtle.sign(
        { name: 'Ed25519' },
        keyPair.privateKey,
        toArrayBuffer(message)
      );
      return new Uint8Array(signatureBuffer);
    },
    verify: async (message: Uint8Array, signature: Uint8Array) => {
      return await crypto.subtle.verify(
        { name: 'Ed25519' },
        keyPair.publicKey,
        toArrayBuffer(signature),
        toArrayBuffer(message)
      );
    },
  };
}

/**
 * Create tweetnacl Ed25519 signer (fallback)
 */
async function createTweetnaclSigner(): Promise<Signer> {
  // Dynamic import to avoid bundling tweetnacl when WebCrypto is available
  const nacl = await import('tweetnacl');
  
  const keyPair = nacl.sign.keyPair();
  const publicKey = keyPair.publicKey;
  const keyId = generateKeyId(publicKey);
  
  return {
    backend: 'tweetnacl',
    publicKey,
    keyId,
    sign: async (message: Uint8Array) => {
      return nacl.sign.detached(message, keyPair.secretKey);
    },
    verify: async (message: Uint8Array, signature: Uint8Array) => {
      return nacl.sign.detached.verify(message, signature, publicKey);
    },
  };
}

/**
 * Create a signer, preferring WebCrypto when available
 */
export async function createSigner(): Promise<Signer> {
  const webCryptoSupported = await isWebCryptoEd25519Supported();
  
  if (webCryptoSupported) {
    try {
      return await createWebCryptoSigner();
    } catch (error) {
      console.warn('WebCrypto Ed25519 failed, falling back to tweetnacl:', error);
    }
  }
  
  return await createTweetnaclSigner();
}

/**
 * Create a verifier from a public key (for verification only)
 */
export async function createVerifier(publicKey: Uint8Array): Promise<{
  verify: (message: Uint8Array, signature: Uint8Array) => Promise<boolean>;
}> {
  const webCryptoSupported = await isWebCryptoEd25519Supported();
  
  if (webCryptoSupported) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        toArrayBuffer(publicKey),
        { name: 'Ed25519' },
        false,
        ['verify']
      );
      
      return {
        verify: async (message: Uint8Array, signature: Uint8Array) => {
          return await crypto.subtle.verify(
            { name: 'Ed25519' },
            cryptoKey,
            toArrayBuffer(signature),
            toArrayBuffer(message)
          );
        },
      };
    } catch (error) {
      console.warn('WebCrypto verification failed, falling back to tweetnacl:', error);
    }
  }
  
  // Fallback to tweetnacl
  const nacl = await import('tweetnacl');
  return {
    verify: async (message: Uint8Array, signature: Uint8Array) => {
      return nacl.sign.detached.verify(message, signature, publicKey);
    },
  };
}
