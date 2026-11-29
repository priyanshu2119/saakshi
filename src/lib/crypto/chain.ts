/**
 * Hash chain implementation for tamper-evident capsule sealing
 * 
 * Each artifact is hashed individually, then chained together so that
 * any modification to any artifact breaks the entire chain.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from './hash';

export interface Artifact {
  id: string;
  data: Uint8Array;
}

export interface ChainResult {
  /** Individual SHA-256 hashes of each artifact */
  sha256: string[];
  /** Chain hashes: chain[i] = SHA256(sha256[i] || chain[i-1]) */
  chain: string[];
  /** Root hash (final chain value) */
  root: string;
}

/**
 * Build a hash chain from a sequence of artifacts
 * 
 * The chain is constructed as:
 * - chain[0] = SHA256(sha256[0] || 0x00...00)  (32 zero bytes)
 * - chain[i] = SHA256(sha256[i] || chain[i-1])
 * 
 * This ensures that any modification to any artifact breaks the entire chain.
 */
export function chainArtifacts(artifacts: Artifact[]): ChainResult {
  if (artifacts.length === 0) {
    return {
      sha256: [],
      chain: [],
      root: bytesToHex(new Uint8Array(32)),
    };
  }

  const sha256Hashes: string[] = [];
  const chainHashes: string[] = [];

  // Build the plain hashes and the chain in one pass.
  //
  // The chained input is the ARTIFACT BYTES followed by the previous chain
  // value, exactly as TEST_VECTORS.md section 2 specifies. Chaining the
  // artifact's hash instead would still produce a self-consistent chain, so
  // nothing except the published vectors would catch the mistake.
  let prevChain = new Uint8Array(32); // chain_0 = 32 zero bytes

  for (const artifact of artifacts) {
    sha256Hashes.push(bytesToHex(sha256(artifact.data)));

    const combined = new Uint8Array(artifact.data.length + prevChain.length);
    combined.set(artifact.data, 0);
    combined.set(prevChain, artifact.data.length);

    const chainHash = sha256(combined);
    chainHashes.push(bytesToHex(chainHash));
    prevChain = chainHash;
  }

  return {
    sha256: sha256Hashes,
    chain: chainHashes,
    root: chainHashes[chainHashes.length - 1]!,
  };
}

/**
 * Verify a hash chain against a sequence of artifacts
 * 
 * Returns true if the chain is valid, false otherwise.
 */
export function verifyChain(artifacts: Artifact[], expected: ChainResult): boolean {
  const actual = chainArtifacts(artifacts);
  
  if (actual.sha256.length !== expected.sha256.length) {
    return false;
  }
  
  for (let i = 0; i < actual.sha256.length; i++) {
    if (actual.sha256[i] !== expected.sha256[i]) {
      return false;
    }
    if (actual.chain[i] !== expected.chain[i]) {
      return false;
    }
  }
  
  return actual.root === expected.root;
}
