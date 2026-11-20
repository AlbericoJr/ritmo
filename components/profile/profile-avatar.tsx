'use client';

import { HabitIcon } from '@/components/shared/habit-icon';
import { Modal } from '@/components/shared/modal';
import {
  AVATAR_OPTIONS,
  PHOTO_TYPES,
  prepareProfilePhoto,
  type ProfileAvatar,
} from '@/lib/profile-avatar';
import { ImagePlus, LoaderCircle } from 'lucide-react';
import Image from 'next/image';
import { useState, type ChangeEvent, type FormEvent } from 'react';

export function AvatarImage({
  avatar,
  initials,
  className = '',
}: {
  avatar: ProfileAvatar | null;
  initials: string;
  className?: string;
}) {
  const [brokenPhoto, setBrokenPhoto] = useState<string>();
  const option =
    avatar?.kind === 'preset' ? AVATAR_OPTIONS.find((item) => item.id === avatar.id) : undefined;
  const photo = avatar?.kind === 'photo' && avatar.data !== brokenPhoto ? avatar.data : undefined;

  return (
    <span
      className={`avatar ${className}${option ? ` avatar-preset tone-${option.color}` : ''}`}
      aria-hidden="true"
    >
      {photo ? (
        <Image unoptimized width={96} height={96} src={`data:image/jpeg;base64,${photo}`} alt="" onError={() => setBrokenPhoto(photo)} />
      ) : option ? (
        <HabitIcon name={option.id} size={17} />
      ) : (
        initials
      )}
    </span>
  );
}

export function AvatarEditor({
  avatar,
  initials,
  onClose,
  onSave,
}: {
  avatar: ProfileAvatar | null;
  initials: string;
  onClose: () => void;
  onSave: (avatar: ProfileAvatar | null) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(avatar);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = reading || saving;

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setReading(true);
    setError('');
    try {
      const data = await prepareProfilePhoto(file);
      setDraft({ kind: 'photo', data });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível abrir a imagem.');
    } finally {
      setReading(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaving(true);
    setError('');
    const saved = await onSave(draft).catch(() => false);
    setSaving(false);
    if (saved) onClose();
    else setError('Não foi possível salvar. Confira sua conexão e tente novamente.');
  }

  return (
    <Modal
      title="Foto ou avatar"
      description="Escolha como seu perfil aparece no Ritmo."
      onClose={onClose}
      dismissible={!saving}
    >
      <form className="avatar-editor" onSubmit={submit}>
        <div className="avatar-editor-preview">
          <AvatarImage avatar={draft} initials={initials} className="avatar-large" />
          <div>
            <label className="button secondary avatar-upload">
              <ImagePlus size={16} /> Escolher foto
              <input type="file" accept={PHOTO_TYPES} onChange={pickPhoto} disabled={busy} />
            </label>
            <p>JPG, PNG ou WebP de até 10 MB.</p>
          </div>
        </div>
        {reading && (
          <p className="avatar-editor-status" role="status">
            <LoaderCircle className="spin" size={15} /> Preparando sua foto…
          </p>
        )}
        <fieldset className="avatar-options" disabled={busy}>
          <legend>Avatares</legend>
          <div className="avatar-grid">
            {AVATAR_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`avatar-choice tone-${option.color}`}
                aria-pressed={draft?.kind === 'preset' && draft.id === option.id}
                onClick={() => {
                  setError('');
                  setDraft({ kind: 'preset', id: option.id });
                }}
              >
                <HabitIcon name={option.id} size={23} />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
          <button
            className="text-link avatar-initials"
            type="button"
            aria-pressed={draft === null}
            onClick={() => {
              setError('');
              setDraft(null);
            }}
          >
            Usar iniciais
          </button>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button className="button secondary" type="button" disabled={saving} onClick={onClose}>
            Cancelar
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
