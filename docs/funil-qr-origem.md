# Funil das páginas /furtos-e-roubos: QR próprio, QR na tela de sucesso, texto do mapa e origem do cadastro

Data: 20/12/2026. PR em rascunho. Nada aplicado em produção.

## O que mudou
1. **QR Code gerado no nosso código** (biblioteca `qrcode`, licença MIT, uso no servidor e no navegador). Antes, o endereço de escaneamento ia para um serviço de terceiros (`api.qrserver.com`). Agora nenhuma chamada a serviço de QR de terceiros resta em `src/`.
   - Onde era gerado ou exibido: tela de detalhes do objeto (imagem, «Baixar PNG» e etiquetas impressas em três tamanhos) e cartaz (`objects/[id]/poster`, três modelos). A página do parceiro (`parceiro/qrcodes`) só exibe um ícone, sem QR real. Nenhum e-mail leva imagem de QR.
   - O texto dentro do QR é o mesmo de sempre: `${APP_URL}/scan/${código}`. As cores e os temas são os mesmos. Códigos já impressos não mudam.
   - No cartaz, se a geração falhar, o erro vai para o log e a resposta é um erro claro (antes o QR era omitido em silêncio).
2. **Tela de sucesso**: mostra a imagem do QR e o botão «Baixar QR Code» (PNG) antes dos botões de cartaz, para todos os status.
3. **Texto do mapa na tela de sucesso**: o registro protegido (QR colado no objeto) **não** aparece no mapa, na lista pública nem no Feed (só `lost`, `found` e `stolen` aparecem; o mapa ainda exige registro público e local informado). Novo texto para `protected`: «Seu registro fica protegido. Ele só aparece nas páginas públicas (mapa e lista) se você marcá-lo como perdido, achado ou roubado.» Para os demais: «pode aparecer … quando está público e tem local informado». O cartão de atividade da tela de detalhes também deixou de listar «mapa público» para objeto protegido.
4. **Origem do cadastro** (`src/middleware.ts`, `src/lib/origemCadastro.ts`):
   - O navegador pede `/manifest.json` e `/sw.js` com origem interna; esses pedidos passavam pelo middleware e gravavam a primeira visita com a página errada. Agora o matcher ignora arquivos que não são páginas, e a primeira visita só é gravada em navegação de página (documento ou troca de página do próprio site); pré-carregamento de link não grava.
   - O `ref` (letras, números, `_` e `-`, até 24) passa a ir no cookie `bf_acquisition`. Chegando por botão de uma página nossa (ex.: do /furtos-e-roubos para o /flow/protect), a primeira página vista gravada é a de origem (só o caminho, nunca a URL inteira, nem a query). Quem já tem o cookie de outra origem mantém a primeira visita e só ganha o `ref`, uma vez.
   - No cadastro, o `ref` é gravado na coluna nova `users.acquisition_ref` (migration `035_users_acquisition_ref.sql`, aditiva, anulável, reversível com `DROP COLUMN`; **não aplicada**), só com `ORIGEM_REF_ATIVO=1`. Sem a chave, o cadastro grava exatamente o que gravava. Coluna nova (e não `utm_campaign`) porque `utm_*` é de campanhas externas e misturar falsearia os relatórios.

## Ordem de ativação e como desfazer (decisão do Marcos: cada passo só com ordem dele)
1. **Mesclar este PR.** Entram o QR gerado pelo próprio site (sem serviço de terceiros), o QR e o botão «Baixar QR Code» na tela de sucesso, os textos corrigidos e a regra de primeira visita (arquivos auxiliares e pré-carregamento não contam como visita). Sem a chave do passo 3, o cadastro grava exatamente o que gravava. *Desfazer:* reverter o merge (um novo PR de reversão; nada se apaga).
2. **Aplicar a migration `035_users_acquisition_ref.sql`.** Só acrescenta uma coluna vazia e opcional (`users.acquisition_ref`); não altera dados existentes. *Desfazer:* `ALTER TABLE users DROP COLUMN acquisition_ref` (só se a coluna não for mais necessária; sem a chave ligada ela não é usada).
3. **Ligar `ORIGEM_REF_ATIVO=1`** (Vercel, Produção; desligada por padrão, só `1` liga). A partir daí o cadastro grava o marcador de origem dos botões das páginas do próprio site. *Desfazer:* remover a variável ou colocar outro valor; os cadastros voltam a não gravar o marcador (o que já foi gravado fica na coluna).

Ligada **antes** do passo 2, o cadastro continua funcionando (o erro é registrado e não interrompe o cadastro), mas o marcador não é gravado.

## Política de Privacidade
O `qrserver.com` nunca constou da lista de fornecedores da Política. Como saiu do código, não há fornecedor a acrescentar e nenhuma nova versão da Política foi publicada. A Política descreve o `bf_acquisition` como guardando «parâmetros de campanha, site de origem e página de entrada»; o marcador `ref` é um parâmetro do próprio site. Se o jurídico preferir citá-lo à parte, é ajuste de texto à aprovação do Marcos (não feito aqui).

## Ao ligar
Quem entra hoje: a primeira visita deixa de ser gravada por pedidos de arquivos (manifest, service worker) e por pré-carregamento; troca de página dentro do site (sem recarregar) passa a poder gravar a primeira visita quando ainda não há cookie e há sinal. Utm, referrer e `landing_page` para as páginas atuais seguem como antes (testes de regressão em `tests/funil-qr-origem.test.ts`).

## Melhoria futura possível: visita interna sem origem

Hoje, se alguém entra no site sem nenhuma origem (digitando o endereço, por exemplo) e depois troca de página dentro do site, a segunda página fica registrada como «primeira visita», com o próprio site como origem. Isso já era assim antes desta mudança e foi mantido de propósito (decisão de 20/12/2026), para não alterar a forma como a origem dos cadastros é contada. Se no futuro for útil, dá para fazer com que um endereço do próprio site nunca conte como origem. Isso mudaria a contagem, então só com decisão específica.

## QR Code: cores

Todos os temas do QR (escuro, claro, teal e o cartaz) usam módulos escuros sobre fundo claro, com contraste de pelo menos 4,5:1, para que qualquer leitor o leia sem precisar «inverter» a imagem. O visual escuro ou teal fica em volta do QR, não nele. As cores estão em `src/lib/qr/temas.ts`; o texto dentro do QR continua sendo o endereço de escaneamento do objeto.
