# Busca por pedido (desligada)

Objetivo: a professora escreve "preciso de atividades de continhas" e recebe as folhas do acervo mais parecidas.

**Hoje:** só o encaixe. `src/lib/smart-search.ts` define `ActivityMatcher` e exporta `matcher = null`. A busca do Início, a da página Buscar e a lateral passam por `searchMaterials` (`src/lib/material-search.ts`), que consulta o `matcher` primeiro e cai na busca por palavras se ele não existir, falhar ou não achar nada. Nada aparece para o público.

## Para ligar
1. Escolher o serviço e aprovar o custo (decisão do responsável).
2. Implementar `find({ text, gradeIds, limit })` no servidor, devolvendo só `materialId` e `score` de folhas existentes. Material de base por folha: título, descrição, tema, tipo, disciplina e ano.
3. Trocar `matcher` pela implementação. Nenhuma tela muda.

## Cuidados
- Enviar apenas o texto do pedido e o ano. Nunca nome da professora, turma ou aluno. Se o serviço for externo, atualizar a Política de Privacidade antes.
- O resultado volta do banco com a permissão da professora (RLS): o serviço nunca decide acesso.
- Pôr tempo máximo de resposta e limite de pedidos por conta.
- Não criar folhas nem códigos curriculares; só ordenar as que existem.
- Testar com pedidos reais ("continhas", "som do F", "festa junina para o 2º ano") antes de publicar.
