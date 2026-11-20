import Link from 'next/link';
import type { Metadata } from 'next';
import { Activity, ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = { title: 'Privacidade | Ritmo' };

export default function PrivacyPage() {
  return <main className="privacy-page">
    <Link className="privacy-back" href="/"><ArrowLeft size={16}/> Voltar ao Ritmo</Link>
    <article className="privacy-card">
      <div className="brand"><span className="brand-icon"><Activity size={23}/></span><span>ritmo<span className="brand-dot">.</span></span></div>
      <header>
        <p className="privacy-kicker"><ShieldCheck size={16}/> Seus dados</p>
        <h1>Aviso de privacidade</h1>
        <p>O Ritmo usa os dados que você fornece para organizar sua rotina, calcular seu progresso e sincronizar seu histórico.</p>
      </header>
      <section>
        <h2>O que é guardado</h2>
        <p>Ao criar uma conta, o Ritmo usa seu e-mail e o nome do seu perfil. Se você escolher uma foto, o Ritmo guarda uma miniatura visível na sua conta. Os hábitos que você cadastra, suas descrições, metas, datas, quantidades e preferências de lembrete ficam vinculados à sua conta.</p>
      </section>
      <section>
        <h2>Onde os dados ficam</h2>
        <p>O Supabase mantém as contas e o histórico sincronizado. A Vercel hospeda a interface do aplicativo. O navegador guarda a sessão, as preferências e uma cópia local do histórico para uso offline. A demonstração guarda seus dados no navegador.</p>
      </section>
      <section>
        <h2>Lembretes no dispositivo</h2>
        <p>Se você autorizar notificações, o Ritmo guarda a inscrição do navegador e usa o horário e o fuso escolhidos para enviar lembretes. O serviço de notificações do navegador entrega um aviso genérico. Você pode desativá-lo nas configurações do Ritmo ou do navegador.</p>
      </section>
      <section>
        <h2>Baixar ou excluir seus dados</h2>
        <p>Em Configurações, baixe o histórico em JSON. Em Relatórios, exporte um mês em CSV ou PDF. Para apagar a conta, entre novamente e escolha <strong>Excluir minha conta</strong> em Configurações. Isso remove a conta, a foto ou o avatar, os hábitos, as marcações e os lembretes do banco ativo.</p>
        <p>Arquivos que você exportou e dados em outros navegadores podem permanecer no dispositivo. Você pode limpar os dados do site nesses navegadores. Cópias de segurança, quando existentes, podem conservar dados até a rotação do backup.</p>
      </section>
      <section>
        <h2>Contato</h2>
        <p>Para dúvidas sobre privacidade e pedidos sobre seus dados, escreva para <a href="mailto:albericonotejr@gmail.com">albericonotejr@gmail.com</a>.</p>
      </section>
    </article>
  </main>;
}
