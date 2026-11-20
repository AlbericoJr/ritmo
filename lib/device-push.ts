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

function keyBytes(key: string) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

export async function enableDevicePush(registration: ServiceWorkerRegistration, owner: string) {
  // The permission request must start in the user gesture that activates the button.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') throw new Error('permission-denied');
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_PUBLIC_KEY) });
  const data = subscription.toJSON();
  if (!data.keys?.p256dh || !data.keys.auth) throw new Error('Invalid browser subscription');
  const { error } = await getSupabase().from('ritmo_push_subscriptions').upsert({
    user_id: owner, endpoint: subscription.endpoint, p256dh: data.keys.p256dh, auth_key: data.keys.auth,
  }, { onConflict: 'user_id,endpoint' });
  if (error) throw error;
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
  if (!subscription) return false;
  const local = await (await caches.open('ritmo-device')).match(PUSH_FLAG);
  if (!local) return false;
  const { data, error } = await getSupabase().from('ritmo_push_subscriptions').select('id')
    .eq('user_id', owner).eq('endpoint', subscription.endpoint).maybeSingle();
  if (error) throw error;
  return !!data;
}
