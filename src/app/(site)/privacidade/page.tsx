import { LegalPage } from "@/components/site/legal";
export const metadata = { title: "Política de privacidade" };
export default function Page() {
  return (
    <LegalPage title="Política de Privacidade" version="2026-11-v1">
      <p>Esta política descreve como o ProntoProfe trata dados pessoais, nos termos da Lei nº 13.709/2018 (LGPD).</p>
      <h2>1. Dados que coletamos</h2>
      <ul>
        <li><b>Cadastro:</b> nome, e-mail, rede de ensino, ano(s) escolar(es) e informação de acúmulo de cargo.</li>
        <li><b>Uso:</b> downloads realizados (data, material, código do download), favoritos, coleções, planejamentos, relatórios e compromissos que você criar.</li>
        <li><b>Segurança:</b> identificadores de dispositivo e endereço IP armazenados de forma pseudonimizada (hash), usados para proteger a conta e os conteúdos.</li>
        <li><b>Pagamento:</b> status de assinatura e pagamentos. O CPF é enviado diretamente ao gateway de pagamento para emissão da cobrança e não é armazenado pelo ProntoProfe. Dados de cartão são digitados apenas no ambiente do gateway.</li>
      </ul>
      <h2>2. Dados de crianças e adolescentes</h2>
      <p>O ProntoProfe é destinado a professores. Nos relatórios pedagógicos, orientamos o uso de iniciais ou códigos em vez de nomes completos. Esses registros ficam acessíveis apenas ao professor que os criou, possuem prazo de retenção e podem ser excluídos a qualquer momento.</p>
      <h2>3. Finalidades</h2>
      <ul><li>Prestar o serviço e liberar o acervo correspondente à sua assinatura;</li><li>Processar pagamentos;</li><li>Prevenir fraudes, compartilhamento de contas e redistribuição indevida;</li><li>Enviar comunicações transacionais e, se você autorizar, comunicações comerciais;</li><li>Cumprir obrigações legais.</li></ul>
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
    </LegalPage>
  );
}
