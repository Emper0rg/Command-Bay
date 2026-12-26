/**
 * Zero-dependency Web Push sender for Cloudflare Workers using Web Crypto:
 * - RFC 8292 VAPID ES256 Authorization JWT
 * - RFC 8291 aes128gcm content encryption (ECDH P-256 + HKDF + AES-128-GCM)
 */

export interface WebPushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface VapidCredentials {
  publicKey: string; // base64url uncompressed 65-byte P-256 point (0x04 || x || y)
  privateKey: string; // base64url 32-byte raw ECDSA P-256 private scalar
  subject: string; // mailto:... or https://...
}

export interface PushSendResult {
  ok: boolean;
  status: number;
  gone: boolean;
}

const textEncoder = new TextEncoder();

export function base64UrlDecode(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

async function hkdfExtractAndExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const input = concatBytes(info, new Uint8Array([1]));
  const okm = await hmacSha256(prk, input);
  return okm.slice(0, length);
}

async function buildVapidJwt(
  endpoint: string,
  vapid: VapidCredentials,
): Promise<string> {
  const pubBytes = base64UrlDecode(vapid.publicKey.trim());
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
    throw new Error('Invalid VAPID public key format');
  }
  const x = base64UrlEncode(pubBytes.slice(1, 33));
  const y = base64UrlEncode(pubBytes.slice(33, 65));
  const d = vapid.privateKey.trim();

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const audience = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const headerB64 = base64UrlEncode(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claimsB64 = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ aud: audience, exp, sub: vapid.subject })),
  );
  const unsigned = `${headerB64}.${claimsB64}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    textEncoder.encode(unsigned),
  );
  const sigB64 = base64UrlEncode(new Uint8Array(sigBuf));
  return `${unsigned}.${sigB64}`;
}

export async function encryptWebPushPayload(
  payloadJson: string,
  sub: WebPushSubscriptionRecord,
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlDecode(sub.p256dh);
  const authSecretBytes = base64UrlDecode(sub.auth);
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 4) {
    throw new Error('Invalid subscriber p256dh key');
  }
  if (authSecretBytes.length !== 16) {
    throw new Error('Invalid subscriber auth secret');
  }

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPublicBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', asKeyPair.publicKey),
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  const keyInfo = concatBytes(
    textEncoder.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes,
  );
  const ikm = await hkdfExtractAndExpand(authSecretBytes, sharedSecret, keyInfo, 32);

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  const cek = await hkdfExtractAndExpand(
    salt,
    ikm,
    textEncoder.encode('Content-Encoding: aes128gcm\0'),
    16,
  );
  const nonce = await hkdfExtractAndExpand(
    salt,
    ikm,
    textEncoder.encode('Content-Encoding: nonce\0'),
    12,
  );

  const plaintext = concatBytes(textEncoder.encode(payloadJson), new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(cek),
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  );
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce) },
      aesKey,
      toArrayBuffer(plaintext),
    ),
  );

  // RFC 8291 / 8188 aes128gcm header: salt(16) || rs(4) || idlen(1) || as_pub(65)
  const header = new Uint8Array(16 + 4 + 1 + asPublicBytes.length);
  header.set(salt, 0);
  const view = new DataView(header.buffer);
  view.setUint32(16, 4096, false);
  header[20] = asPublicBytes.length;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

export async function sendWebPush(
  sub: WebPushSubscriptionRecord,
  payload: Record<string, unknown>,
  vapid: VapidCredentials,
  urgency: 'very-low' | 'low' | 'normal' | 'high' = 'normal',
): Promise<PushSendResult> {
  const jwt = await buildVapidJwt(sub.endpoint, vapid);
  const bodyBytes = await encryptWebPushPayload(JSON.stringify(payload), sub);

  const resp = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey.trim()}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '3600',
      Urgency: urgency,
    },
    body: toArrayBuffer(bodyBytes),
    signal: AbortSignal.timeout(8000),
  });

  return {
    ok: resp.ok,
    status: resp.status,
    gone: resp.status === 404 || resp.status === 410,
  };
}
