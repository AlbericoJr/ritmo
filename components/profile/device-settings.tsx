'use client';

import type { usePwa } from '@/hooks/use-pwa';
import {
  disableDevicePush,
  enableDevicePush,
  reconcileDevicePush,
  supportedPush,
} from '@/lib/device-push';
import { Bell, Download, ShieldCheck, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';

export function DeviceSettings({
  pwa,
  owner,
  onSecurity,
  onPushChange,
}: {
  pwa: ReturnType<typeof usePwa>;
  owner?: string;
  onSecurity: () => void;
  onPushChange?: (enabled: boolean) => void;
}) {
  const [subscription, setSubscription] = useState<{ owner: string; registration: ServiceWorkerRegistration; enabled: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [instructions, setInstructions] = useState(false);
  const registration = pwa.registration;
  const supported = supportedPush(registration);
  const push = !!subscription && subscription.owner === owner && subscription.registration === registration && subscription.enabled;

  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'default';

  useEffect(() => {
    let active = true;
    if (registration && owner && supported) {
      // Reconciling also repairs a rotated subscription or a server row
      // deleted after an expired endpoint, instead of only reporting off.
      void reconcileDevicePush(registration, owner)
        .then((enabled) => {
          if (active) {
            setSubscription({ owner, registration, enabled });
            onPushChange?.(enabled);
          }
        })
        .catch(() => {
          if (active) setMessage('Não foi possível consultar as notificações deste dispositivo.');
        });
    }
    return () => {
      active = false;
    };
  }, [registration, owner, supported, onPushChange]);

  async function changePush() {
    if (!owner || !registration) return;
    setBusy(true);
    setMessage('');
    try {
      if (push) await disableDevicePush(registration, owner);
      else await enableDevicePush(registration, owner);
      const next = !push;
      setSubscription({ owner, registration, enabled: next });
      onPushChange?.(next);
      setMessage(
        push
          ? 'Notificações desativadas neste dispositivo.'
          : 'Notificações ativadas. Defina os horários nos seus hábitos.',
      );
    } catch (error) {
      setMessage(
        error instanceof Error && error.message === 'permission-denied'
          ? 'Permita notificações nas configurações do navegador e tente novamente.'
          : 'Não foi possível atualizar as notificações. Confira sua conexão e tente novamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="feature-box">
        <strong>
          <Smartphone size={17} /> Instalação e acesso offline
        </strong>
        <p>
          Instale o Ritmo para abrir pela tela inicial. Com a conta já aberta neste aparelho, as
          alterações feitas sem internet entram na fila de sincronização.
        </p>
        {pwa.installed ? (
          <span className="subtle-badge">App instalado</span>
        ) : (
          <button
            className="button secondary"
            onClick={() => {
              if (pwa.canInstall) void pwa.install().catch(() => setInstructions(true));
              else setInstructions(!instructions);
            }}
          >
            <Download size={16} /> {pwa.canInstall ? 'Instalar Ritmo' : 'Como instalar'}
          </button>
        )}
        {instructions && (
          <p className="feature-copy">
            No Android ou computador, abra o menu do navegador e escolha instalar ou adicionar à
            tela inicial. No iPhone ou iPad, use Compartilhar no Safari e escolha Adicionar à Tela
            de Início.
          </p>
        )}
      </div>
      <div className="feature-box">
        <strong>
          <Bell size={17} /> Lembretes neste dispositivo
        </strong>
        <p>Receba um aviso no horário de cada hábito pendente, mesmo com o Ritmo fechado.</p>
        {owner && supported && (
          <p>
            {push
              ? 'Avisos ativados neste dispositivo.'
              : permission === 'denied'
                ? 'O navegador bloqueou as notificações do Ritmo. Permita nas configurações do navegador ou do app instalado e volte aqui para ativar.'
                : 'Avisos ainda não ativados neste dispositivo.'}
          </p>
        )}
        {!owner ? (
          <p>Entre na sua conta para ativar os lembretes.</p>
        ) : !supported ? (
          <p>
            Abra o site em um navegador com notificações Web Push. No iPhone ou iPad, instale e abra
            o app pela tela inicial.
          </p>
        ) : (
          <div className="feature-actions">
            <button className="button secondary" onClick={() => void changePush()} disabled={busy}>
              {push ? 'Desativar avisos' : 'Ativar notificações'}
            </button>
            {push && registration && (
              <button
                className="button secondary"
                onClick={() => {
                  void registration
                    .showNotification('Ritmo • teste', {
                      body: 'Os avisos estão disponíveis neste dispositivo.',
                      icon: '/ritmo-192.png',
                      tag: 'ritmo-teste',
                    })
                    .catch(() => setMessage('Não foi possível exibir o aviso de teste.'));
                }}
              >
                Testar aviso
              </button>
            )}
          </div>
        )}
        {owner && supported && push && (
          <p className="feature-copy">
            Se um aviso atrasar com o app fechado, confira a otimização de bateria do Android para
            o navegador ou para o Ritmo instalado: alguns aparelhos seguram notificações para
            economizar energia.
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </div>
      {owner && (
        <div className="feature-box">
          <strong>
            <ShieldCheck size={17} /> Segurança da conta
          </strong>
          <p>Use um app autenticador para adicionar a verificação em duas etapas.</p>
          <button className="button secondary" onClick={onSecurity}>
            Configurar verificação
          </button>
        </div>
      )}
    </>
  );
}
