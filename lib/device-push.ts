import { getSupabase } from './supabase';
import { PUSH_PUBLIC_KEY } from './push-key';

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

function keyBytes(key: string) {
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

async function saveSubscription(owner: string, subscription: PushSubscription) {
  const data = subscription.toJSON();
  if (!data.keys?.p256dh || !data.keys.auth) throw new Error('Invalid browser subscription');
  const { error } = await getSupabase().from('ritmo_push_subscriptions').upsert({
    user_id: owner, endpoint: subscription.endpoint, p256dh: data.keys.p256dh, auth_key: data.keys.auth,
  }, { onConflict: 'user_id,endpoint' });
  if (error) throw error;
}

export async function enableDevicePush(registration: ServiceWorkerRegistration, owner: string) {
  // The permission request must start in the user gesture that activates the button.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') throw new Error('permission-denied');
  const subscription = await currentSubscription(registration);
  await saveSubscription(owner, subscription);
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

export async function disableDevicePush(registration: ServiceWorkerRegistration, owner: string) {
  const endpoint = await unsubscribeDevicePush(registration);
  if (!endpoint) return;
  const { error } = await getSupabase().from('ritmo_push_subscriptions').delete()
    .eq('user_id', owner).eq('endpoint', endpoint);
  if (error) throw error;
}

export async function devicePushEnabled(registration: ServiceWorkerRegistration, owner: string) {
  if (!supportedPush(registration) || Notification.permission !== 'granted') return false;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription || !subscriptionUsesCurrentKey(subscription)) return false;
  if (!await deviceFlagEnabled()) return false;
  const { data, error } = await getSupabase().from('ritmo_push_subscriptions').select('id')
    .eq('user_id', owner).eq('endpoint', subscription.endpoint).maybeSingle();
  if (error) throw error;
  return !!data;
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
export async function reconcileDevicePush(registration: ServiceWorkerRegistration, owner: string) {
  if (!supportedPush(registration) || Notification.permission !== 'granted') return false;
  const flag = await deviceFlagEnabled();
  const existing = await registration.pushManager.getSubscription();
  if (!flag && !existing) return false;
  const subscription = await currentSubscription(registration);
  const { data, error } = await getSupabase().from('ritmo_push_subscriptions').select('id')
    .eq('user_id', owner).eq('endpoint', subscription.endpoint).maybeSingle();
  if (error) throw error;
  if (!data) {
    // A live subscription with no server row and no local flag is not proof
    // of opt-in for this account; only rebuild rows the user asked for.
    if (!flag) return false;
    await saveSubscription(owner, subscription);
  }
  if (!flag) await setDeviceFlag(true);
  return true;
}
