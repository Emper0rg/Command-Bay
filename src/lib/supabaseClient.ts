import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { TrackerStoreData } from '../types/tracker';
import { clearAllLocalData } from './idbStore';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

export const turnstileSiteKey =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function sendEmailOtp(
  email: string,
  captchaToken?: string | null,
  ageConfirmed = false,
) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: window.location.origin,
      ...(ageConfirmed
        ? {
            data: {
              age_confirmed_13_plus: true,
              privacy_accepted_at: new Date().toISOString(),
            },
          }
        : {}),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'email',
  });
  if (error) throw error;
  return data;
}

export function toSafeAuthError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  if (msg.includes('rate') || msg.includes('too many') || msg.includes('429')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (msg.includes('expired') || msg.includes('invalid') || msg.includes('token')) {
    return 'That verification code is invalid or expired.';
  }
  if (msg.includes('captcha')) {
    return 'Verification check failed. Please complete the challenge again.';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Network unavailable. Check your connection and try again.';
  }
  return fallback;
}

export async function signOutUser() {
  try {
    if (supabase) {
      try {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const { data } = await supabase.auth.getUser();
          const uid = data.user?.id;
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            if (uid) {
              await supabase
                .from('push_subscriptions')
                .delete()
                .eq('user_id', uid)
                .eq('endpoint', sub.endpoint);
            }
            await sub.unsubscribe();
          }
        }
      } catch {
        // Proceed with sign-out even if push cleanup fails
      }
      await supabase.auth.signOut();
    }
  } finally {
    await clearAllLocalData();
  }
}

export async function getCurrentUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function pullRemoteWorkspace(userId: string): Promise<{
  data: TrackerStoreData;
  updatedAt: string;
} | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_workspaces')
    .select('payload, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data || !data.payload) return null;
  return {
    data: data.payload as TrackerStoreData,
    updatedAt: data.updated_at as string,
  };
}

export async function pushRemoteWorkspace(
  userId: string,
  payload: TrackerStoreData,
): Promise<string> {
  if (!supabase) throw new Error('Supabase not configured');
  const now = new Date().toISOString();
  const { error } = await supabase.from('user_workspaces').upsert(
    {
      user_id: userId,
      payload,
      updated_at: now,
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;
  return now;
}
