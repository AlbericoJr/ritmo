import { getSupabase } from './supabase.ts';
import { PUSH_PUBLIC_KEY } from './push-key.ts';

export type PushStore = {
  hasSubscription: (owner: string, endpoint: string) => Promise<boolean>;
  upsertSubscription: (owner: string, endpoint: string, p256dh: string, authKey: string) => Promise<void>;
  deleteSubscription: (owner: string, endpoint: string) => Promise<void>;
};

const defaultStore: PushStore = {
  async hasSubscription(owner, endpoint) {
    const { data, error } = await getSupabase()
      .from('ritmo_push_subscriptions')
      .select('id')
      .eq('user_id', owner)
      .eq('endpoint', endpoint)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  },
  async upsertSubscription(owner, endpoint, p256dh, authKey) {
    const { error } = await getSupabase()
      .from('ritmo_push_subscriptions')
      .upsert(
        { user_id: owner, endpoint, p256dh, auth_key: authKey },
        { onConflict: 'user_id,endpoint' },
      );
    if (error) throw error;
  },
  async deleteSubscription(owner, endpoint) {
    const { error } = await getSupabase()
      .from('ritmo_push_subscriptions')
      .delete()
      .eq('user_id', owner)
      .eq('endpoint', endpoint);
    if (error) throw error;
  },
};

export function supportedPush(registration: ServiceWorkerRegistration | null) {
  return !!registration?.active && 'Notification' in window && 'PushManager' in window;
}

const PUSH_FLAG = '/.ritmo-push-enabled';

async function setDeviceFlag(enabled: boolean) {
  const cache = await caches.open('ritmo-device');
  if (enabled) await cache.put(PUSH_FLAG, new Response('enabled'));
  else await cache.delete(PUSH_FLAG);
}

export async function deviceFlagEnabled() {
  if (!('caches' in window)) return false;
  return !!(await (await caches.open('ritmo-device')).match(PUSH_FLAG));
}

export function keyBytes(key: string) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

function subscriptionUsesCurrentKey(subscription: PushSubscription) {
  const current = subscription.options.applicationServerKey;
  if (!current) return false;
  const expected = keyBytes(PUSH_PUBLIC_KEY);
  const actual = new Uint8Array(current);
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index]);
}

/**
 * A subscription created under an older VAPID key can never receive pushes
 * signed with the current one, and the push service answers 401/403 forever
 * instead of expiring it. Replace it instead of reusing it blindly.
 */
async function currentSubscription(registration: ServiceWorkerRegistration) {
  const existing = await registration.pushManager.getSubscription();
  if (existing && subscriptionUsesCurrentKey(existing)) return existing;
  if (existing) await existing.unsubscribe().catch(() => {});
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(PUSH_PUBLIC_KEY),
  });
}

async function saveSubscription(owner: string, subscription: PushSubscription, store: PushStore = defaultStore) {
  const data = subscription.toJSON();
  if (!data.keys?.p256dh || !data.keys.auth) throw new Error('Invalid browser subscription');
  await store.upsertSubscription(owner, subscription.endpoint, data.keys.p256dh, data.keys.auth);
}

export async function enableDevicePush(
  registration: ServiceWorkerRegistration,
  owner: string,
  store: PushStore = defaultStore,
) {
  // The permission request must start in the user gesture that activates the button.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') throw new Error('permission-denied');
  const subscription = await currentSubscription(registration);
  await saveSubscription(owner, subscription, store);
  await setDeviceFlag(true);
}

export async function unsubscribeDevicePush(registration?: ServiceWorkerRegistration) {
  if ('caches' in window) await setDeviceFlag(false);
  if (!registration || !('pushManager' in registration)) return;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  return subscription.endpoint;
}

export async function disableDevicePush(
  registration: ServiceWorkerRegistration,
  owner: string,
  store: PushStore = defaultStore,
) {
  const endpoint = await unsubscribeDevicePush(registration);
  if (!endpoint) return;
  await store.deleteSubscription(owner, endpoint);
}

export async function devicePushEnabled(
  registration: ServiceWorkerRegistration,
  owner: string,
  store: PushStore = defaultStore,
) {
  if (!supportedPush(registration) || Notification.permission !== 'granted') return false;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription || !subscriptionUsesCurrentKey(subscription)) return false;
  if (!await deviceFlagEnabled()) return false;
  return store.hasSubscription(owner, subscription.endpoint);
}

/**
 * Self-heal on app open. Subscriptions rotate (pushsubscriptionchange),
 * endpoints expire and get deleted server-side, and the local consent flag
 * lives in Cache Storage, which the browser may evict. Any of those used to
 * stop reminders silently until the user happened to re-enable them in
 * settings. When permission is granted and the user had opted in (flag set,
 * or a live subscription/row proving a past opt-in), rebuild whatever piece
 * is missing. Returns whether reminders are armed on this device.
 */
export async function reconcileDevicePush(
  registration: ServiceWorkerRegistration,
  owner: string,
  store: PushStore = defaultStore,
) {
  if (!supportedPush(registration) || Notification.permission !== 'granted') return false;
  const flag = await deviceFlagEnabled();
  const existing = await registration.pushManager.getSubscription();
  if (!flag && !existing) return false;
  if (!flag && existing) {
    // A live subscription with no local flag only proves opt-in if this account owns its server row.
    const owned = await store.hasSubscription(owner, existing.endpoint);
    if (!owned) return false;
    if (!subscriptionUsesCurrentKey(existing)) {
      const replacement = await currentSubscription(registration);
      await saveSubscription(owner, replacement, store);
    }
    await setDeviceFlag(true);
    return true;
  }
  const subscription = await currentSubscription(registration);
  const exists = await store.hasSubscription(owner, subscription.endpoint);
  if (!exists) await saveSubscription(owner, subscription, store);
  return true;
}
