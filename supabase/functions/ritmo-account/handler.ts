export const SITE_ORIGIN = 'https://ritmo-habits-alberico.alberico14.chatgpt.site';
const DEFAULT_ORIGINS = [SITE_ORIGIN, 'https://ritmo-seven-sage.vercel.app'].join(',');
const RECENT_SECONDS = 15 * 60;
const PRIMARY_METHODS = new Set(['password', 'oauth', 'otp', 'magiclink']);
const SECOND_FACTORS = new Set(['totp', 'mfa/totp', 'mfa/phone', 'mfa/webauthn', 'mfa/recovery_code']);

type Assurance = {
  currentLevel: string | null;
  nextLevel: string | null;
  currentAuthenticationMethods: ReadonlyArray<string | { method: string; timestamp: number }>;
};
type Identity = { id: string; assurance: Assurance };

export function accountOrigins(configured = DEFAULT_ORIGINS): ReadonlySet<string> {
  const origins = new Set<string>();
  for (const value of configured.split(',')) {
    const url = new URL(value.trim());
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!local && url.protocol !== 'https:') || url.hostname.includes('*') || url.href !== url.origin + '/') {
      throw new Error('RITMO_ALLOWED_ORIGINS exige origens HTTPS exatas ou localhost.');
    }
    origins.add(url.origin);
  }
  return origins;
}

export function accountHandler(
  identify: (token: string) => Promise<Identity | null>,
  remove: (userId: string) => Promise<void>,
  now = () => Math.floor(Date.now() / 1000),
  allowedOrigins = accountOrigins(),
) {
  return async (request: Request) => {
    const origin = request.headers.get('origin');
    const allowed = origin !== null && allowedOrigins.has(origin);
    const cors = new Headers({
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
    });
    if (allowed) cors.set('Access-Control-Allow-Origin', origin);
    const response = (status: number, code: string) => Response.json({ code }, { status, headers: cors });
    if (!allowed) return response(403, 'origin_denied');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return response(405, 'method_denied');

    const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
    if (!token) return response(401, 'sign_in_required');
    const body = await request.json().catch(() => null);
    if (body?.confirmation !== 'EXCLUIR') return response(400, 'confirmation_required');
    try {
      const identity = await identify(token);
      if (!identity) return response(401, 'sign_in_required');

      const { currentLevel, nextLevel, currentAuthenticationMethods } = identity.assurance;
      const requiresMfa = nextLevel === 'aal2';
      if (requiresMfa && currentLevel !== 'aal2') return response(403, 'mfa_required');
      const timestamp = now();
      const recent = (methods: Set<string>) => currentAuthenticationMethods.some(entry =>
        typeof entry !== 'string' && methods.has(entry.method) &&
        Number.isFinite(entry.timestamp) && entry.timestamp >= timestamp - RECENT_SECONDS && entry.timestamp <= timestamp + 30,
      );
      if (!recent(PRIMARY_METHODS) || (requiresMfa && !recent(SECOND_FACTORS))) {
        return response(403, 'recent_login_required');
      }

      await remove(identity.id);
      return response(200, 'account_deleted');
    } catch {
      console.error('ritmo_account_delete_failed');
      return response(500, 'delete_failed');
    }
  };
}
