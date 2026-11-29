# Known-answer tests (generated and checked with Python hashlib / cryptography on 27 Nov 2026)

If your code does not reproduce these byte-for-byte, your code is wrong. Do NOT change a vector to make a test pass.

## 1. SHA-256
SHA256("abc") = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad

## 2. Hash chain
Rule: chain_0 = 32 zero bytes. chain_i = SHA256( bytes_i || chain_{i-1} ) where chain_{i-1} is the RAW 32 bytes (not the hex string). sha256_i = SHA256(bytes_i) (plain).

genesis = 0000000000000000000000000000000000000000000000000000000000000000

| i | id | bytes (UTF-8) | sha256_i | chain_i |
|---|---|---|---|---|
| 1 | notice_text | NOTICE | dfb14fbb9e7d095209ec4cfd621069437bf9c442ff9de9d4ce889781bd0fefcf | c1d523ba5a89da083eecd4fefc2fb805077ddcdfff8e03d9603c306525846b7a |
| 2 | assent_av | ASSENT | 3f23c253d9794757ec01bbf63418863d6d869a10b9c1cd4df2f0d972d4860c66 | 96297b2d37df745217f46b06b3209c10c8da743d93d5f9d44830906874636a93 |
| 3 | teachback_1_av | TEACHBACK | 2a5396f56eff5c779d080b5cfb1cbd991a0b0c87e3334b5c32f9b1361624454a | 4899a517f1a29dcc73c8324fa014366017161639178b787e555593a2e152f4c5 |

root_chain = 4899a517f1a29dcc73c8324fa014366017161639178b787e555593a2e152f4c5
Tamper test: change "ASSENT" to "ASSENt" -> chain_2 and every later chain value must change; sha256_1 must NOT change; verifier must name artifact seq 2 as the first mismatch.

## 3. Ed25519 (RFC 8032, section 7.1, TEST 1)
secret key (seed, hex): 9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60
public key (hex):       d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a
message: empty (0 bytes)
signature (hex): e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b
tweetnacl note: nacl.sign.keyPair.fromSeed(seed) gives secretKey = seed||publicKey (64 bytes). nacl.sign.detached(msg, secretKey) must equal the signature above. Verify with nacl.sign.detached.verify(msg, sig, publicKey).
Negative test: flip one bit of the signature -> verify must return false.

## 4. Canonical JSON (RFC 8785, JCS)
Input {"b":2,"a":1,"c":{"z":true,"y":null}} -> {"a":1,"b":2,"c":{"y":null,"z":true}}
Rules: keys sorted by UTF-16 code units, no whitespace, UTF-8 output. Use the `canonicalize` package. Never JSON.stringify for anything that is hashed or signed.

## 5. Loan math (reducing balance, monthly)
P = 50000, annual rate 24% (r = 0.02 per month), n = 24
EMI = P*r*(1+r)^n / ((1+r)^n - 1) = 2643.55 -> display ₹2,644
Total repayment (24 x 2,644) = ₹63,456; interest paid = ₹13,456
Hindi words for 2644: दो हज़ार छह सौ चौवालीस. Colloquial: छब्बीस सौ चौवालीस.

## 6. Time format for the certificate
Date DD/MM/YYYY and time HH:mm in 24-hour IST (Asia/Kolkata). Example: 2026-11-29T09:05:00Z -> 29/11/2026 14:35.
