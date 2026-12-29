import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { accountHandler, accountOrigins } from './handler.ts';

const admin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

Deno.serve(accountHandler(async token => {
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user || user.is_anonymous) return null;

  const { data: assurance, error: assuranceError } = await admin.auth.mfa.getAuthenticatorAssuranceLevel(token);
  if (assuranceError || !assurance) return null;
  return { id: user.id, assurance };
}, async userId => {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error && error.code !== 'user_not_found') throw error;
}, undefined, accountOrigins(Deno.env.get('RITMO_ALLOWED_ORIGINS')?.trim() || undefined)));
