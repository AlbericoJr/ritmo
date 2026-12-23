import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import webPush from 'npm:web-push@3.6.7';

type Delivery = {
  id: number;
  habit_id: string;
  subscription_id: string;
  due_date: string;
  attempts: number;
  endpoint: string;
  p256dh: string;
  auth_key: string;
};
type Outcome = 'sent' | 'expired' | 'failed' | 'retry';

function validEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash && (
      url.hostname === 'fcm.googleapis.com' ||
      url.hostname === 'updates.push.services.mozilla.com' ||
      url.hostname.endsWith('.push.apple.com') ||
      url.hostname.endsWith('.notify.windows.com')
    );
  } catch {
    return false;
  }
}

async function matchesSecret(supplied: string, expected: string) {
  const encoder = new TextEncoder();
  const digest = (value: string) => crypto.subtle.digest('SHA-256', encoder.encode(value));
  const [a, b] = await Promise.all([digest(supplied), digest(expected)]);
  const expectedBytes = new Uint8Array(b);
  return new Uint8Array(a).reduce((difference, byte, index) => difference | (byte ^ expectedBytes[index]), 0) === 0;
}

async function deliver(delivery: Delivery, publicKey: string, privateKey: string): Promise<Outcome> {
  if (!validEndpoint(delivery.endpoint)) return 'failed';
  let request: ReturnType<typeof webPush.generateRequestDetails>;
  try {
    request = webPush.generateRequestDetails(
      { endpoint: delivery.endpoint, keys: { p256dh: delivery.p256dh, auth: delivery.auth_key } },
      JSON.stringify({ tag: `ritmo-${delivery.habit_id}-${delivery.due_date}` }),
      {
        // A reminder is worthless late: normal urgency lets Android Doze
        // hold the message past a short TTL, so it expired undelivered.
        TTL: 3600,
        urgency: 'high',
        vapidDetails: {
          subject: 'https://ritmo-seven-sage.vercel.app',
          publicKey,
          privateKey,
        },
      },
    );
  } catch {
    return 'failed';
  }
  try {
    const response = await fetch(request.endpoint, {
      method: 'POST',
      headers: request.headers as HeadersInit,
      body: new Uint8Array(request.body),
      redirect: 'error',
      signal: AbortSignal.timeout(7000),
    });
    await response.body?.cancel();
    if (response.ok) return 'sent';
    if (response.status === 404 || response.status === 410) return 'expired';
    if (response.status === 429 || response.status >= 500) return 'retry';
    return 'failed';
  } catch {
    return 'retry';
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const authorization = request.headers.get('authorization');
  const token = /^Bearer ([0-9a-f]{64})$/.exec(authorization ?? '')?.[1];
  if (!token) return new Response(null, { status: 401 });
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!projectUrl || !serviceKey) return Response.json({ error: 'configuration_unavailable' }, { status: 503 });
  const admin = createClient(projectUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: config, error: configError } = await admin.rpc('ritmo_push_config');
  if (configError || !config?.ritmo_push_cron_token) return Response.json({ error: 'configuration_unavailable' }, { status: 503 });
  if (!await matchesSecret(token, config.ritmo_push_cron_token)) return new Response(null, { status: 401 });
  if (!config.ritmo_push_public || !config.ritmo_push_private) return Response.json({ error: 'vapid_unavailable' }, { status: 503 });

  const { data, error } = await admin.rpc('ritmo_claim_push');
  if (error) return Response.json({ error: 'claim_failed' }, { status: 503 });
  const deliveries = data as Delivery[];
  const totals = { claimed: deliveries.length, sent: 0, expired: 0, failed: 0, retry: 0, acknowledgement_errors: 0 };
  for (let offset = 0; offset < deliveries.length; offset += 8) {
    await Promise.all(deliveries.slice(offset, offset + 8).map(async delivery => {
      const result = await deliver(delivery, config.ritmo_push_public, config.ritmo_push_private);
      totals[result]++;
      const acknowledgement = result === 'expired'
        ? await admin.from('ritmo_push_subscriptions').delete().eq('id', delivery.subscription_id)
        : await admin.rpc('ritmo_finish_push', { p_id: delivery.id, p_attempt: delivery.attempts, p_outcome: result });
      if (acknowledgement.error) totals.acknowledgement_errors++;
    }));
  }
  return Response.json(totals, { headers: { 'Cache-Control': 'no-store' } });
});
