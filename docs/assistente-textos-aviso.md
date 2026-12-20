# Assistente: textos de aviso e alcance (20/12/2026)

Só texto em `src/app/api/v1/assistant/chat/route.ts`; nenhuma lógica, rota ou banco mudou.

## O que o sistema faz (e agora o assistente diz)
Quando um registro novo forma um par parecido (perdido × achado), só o dono do registro de perdido é avisado, por e-mail e, se tiver ativado, por push. Quem registrou o achado não recebe esse aviso. O assistente não promete «na hora», «imediatamente» nem «automaticamente», nem que mais pessoas usando ou compartilhando aumente a chance de recuperação.

## Onde cada mudança está
- **Respostas fixas** (função `getGuidedResponse`, determinísticas, cobertas por teste): respostas sobre pet, roubo, «perdi algo», «encontrei», «como funciona» e «compartilhar».
- **Prompt do modelo** (comportamento não determinístico, não verificável por teste): a regra 12 e as respostas de exemplo sobre o matching e os fluxos de perdido e achado.

## Não alterado (decisão do Marcos)
Linhas de Boost, «QR único e permanente», a definição oficial («chat mediado para devolução segura») e as linhas do plano Pro. O teste `tests/assistente-textos-aviso.test.ts` confere que seguem iguais.
