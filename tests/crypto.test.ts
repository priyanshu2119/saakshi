import { describe, it, expect } from 'vitest';
import nacl from 'tweetnacl';
import { hashString, bytesToHex, hexToBytes } from '../src/lib/crypto/hash';
import { canonicalJSON, canonicalBytes } from '../src/lib/crypto/canonical';
import { chainArtifacts } from '../src/lib/crypto/chain';

const enc = (s: string) => new TextEncoder().encode(s);

// ---------------------------------------------------------------------------
// TEST_VECTORS.md section 1
// ---------------------------------------------------------------------------
describe('SHA-256', () => {
  it('hashes "abc" to the published value', () => {
    expect(hashString('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('round-trips hex to bytes and back', () => {
    const hex = 'deadbeef00ff';
    expect(bytesToHex(hexToBytes(hex))).toBe(hex);
  });
});

// ---------------------------------------------------------------------------
// TEST_VECTORS.md section 2
//
// chain_i = SHA256(bytes_i || chain_{i-1}), chain_0 = 32 zero bytes.
// The chained input is the ARTIFACT BYTES, not the artifact's hash. Getting this
// wrong still produces a self-consistent chain, so only these vectors catch it.
// ---------------------------------------------------------------------------
describe('hash chain', () => {
  const artifacts = [
    { id: 'notice_text', data: enc('NOTICE') },
    { id: 'assent_av', data: enc('ASSENT') },
    { id: 'teachback_1_av', data: enc('TEACHBACK') },
  ];

  const expectedSha = [
    'dfb14fbb9e7d095209ec4cfd621069437bf9c442ff9de9d4ce889781bd0fefcf',
    '3f23c253d9794757ec01bbf63418863d6d869a10b9c1cd4df2f0d972d4860c66',
    '2a5396f56eff5c779d080b5cfb1cbd991a0b0c87e3334b5c32f9b1361624454a',
  ];

  const expectedChain = [
    'c1d523ba5a89da083eecd4fefc2fb805077ddcdfff8e03d9603c306525846b7a',
    '96297b2d37df745217f46b06b3209c10c8da743d93d5f9d44830906874636a93',
    '4899a517f1a29dcc73c8324fa014366017161639178b787e555593a2e152f4c5',
  ];

  it('reproduces the plain sha256 values', () => {
    expect(chainArtifacts(artifacts).sha256).toEqual(expectedSha);
  });

  it('reproduces the chain values', () => {
    expect(chainArtifacts(artifacts).chain).toEqual(expectedChain);
  });

  it('reproduces the published root', () => {
    expect(chainArtifacts(artifacts).root).toBe(
      '4899a517f1a29dcc73c8324fa014366017161639178b787e555593a2e152f4c5'
    );
  });

  it('tampering with artifact 2 changes chain 2 onward but not earlier hashes', () => {
    const tampered = [
      artifacts[0]!,
      { id: 'assent_av', data: enc('ASSENt') },
      artifacts[2]!,
    ];
    const before = chainArtifacts(artifacts);
    const after = chainArtifacts(tampered);

    // The first artifact is untouched, so its plain hash must not move.
    expect(after.sha256[0]).toBe(before.sha256[0]);
    expect(after.chain[0]).toBe(before.chain[0]);

    // The tampered artifact and everything after it must change.
    expect(after.sha256[1]).not.toBe(before.sha256[1]);
    expect(after.chain[1]).not.toBe(before.chain[1]);
    expect(after.chain[2]).not.toBe(before.chain[2]);
  });

  it('is order sensitive', () => {
    const swapped = [artifacts[1]!, artifacts[0]!, artifacts[2]!];
    expect(chainArtifacts(swapped).root).not.toBe(chainArtifacts(artifacts).root);
  });
});

// ---------------------------------------------------------------------------
// TEST_VECTORS.md section 3 — RFC 8032 section 7.1 TEST 1
// ---------------------------------------------------------------------------
describe('Ed25519 (RFC 8032 TEST 1)', () => {
  const seed = hexToBytes('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60');
  const expectedPublic = 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a';
  const expectedSignature =
    'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b';

  it('derives the published public key from the seed', () => {
    const pair = nacl.sign.keyPair.fromSeed(seed);
    expect(bytesToHex(pair.publicKey)).toBe(expectedPublic);
  });

  it('signs the empty message to the published signature', () => {
    const pair = nacl.sign.keyPair.fromSeed(seed);
    const signature = nacl.sign.detached(new Uint8Array(0), pair.secretKey);
    expect(bytesToHex(signature)).toBe(expectedSignature);
  });

  it('verifies the published signature', () => {
    const pair = nacl.sign.keyPair.fromSeed(seed);
    const ok = nacl.sign.detached.verify(
      new Uint8Array(0),
      hexToBytes(expectedSignature),
      pair.publicKey
    );
    expect(ok).toBe(true);
  });

  it('rejects a signature with one bit flipped', () => {
    const pair = nacl.sign.keyPair.fromSeed(seed);
    const bad = hexToBytes(expectedSignature);
    bad[0] = (bad[0] ?? 0) ^ 0x01;
    expect(nacl.sign.detached.verify(new Uint8Array(0), bad, pair.publicKey)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// TEST_VECTORS.md section 4 — RFC 8785 JCS
// ---------------------------------------------------------------------------
describe('canonical JSON (RFC 8785)', () => {
  it('sorts keys and removes whitespace', () => {
    const input = { b: 2, a: 1, c: { z: true, y: null } };
    expect(canonicalJSON(input)).toBe('{"a":1,"b":2,"c":{"y":null,"z":true}}');
  });

  it('produces identical bytes regardless of insertion order', () => {
    const one = { z: 1, a: { y: 2, x: 3 } };
    const two = { a: { x: 3, y: 2 }, z: 1 };
    expect(bytesToHex(canonicalBytes(one))).toBe(bytesToHex(canonicalBytes(two)));
  });

  it('preserves array order', () => {
    expect(canonicalJSON([3, 1, 2])).toBe('[3,1,2]');
  });
});