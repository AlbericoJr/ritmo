'use client';

import { Modal } from '@/components/shared/modal';
import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export function AccountDelete({
  onClose,
  onDelete,
}: {
  onClose: () => void;
  onDelete: () => Promise<string | undefined>;
}) {
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (confirmation !== 'EXCLUIR' || submitting) return;
    setSubmitting(true);
    setError('');
    const failure = await onDelete();
    if (failure) setError(failure);
    else onClose();
    setSubmitting(false);
  }

  return (
    <Modal
      title="Excluir minha conta?"
      description="Sua conta, seus hábitos, suas marcações e seus lembretes serão apagados. Você pode exportar seu histórico em Configurações antes de continuar."
      onClose={onClose}
      dismissible={!submitting}
      initialFocus="input"
    >
      <form className="form-stack" onSubmit={submit}>
        <label>
          Digite <strong>EXCLUIR</strong> para confirmar
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={submitting}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="button danger-button"
            disabled={confirmation !== 'EXCLUIR' || submitting}
          >
            <Trash2 size={16} />
            {submitting ? 'Excluindo…' : 'Excluir minha conta'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
