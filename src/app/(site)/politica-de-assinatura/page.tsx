import { LegalPage } from "@/components/site/legal";
export const metadata = { title: "Assinatura e cancelamento" };
export default function Page() {
  return (
    <LegalPage title="Política de Assinatura e Cancelamento" version="2027-01-v1">
      <h2>1. Cobrança recorrente</h2>
      <p>A assinatura é renovada automaticamente ao fim de cada período (mensal ou anual), pelo valor vigente informado antes da contratação. No cartão de crédito, a renovação é automática. No Pix, uma nova cobrança é disponibilizada no seu painel antes de cada vencimento. Os pagamentos são processados pelo Mercado Pago.</p>
      <h2>2. Liberação do acesso</h2>
      <p>Após a confirmação do pagamento, você consulta todo o acervo do(s) seu(s) ano(s) escolar(es) e baixa a quantidade de atividades diferentes por mês informada no seu plano. Baixar de novo uma atividade já escolhida, em qualquer versão, não conta.</p>
      <h2>3. Atraso</h2>
      <p>Em caso de atraso, o acesso é mantido por um curto período de carência. Após esse prazo, os downloads ficam suspensos até a regularização. Seus planejamentos, relatórios e biblioteca permanecem salvos.</p>
      <h2>4. Cancelamento</h2>
      <p>Você pode cancelar a qualquer momento em “Assinatura”, sem multa. O acesso continua até o fim do período já pago, e não haverá novas cobranças.</p>
      <h2>5. Direito de arrependimento</h2>
      <p>Na contratação online, o consumidor pode desistir em até 7 dias contados da contratação (art. 49 do Código de Defesa do Consumidor), solicitando pelo Atendimento.</p>
      <h2>6. Alterações de preço</h2>
      <p>Mudanças de preço serão comunicadas com antecedência e só se aplicarão a partir do ciclo seguinte.</p>
    </LegalPage>
  );
}
