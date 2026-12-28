import { LegalPage } from "@/components/site/legal";
export const metadata = { title: "Política de privacidade" };
export default function Page() {
  return (
    <LegalPage title="Política de Privacidade" version="2026-12-v3">
      <p>Esta política descreve como o ProntoProfe trata dados pessoais, nos termos da Lei nº 13.709/2018 (LGPD).</p>
      <h2>1. Dados que coletamos</h2>
      <ul>
        <li><b>Cadastro:</b> nome, e-mail, rede de ensino, ano(s) escolar(es) e informação de acúmulo de cargo.</li>
        <li><b>Uso:</b> downloads realizados (data, material, código do download), favoritos, coleções, planejamentos, relatórios e compromissos que você criar.</li>
        <li><b>Segurança:</b> identificadores de dispositivo e endereço IP armazenados de forma pseudonimizada (hash), usados para proteger a conta e os conteúdos.</li>
        <li><b>Pagamento:</b> status de assinatura e pagamentos. Pagamentos são processados pelo Mercado Pago; dados de cartão e documentos são informados apenas no ambiente do Mercado Pago e não são armazenados pelo ProntoProfe.</li>
        <li><b>Planner 2027 gratuito:</b> nome, série e turma em que dará aula, WhatsApp, e-mail, capa escolhida, aceites marcados, respostas da pesquisa opcional e, quando houver, a origem do link de divulgação. Veja a seção 9.</li>
      </ul>
      <h2>2. Dados de crianças e adolescentes</h2>
      <p>O ProntoProfe é destinado a professores. Nos relatórios pedagógicos, orientamos o uso de iniciais ou códigos em vez de nomes completos. Esses registros ficam acessíveis apenas ao professor que os criou, possuem prazo de retenção e podem ser excluídos a qualquer momento.</p>
      <h2>3. Finalidades</h2>
      <ul><li>Prestar o serviço e liberar o acervo correspondente à sua assinatura;</li><li>Processar pagamentos;</li><li>Preparar e enviar o Planner 2027 a quem o pediu;</li><li>Prevenir fraudes, compartilhamento de contas e redistribuição indevida;</li><li>Enviar comunicações transacionais e, se você autorizar, comunicações comerciais;</li><li>Cumprir obrigações legais.</li></ul>
      <h2>4. Compartilhamento e operadores</h2>
      <p>Utilizamos provedores de infraestrutura (hospedagem e banco de dados), gateway de pagamento e serviço de e-mail transacional, que tratam dados em nosso nome. Caso venhamos a utilizar serviços automatizados de processamento de texto em alguma funcionalidade, esta política será atualizada com a indicação do serviço, das salvaguardas adotadas e com minimização de dados identificáveis.</p>
      <h2>5. Seus direitos</h2>
      <p>Você pode acessar, corrigir, exportar (no seu perfil) e excluir seus dados (exclusão de conta no perfil), além de revogar consentimentos e solicitar informações pelo Atendimento.</p>
      <h2>6. Retenção</h2>
      <p>Mantemos os dados enquanto a conta estiver ativa. Relatórios pedagógicos têm prazo de retenção padrão de dois anos. Registros financeiros podem ser mantidos pelo prazo exigido em lei.</p>
      <h2>7. Segurança</h2>
      <p>Adotamos controle de acesso por usuário no banco de dados, criptografia em trânsito, armazenamento privado dos arquivos e registros de auditoria.</p>
      <h2>8. Encarregado (DPO)</h2>
      <p>Contato do encarregado: a definir antes do lançamento comercial (via página de Atendimento).</p>
      <h2 id="planner">9. Planner 2027 gratuito</h2>
      <p>Esta seção vale para quem pede o planner na página /planner2027, com ou sem conta no ProntoProfe.</p>
      <ul>
        <li><b>Para que usamos:</b> nome, série, turma e capa servem para personalizar o planner. WhatsApp e e-mail servem para entregá-lo e falar com você sobre ele.</li>
        <li><b>Com base em quê:</b> no aceite que você marca no formulário. O aceite de contato é necessário para a entrega.</li>
        <li><b>Novidades e ofertas:</b> só enviamos se você marcar a segunda opção, que não é obrigatória. Recusar não impede o recebimento do planner.</li>
        <li><b>Pesquisa opcional:</b> depois do pedido, você pode responder perguntas sobre seu interesse em uma plataforma de atividades, o preço e suas dificuldades. Usamos as respostas, que ficam ligadas ao seu pedido, para entender o que as professoras precisam e melhorar o ProntoProfe. Não responder não muda a entrega do planner.</li>
        <li><b>Quem tem acesso:</b> apenas administradores do ProntoProfe. Não vendemos nem cedemos esses dados. As mensagens passam pelos serviços de WhatsApp e de e-mail usados no envio.</li>
        <li><b>Por quanto tempo:</b> por até 12 meses após o pedido, ou até você pedir a exclusão, o que ocorrer primeiro. Se você aceitou novidades, mantemos nome e contatos até você pedir para sair.</li>
        <li><b>Como sair ou excluir seus dados:</b> responda a qualquer mensagem nossa, por WhatsApp ou e-mail, pedindo para sair ou para excluir seus dados. Não é preciso ter conta. Você também pode pedir acesso ou correção.</li>
      </ul>
    </LegalPage>
  );
}
