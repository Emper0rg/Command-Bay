import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  advanceDueDate,
  computeItemProgress,
  createEmptyStoreData,
  createSeedData,
  isTaskOverdue,
  stripLegacySeedWorkspace,
} from '../src/data/seed.ts';
import { encryptWebPushPayload } from '../worker/webpush.ts';
import { dispatchDueTaskReminders } from '../worker/index.ts';

function toBase64Url(buf: Uint8Array): string {
  return Buffer.from(buf).toString('base64url');
}

function fromBase64Url(str: string): Buffer {
  return Buffer.from(str, 'base64url');
}

test('createEmptyStoreData starts blank with onboarding enabled', () => {
  const empty = createEmptyStoreData();
  assert.equal(empty.items.length, 0);
  assert.equal(empty.completionLogs.length, 0);
  assert.deepEqual(empty.journalEntries, {});
  assert.equal(empty.onboardingDismissed, false);
});

test('stripLegacySeedWorkspace clears demo seed items but keeps real user items', () => {
  const legacy = createSeedData();
  const stripped = stripLegacySeedWorkspace(legacy);
  assert.equal(stripped.changed, true);
  assert.equal(stripped.data.items.length, 0);

  const custom = createEmptyStoreData();
  custom.items.push({
    id: 'task_custom_1',
    kind: 'task',
    category: 'todo',
    subgroup: null,
    title: 'Real user task',
    notes: '',
    status: 'todo',
    priority: 'medium',
    dueAt: null,
    repeat: 'none',
    steps: [],
    price: null,
    savedAmount: null,
    tier: null,
    link: null,
    tags: [],
    completedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const kept = stripLegacySeedWorkspace(custom);
  assert.equal(kept.changed, false);
  assert.equal(kept.data.items.length, 1);
});

test('computeItemProgress and isTaskOverdue match blueprint rules', () => {
  const past = new Date(Date.now() - 3600_000).toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();

  assert.equal(
    isTaskOverdue({
      id: 't1',
      kind: 'task',
      category: 'todo',
      subgroup: null,
      title: 'Late task',
      notes: '',
      status: 'todo',
      priority: 'high',
      dueAt: past,
      repeat: 'none',
      steps: [],
      price: null,
      savedAmount: null,
      tier: null,
      link: null,
      tags: [],
      completedAt: null,
      createdAt: past,
      updatedAt: past,
    }),
    true,
  );

  assert.equal(
    isTaskOverdue({
      id: 't2',
      kind: 'task',
      category: 'todo',
      subgroup: null,
      title: 'Done task',
      notes: '',
      status: 'done',
      priority: 'high',
      dueAt: past,
      repeat: 'none',
      steps: [],
      price: null,
      savedAmount: null,
      tier: null,
      link: null,
      tags: [],
      completedAt: future,
      createdAt: past,
      updatedAt: future,
    }),
    false,
  );

  assert.equal(
    computeItemProgress({
      id: 'g1',
      kind: 'goal',
      category: 'goal',
      subgroup: null,
      title: 'Goal',
      notes: '',
      status: 'doing',
      priority: 'medium',
      dueAt: null,
      repeat: 'none',
      steps: [
        { id: 's1', title: 'Step 1', done: true },
        { id: 's2', title: 'Step 2', done: false },
        { id: 's3', title: 'Step 3', done: true },
      ],
      price: null,
      savedAmount: null,
      tier: null,
      link: null,
      tags: [],
      completedAt: null,
      createdAt: past,
      updatedAt: past,
    }),
    67,
  );

  assert.equal(
    computeItemProgress({
      id: 'w1',
      kind: 'to_buy',
      category: 'to_buy',
      subgroup: null,
      title: 'Desk',
      notes: '',
      status: 'todo',
      priority: 'low',
      dueAt: null,
      repeat: 'none',
      steps: [],
      price: 1000,
      savedAmount: 1500,
      tier: 'want',
      link: null,
      tags: [],
      completedAt: null,
      createdAt: past,
      updatedAt: past,
    }),
    100,
  );

  const nextDay = advanceDueDate(past, 'daily');
  assert.ok(nextDay && Date.parse(nextDay) > Date.now());
});

test('encryptWebPushPayload produces valid RFC 8291 aes128gcm packet and rejects bad keys', async () => {
  const ecdh = crypto.createECDH('prime256v1');
  const uaPub = ecdh.generateKeys();
  const authSecret = crypto.randomBytes(16);

  const msg = JSON.stringify({ title: 'Heads up', body: 'Due in 15 min' });
  const packet = await encryptWebPushPayload(msg, {
    endpoint: 'https://push.example.test/sub/1',
    p256dh: toBase64Url(uaPub),
    auth: toBase64Url(authSecret),
  });

  // Decode packet per RFC 8291 & decrypt using Node crypto
  const salt = packet.slice(0, 16);
  const rs = new DataView(packet.buffer, packet.byteOffset + 16, 4).getUint32(0, false);
  const idlen = packet[20];
  const asPub = packet.slice(21, 21 + idlen);
  const ciphertext = packet.slice(21 + idlen);
  assert.equal(rs, 4096);
  assert.equal(idlen, 65);

  const shared = ecdh.computeSecret(asPub);
  const prkKey = crypto.createHmac('sha256', authSecret).update(shared).digest();
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]);
  const ikm = crypto.createHmac('sha256', prkKey).update(keyInfo).digest();

  const prk = crypto.createHmac('sha256', salt).update(ikm).digest();
  const cek = crypto
    .createHmac('sha256', prk)
    .update(Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])]))
    .digest()
    .subarray(0, 16);
  const nonce = crypto
    .createHmac('sha256', prk)
    .update(Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])]))
    .digest()
    .subarray(0, 12);

  const encData = ciphertext.slice(0, ciphertext.length - 16);
  const tag = ciphertext.slice(ciphertext.length - 16);
  const decipher = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encData), decipher.final()]);
  assert.equal(decrypted[decrypted.length - 1], 2);
  assert.equal(decrypted.subarray(0, decrypted.length - 1).toString('utf8'), msg);

  await assert.rejects(
    () =>
      encryptWebPushPayload(msg, {
        endpoint: 'https://push.example.test/sub/1',
        p256dh: toBase64Url(Buffer.from([1, 2, 3])),
        auth: toBase64Url(authSecret),
      }),
    /Invalid subscriber p256dh key/,
  );
});

test('dispatchDueTaskReminders batches DB dispatch claims and stale deletions with AbortSignal timeouts', async () => {
  const vapidPair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = vapidPair.privateKey.export({ format: 'jwk' }) as {
    x: string;
    y: string;
    d: string;
  };
  const vapidPubRaw = Buffer.concat([
    Buffer.from([4]),
    fromBase64Url(jwk.x),
    fromBase64Url(jwk.y),
  ]);

  const user1Sub = crypto.createECDH('prime256v1');
  const user1Pub = user1Sub.generateKeys();
  const user1Auth = crypto.randomBytes(16);

  const userId1 = '11111111-1111-4111-8111-111111111111';
  const subIdActive = '22222222-2222-4222-8222-222222222222';
  const subIdGone = '33333333-3333-4333-8333-333333333333';

  const soonDue = new Date(Date.now() + 15 * 60_000).toISOString();
  const dueNow = new Date(Date.now() - 2 * 60_000).toISOString();

  const calls: Array<{ url: string; method: string; hasSignal: boolean; body?: string }> = [];
  const origFetch = globalThis.fetch;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    const bodyText =
      typeof init?.body === 'string' ? init.body : undefined;
    calls.push({ url, method, hasSignal: Boolean(init?.signal), body: bodyText });

    if (url.includes('/rest/v1/push_subscriptions?select=')) {
      return new Response(
        JSON.stringify([
          {
            id: subIdActive,
            user_id: userId1,
            endpoint: 'https://push.active.test/1',
            p256dh: toBase64Url(user1Pub),
            auth: toBase64Url(user1Auth),
          },
          {
            id: subIdGone,
            user_id: userId1,
            endpoint: 'https://push.gone.test/2',
            p256dh: toBase64Url(user1Pub),
            auth: toBase64Url(user1Auth),
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/rest/v1/user_workspaces?')) {
      return new Response(
        JSON.stringify([
          {
            user_id: userId1,
            payload: {
              items: [
                { id: 'task_1', kind: 'task', title: 'Submit report', status: 'todo', dueAt: soonDue },
                { id: 'task_2', kind: 'task', title: 'Call clinic', status: 'todo', dueAt: dueNow },
                { id: 'task_3', kind: 'task', title: 'Already done', status: 'done', dueAt: soonDue },
              ],
            },
          },
        ]),
        { status: 200 },
      );
    }

    if (url.includes('/rest/v1/push_dispatch_log?')) {
      // Echo back bulk-claimed rows (2 candidates, 1 single POST!)
      return new Response(bodyText ?? '[]', { status: 201 });
    }

    if (url === 'https://push.active.test/1') {
      return new Response(null, { status: 201 });
    }

    if (url === 'https://push.gone.test/2') {
      return new Response(null, { status: 410 });
    }

    if (url.includes('/rest/v1/push_subscriptions?id=in.')) {
      return new Response(null, { status: 204 });
    }

    return new Response('Unexpected URL', { status: 500 });
  }) as typeof fetch;

  try {
    await dispatchDueTaskReminders({
      ASSETS: {} as Fetcher,
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
      VAPID_PUBLIC_KEY: toBase64Url(vapidPubRaw),
      VAPID_PRIVATE_KEY: jwk.d,
      VAPID_SUBJECT: 'mailto:test@example.com',
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_PUBLISHABLE_KEY: '',
      VITE_TURNSTILE_SITE_KEY: '',
      VITE_VAPID_PUBLIC_KEY: '',
    });

    // Verify all outgoing fetches include an AbortSignal timeout
    assert.ok(calls.every((c) => c.hasSignal));

    // Verify bulk claim (1 POST with 2 tasks) and bulk stale delete (1 DELETE)
    const dispatchPosts = calls.filter((c) => c.url.includes('push_dispatch_log'));
    assert.equal(dispatchPosts.length, 1);
    const postedRows = JSON.parse(dispatchPosts[0].body ?? '[]') as unknown[];
    assert.equal(postedRows.length, 2);

    const staleDeletes = calls.filter(
      (c) => c.method === 'DELETE' && c.url.includes(`id=in.(${subIdGone})`),
    );
    assert.equal(staleDeletes.length, 1);

    const pushPosts = calls.filter((c) => c.url.startsWith('https://push.'));
    assert.equal(pushPosts.length, 4); // 2 due tasks * 2 device subscriptions
  } finally {
    globalThis.fetch = origFetch;
  }
});
