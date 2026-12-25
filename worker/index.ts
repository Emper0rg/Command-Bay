import { sendWebPush, type WebPushSubscriptionRecord } from './webpush';

interface StoredSubscription extends WebPushSubscriptionRecord {
  id: string;
  user_id: string;
}

interface WorkspaceRow {
  user_id: string;
  payload: {
    items?: Array<{
      id: string;
      kind?: string;
      title?: string;
      status?: string;
      dueAt?: string | null;
      repeat?: string;
    }>;
  } | null;
}

type WorkerRuntimeEnv = Env & {
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
};

type ReminderStage = 'soon' | 'due';

function sanitizeTaskTitle(raw: string | undefined): string {
  const cleaned = (raw ?? 'your task').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'your task';
  return cleaned.length > 64 ? `${cleaned.slice(0, 61)}...` : cleaned;
}

function buildFriendlyReminder(title: string | undefined, stage: ReminderStage, minsLeft: number) {
  const safeTitle = sanitizeTaskTitle(title);
  if (stage === 'soon') {
    const mins = Math.max(1, Math.round(minsLeft));
    return {
      title: `Heads up · "${safeTitle}"`,
      body: `Due in ${mins} min — are you on it? Open COMMAND Bay to stay ahead and tick it off.`,
      tag: `cmd-soon-${safeTitle}`,
      url: '/?view=tasks',
    };
  }
  return {
    title: `Time to wrap up · "${safeTitle}"`,
    body: `It's due now — check in on "${safeTitle}" and claim your progress ring boost.`,
    tag: `cmd-due-${safeTitle}`,
    url: '/?view=tasks',
  };
}

async function supabaseServiceFetch(
  env: WorkerRuntimeEnv,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const baseUrl = env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  const headers = new Headers(init.headers);
  headers.set('apikey', serviceKey);
  headers.set('Authorization', `Bearer ${serviceKey}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${baseUrl}/rest/v1/${path}`, { ...init, headers });
}

async function claimDispatchSlot(
  env: WorkerRuntimeEnv,
  userId: string,
  taskId: string,
  stage: ReminderStage,
  dueAt: string,
): Promise<boolean> {
  const resp = await supabaseServiceFetch(
    env,
    'push_dispatch_log?on_conflict=user_id,task_id,stage,due_at',
    {
      method: 'POST',
      headers: {
        Prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify({
        user_id: userId,
        task_id: taskId,
        stage,
        due_at: dueAt,
      }),
    },
  );
  if (!resp.ok) {
    return false;
  }
  const rows = (await resp.json()) as unknown[];
  return Array.isArray(rows) && rows.length > 0;
}

async function dispatchDueTaskReminders(env: WorkerRuntimeEnv): Promise<void> {
  if (
    !env.SUPABASE_URL ||
    !env.SUPABASE_SERVICE_ROLE_KEY ||
    !env.VAPID_PUBLIC_KEY ||
    !env.VAPID_PRIVATE_KEY
  ) {
    console.log(
      JSON.stringify({
        event: 'push_cron_skipped',
        reason: 'missing_secrets_or_config',
      }),
    );
    return;
  }

  const subsResp = await supabaseServiceFetch(
    env,
    'push_subscriptions?select=id,user_id,endpoint,p256dh,auth',
  );
  if (!subsResp.ok) {
    console.error(
      JSON.stringify({
        event: 'push_cron_error',
        step: 'fetch_subscriptions',
        status: subsResp.status,
      }),
    );
    return;
  }

  const subscriptions = (await subsResp.json()) as StoredSubscription[];
  if (!subscriptions.length) {
    console.log(JSON.stringify({ event: 'push_cron_ok', subscribedUsers: 0, sentCount: 0 }));
    return;
  }

  const subsByUser = new Map<string, StoredSubscription[]>();
  for (const sub of subscriptions) {
    const list = subsByUser.get(sub.user_id) ?? [];
    list.push(sub);
    subsByUser.set(sub.user_id, list);
  }

  const userIds = Array.from(subsByUser.keys()).filter((id) =>
    /^[0-9a-f-]{36}$/i.test(id),
  );
  if (!userIds.length) {
    console.log(JSON.stringify({ event: 'push_cron_ok', subscribedUsers: 0, sentCount: 0 }));
    return;
  }
  const wsResp = await supabaseServiceFetch(
    env,
    `user_workspaces?select=user_id,payload&user_id=in.(${userIds.join(',')})`,
  );

  if (!wsResp.ok) {
    console.error(
      JSON.stringify({
        event: 'push_cron_error',
        step: 'fetch_workspaces',
        status: wsResp.status,
      }),
    );
    return;
  }

  const workspaces = (await wsResp.json()) as WorkspaceRow[];
  const nowMs = Date.now();
  const vapid = {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || 'mailto:support@command-bay.guru-vishnu798.workers.dev',
  };

  let sentCount = 0;
  let staleRemoved = 0;

  for (const ws of workspaces) {
    const userSubs = subsByUser.get(ws.user_id);
    const items = ws.payload?.items;
    if (!userSubs?.length || !Array.isArray(items)) continue;

    for (const item of items) {
      if (
        item.kind !== 'task' ||
        item.status === 'done' ||
        item.status === 'dropped' ||
        !item.dueAt
      ) {
        continue;
      }

      const dueMs = Date.parse(item.dueAt);
      if (Number.isNaN(dueMs)) continue;

      const diffMins = (dueMs - nowMs) / 60_000;
      let stage: ReminderStage | null = null;
      // Upcoming nudge when due in 5..45 minutes; due-now nudge around -20..5 minutes
      if (diffMins > 5 && diffMins <= 45) {
        stage = 'soon';
      } else if (diffMins >= -20 && diffMins <= 5) {
        stage = 'due';
      }
      if (!stage) continue;

      const claimed = await claimDispatchSlot(
        env,
        ws.user_id,
        item.id,
        stage,
        item.dueAt,
      );
      if (!claimed) continue;

      const message = buildFriendlyReminder(item.title, stage, diffMins);
      const urgency = stage === 'due' ? 'high' : 'normal';

      for (const sub of userSubs) {
        try {
          const result = await sendWebPush(sub, message, vapid, urgency);
          if (result.ok) {
            sentCount += 1;
          } else if (result.gone) {
            staleRemoved += 1;
            await supabaseServiceFetch(
              env,
              `push_subscriptions?id=eq.${encodeURIComponent(sub.id)}`,
              { method: 'DELETE' },
            );
          }
        } catch (err) {
          console.error(
            JSON.stringify({
              event: 'push_send_failed',
              error: err instanceof Error ? err.message : 'unknown',
            }),
          );
        }
      }
    }
  }

  console.log(
    JSON.stringify({
      event: 'push_cron_ok',
      subscribedUsers: userIds.length,
      sentCount,
      staleRemoved,
    }),
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await env.ASSETS.fetch(request);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'asset_fetch_error',
          error: err instanceof Error ? err.message : 'unknown',
        }),
      );
      return new Response('Internal server error', { status: 500 });
    }
  },

  async scheduled(
    _controller: ScheduledController,
    env: WorkerRuntimeEnv,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(dispatchDueTaskReminders(env));
  },
} satisfies ExportedHandler<WorkerRuntimeEnv>;
