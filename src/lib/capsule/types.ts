/**
 * Shared capsule manifest type.
 *
 * One definition used by both the builder and the verifier. Previously each
 * kept its own copy and they had already drifted (keyId optional in one),
 * which is exactly how a builder/verifier mismatch starts.
 */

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
    /** First 16 hex chars of SHA256(public key). Shown on the certificate Part B. */
    keyId?: string;
    signature: string;
  };
}
