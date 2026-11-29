/**
 * Capsule verification module
 * 
 * Verifies the integrity and authenticity of a capsule by:
 * 1. Checking all artifact hashes match the manifest
 * 2. Verifying the hash chain is intact
 * 3. Verifying the Ed25519 signature over the manifest
 * 
 * This module is designed to work in both browser and Node.js environments,
 * and can be bundled as a standalone IIFE for the static verify page.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '../crypto/hash';
import { canonicalJSON } from '../crypto/canonical';
import { createVerifier } from '../crypto/sign';

export interface VerificationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  details: {
    capsuleId?: string;
    createdAt?: string;
    artifactCount?: number;
    chainRoot?: string;
    signatureBackend?: string;
  };
}

export interface CapsuleManifest {
  version: string;
  capsuleId: string;
  createdAt: string;
  artifacts: Array<{
    id: string;
    filename: string;
    sha256: string;
    size: number;
    mimeType: string;
  }>;
  chain: {
    root: string;
    links: string[];
  };
  signature: {
    algorithm: string;
    publicKey: string;
    keyId?: string;
    signature: string;
  };
}

/**
 * Verify a capsule from a ZIP file
 */
export async function verifyCapsule(zipBlob: Blob): Promise<VerificationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const details: VerificationResult['details'] = {};

  try {
    // Import JSZip dynamically to avoid bundling issues
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(zipBlob);

    // Extract and parse manifest
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) {
      errors.push('Missing manifest.json');
      return { valid: false, errors, warnings, details };
    }

    const manifestText = await manifestFile.async('text');
    const manifest: CapsuleManifest = JSON.parse(manifestText);

    details.capsuleId = manifest.capsuleId;
    details.createdAt = manifest.createdAt;
    details.artifactCount = manifest.artifacts.length;
    details.chainRoot = manifest.chain.root;

    // Verify each artifact
    for (const artifact of manifest.artifacts) {
      const file = zip.file(`artifacts/${artifact.filename}`);
      if (!file) {
        errors.push(`Missing artifact: ${artifact.filename}`);
        continue;
      }

      const fileData = await file.async('uint8array');
      
      // Check size
      if (fileData.length !== artifact.size) {
        errors.push(
          `Size mismatch for ${artifact.filename}: expected ${artifact.size}, got ${fileData.length}`
        );
        continue;
      }

      // Check hash
      const hash = sha256(fileData);
      const hashHex = bytesToHex(hash);
      if (hashHex !== artifact.sha256) {
        errors.push(
          `Hash mismatch for ${artifact.filename}: expected ${artifact.sha256}, got ${hashHex}`
        );
      }
    }

    // Verify hash chain.
    //
    // chain_i = SHA256(bytes_i || chain_{i-1}) over the RAW artifact bytes, per
    // TEST_VECTORS.md section 2. This must match crypto/chain.ts exactly, or a
    // capsule built correctly would be rejected by its own verifier.
    if (errors.length === 0) {
      let prevChain = new Uint8Array(32); // chain_0 = 32 zero bytes

      for (let i = 0; i < manifest.artifacts.length; i++) {
        const artifact = manifest.artifacts[i]!;
        const file = zip.file(`artifacts/${artifact.filename}`);
        if (!file) continue;

        const fileData = await file.async('uint8array');

        const combined = new Uint8Array(fileData.length + prevChain.length);
        combined.set(fileData, 0);
        combined.set(prevChain, fileData.length);

        const chainHash = sha256(combined);
        const chainHex = bytesToHex(chainHash);

        if (chainHex !== manifest.chain.links[i]) {
          errors.push(
            `Chain link ${i} mismatch: expected ${manifest.chain.links[i]}, got ${chainHex}`
          );
          break;
        }

        prevChain = chainHash;
      }

      // Verify chain root
      const computedRoot = bytesToHex(prevChain);
      if (computedRoot !== manifest.chain.root) {
        errors.push(
          `Chain root mismatch: expected ${manifest.chain.root}, got ${computedRoot}`
        );
      }
    }

    // Verify signature
    if (errors.length === 0 && manifest.signature.algorithm === 'Ed25519') {
      try {
        const publicKey = hexToBytes(manifest.signature.publicKey);
        const signature = hexToBytes(manifest.signature.signature);

        // Create manifest without signature for verification
        const manifestForSigning: Omit<CapsuleManifest, 'signature'> = {
          version: manifest.version,
          capsuleId: manifest.capsuleId,
          createdAt: manifest.createdAt,
          artifacts: manifest.artifacts,
          chain: manifest.chain,
        };

        const manifestBytes = new TextEncoder().encode(canonicalJSON(manifestForSigning));
        const verifier = await createVerifier(publicKey);
        const signatureValid = await verifier.verify(manifestBytes, signature);

        if (!signatureValid) {
          errors.push('Invalid signature');
        } else {
          details.signatureBackend = 'verified';
        }
      } catch (error) {
        errors.push(`Signature verification failed: ${error}`);
      }
    }

    // Check for extra files
    const expectedFiles = new Set([
      'manifest.json',
      'hash_report.txt',
      'README.md',
      // Derived after sealing: rendered from the finished manifest and therefore
      // not part of the hash chain. One certificate, plus the summary page.
      'certificate.html',
      ...manifest.artifacts.map((a) => `artifacts/${a.filename}`),
    ]);

    zip.forEach((relativePath, entry) => {
      // Directory entries are bookkeeping, not content. Reporting them as
      // unexpected files would put a warning on every correctly built capsule.
      if (entry.dir) return;
      if (!expectedFiles.has(relativePath)) {
        warnings.push(`Unexpected file in capsule: ${relativePath}`);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details,
    };
  } catch (error) {
    errors.push(`Verification failed: ${error}`);
    return { valid: false, errors, warnings, details };
  }
}

/**
 * Quick verification that only checks hashes (no signature verification)
 */
export async function quickVerify(zipBlob: Blob): Promise<VerificationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const details: VerificationResult['details'] = {};

  try {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(zipBlob);

    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) {
      errors.push('Missing manifest.json');
      return { valid: false, errors, warnings, details };
    }

    const manifestText = await manifestFile.async('text');
    const manifest: CapsuleManifest = JSON.parse(manifestText);

    details.capsuleId = manifest.capsuleId;
    details.createdAt = manifest.createdAt;
    details.artifactCount = manifest.artifacts.length;

    // Only verify artifact hashes
    for (const artifact of manifest.artifacts) {
      const file = zip.file(`artifacts/${artifact.filename}`);
      if (!file) {
        errors.push(`Missing artifact: ${artifact.filename}`);
        continue;
      }

      const fileData = await file.async('uint8array');
      const hash = sha256(fileData);
      const hashHex = bytesToHex(hash);

      if (hashHex !== artifact.sha256) {
        errors.push(`Hash mismatch for ${artifact.filename}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details,
    };
  } catch (error) {
    errors.push(`Quick verification failed: ${error}`);
    return { valid: false, errors, warnings, details };
  }
}
