'use client';
import { Modal } from '@/components/shared/modal';
import { ArrowRight, Flame } from 'lucide-react';

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="Encontre o seu ritmo."
      description="Você não precisa mudar tudo de uma vez. Comece pequeno."
      onClose={onClose}
    >
      <div className="help-steps">
        <div>
          <span>01</span>
          <section>
            <h3>Escolha algo que importa</h3>
            <p>
              Crie um hábito com uma meta simples e escolha em quais dias quer praticar. Nome, ícone
              e cor ficam do seu jeito.
            </p>
          </section>
        </div>
        <div>
          <span>02</span>
          <section>
            <h3>Marque cada pequeno passo</h3>
            <p>
              Toque no dia da semana para concluir um hábito ou registrar uma quantidade. Nas metas
              quantitativas, a conclusão conta quando o total atinge a meta do dia.
            </p>
          </section>
        </div>
        <div>
          <span>03</span>
          <section>
            <h3>Olhe para a sua evolução</h3>
            <p>
              O mapa mostra a proporção de hábitos concluídos em cada dia. Clique em um quadrado
              para consultar ou ajustar esse dia.
            </p>
          </section>
        </div>
      </div>
      <div className="help-note">
        <Flame size={21} />
        <p>
          A sequência de um hábito conta as práticas nos dias escolhidos. Dias de descanso são
          ignorados. A sequência geral conta dias consecutivos com pelo menos uma conclusão.
        </p>
      </div>
      <p className="privacy-note">
        A porcentagem semanal considera os hábitos previstos de segunda a domingo, incluindo os dias
        que ainda vão chegar. Mudar a frequência recalcula essa porcentagem.
      </p>
      <button className="button primary full-width" onClick={onClose}>
        Vou no meu ritmo <ArrowRight size={16} />
      </button>
    </Modal>
  );
}
