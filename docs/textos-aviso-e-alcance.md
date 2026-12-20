# Textos de aviso e alcance nos fluxos (21/12/2026)

Objetivo: os textos dos fluxos de registro (protect, lost, found, bike, pet, wallet, phone, vehicle) e da tela de sucesso descrevem só o que o sistema faz. Só texto: nenhuma lógica, rota ou banco mudou.

## O que o sistema faz (e os textos passaram a dizer)
- **Registro parecido:** quando um registro novo é publicado, o Backfindr o compara com os registros do status oposto (perdido × achado), na mesma categoria e por proximidade. Se formar um par, **o dono do registro de perdido** recebe um aviso por e-mail e, se tiver ativado, por push. Quem registrou o achado **não** recebe esse aviso. (`src/app/api/v1/matching/run/route.ts`, `src/lib/matchingFiltro.ts`)
- **Quem entra na comparação automática:** só registros cadastrados depois de 16/11/2026 disparam a comparação, e registros ou donos do legado nunca recebem aviso. Dois registros extraídos de notícias públicas (sem dono) nunca formam par automático entre si.
- **QR Code:** quem escaneia pode avisar o dono. O aviso tem condições (conta, intervalo mínimo de 15 minutos entre avisos do mesmo objeto, dono real); a tela de escaneamento não mostra telefone. (`src/app/api/v1/objects/scan/[code]/notify/route.ts`)
- **Tempo:** os textos não prometem «na hora» nem «em tempo real», porque o momento do aviso depende da rotina de comparação e do envio.

## Expressões que não voltam (teste `tests/textos-promessas-fluxos.test.ts`)
«a rede avisa/cruza/vigia/age…», «em qualquer canal», «avisado na hora/imediatamente», «cruza automaticamente», «notifica os dois», «em tempo real», «dobro de alcance», «centenas de pessoas», «aumenta as chances» e a cobertura por cidade («em SP», «em São Paulo») nos rótulos de busca.

## Fora deste PR
Textos de Boost, `/pricing` e FAQ («QR Code permanente»), a página inicial, as páginas de SEO (`/perdi`, `/pet`, `/roubado`, `/achados-perdidos`), o assistente, o fluxo `keys`/`stolen` e as linhas da tela de sucesso que já estão no PR do funil (título e texto de topo, texto do mapa).
