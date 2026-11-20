'use client';

import { AVATAR_OPTIONS,type ProfileAvatar } from '@/lib/profile-avatar';
import { getSupabase } from '@/lib/supabase';
import { useEffect,useState } from 'react';

type AvatarRecord = {
  owner: string;
  avatar: ProfileAvatar | null;
  failed: boolean;
};

export function useProfileAvatar(owner: string | undefined) {
  const [record, setRecord] = useState<AvatarRecord | null>(null);
  const [attempt, setAttempt] = useState(0);
  const current = record?.owner === owner ? record : null;

  if (record && record.owner !== owner) setRecord(null);

  useEffect(() => {
    if (!owner) return;

    const account = owner;
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await getSupabase()
          .from('ritmo_profile_avatars')
          .select('preset, photo')
          .eq('user_id', account)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (controller.signal.aborted) return;

        const preset = AVATAR_OPTIONS.find((option) => option.id === data?.preset);
        let avatar: ProfileAvatar | null = null;
        if (data?.photo) avatar = { kind: 'photo', data: data.photo };
        else if (preset) avatar = { kind: 'preset', id: preset.id };
        setRecord({ owner: account, avatar, failed: !!error });
      } catch {
        if (!controller.signal.aborted) setRecord({ owner: account, avatar: null, failed: true });
      }
    }
    void load();
    return () => controller.abort();
  }, [owner, attempt]);

  async function save(avatar: ProfileAvatar | null) {
    if (!owner || !current || current.failed) return false;

    const table = getSupabase().from('ritmo_profile_avatars');
    const { error } = avatar
      ? await table.upsert(
          {
            user_id: owner,
            preset: avatar.kind === 'preset' ? avatar.id : null,
            photo: avatar.kind === 'photo' ? avatar.data : null,
          },
          { onConflict: 'user_id' },
        )
      : await table.delete().eq('user_id', owner);
    if (error) return false;
    setRecord((previous) => (previous?.owner === owner ? { ...previous, avatar } : previous));
    return true;
  }

  function retry() {
    setRecord(null);
    setAttempt((previous) => previous + 1);
  }

  return {
    avatar: current?.avatar ?? null,
    loading: !!owner && !current,
    failed: current?.failed ?? false,
    retry,
    save,
  };
}
