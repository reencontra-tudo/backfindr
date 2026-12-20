// Texto da Política de Privacidade. Cada afirmação tem prova no código (ver docs/privacidade-confirmar-com-juridico.md e o relatório do PR).
// Dúvidas que dependem do jurídico NÃO aparecem no texto público: ficam em docs/privacidade-confirmar-com-juridico.md.
// As referências «seção N» abaixo seguem a numeração deste arquivo; o teste tests/politica-cookies-medicao.test.ts confere.
// TEXTO A REVISAR por quem responde pela política (20/12/2026): revisão jurídica orientativa, não de advogado constituído.
// Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado (em 19/12/2026 o pixelId vinha como $undefined em produção).
// PRAZOS DE RETENÇÃO: GA4 14 meses (conferido na tela do GA4, 19/12/2026); PostHog e Clarity vêm da documentação pública dos fornecedores, NÃO verificados na conta (docs/privacidade-confirmar-com-juridico.md, item 4).
import { EMAIL_CANAL_TITULAR, RESPONSAVEL_BACKFINDR } from './versao';

export interface SecaoLegal { titulo: string; paragrafos: string[]; itens?: string[]; depois?: string[]; ancora?: string }

export const SECOES_POLITICA: SecaoLegal[] = [
  {
    titulo: '1. Quem Responde pelo Backfindr',
    paragrafos: [
      `${RESPONSAVEL_BACKFINDR}. Marcos Makarara responde, como pessoa física, pelo tratamento dos dados pessoais descritos nesta política (controlador, nos termos da LGPD). Se o responsável mudar, esta política será atualizada antes da mudança.`,
      `Para exercer seus direitos ou tirar dúvidas sobre dados pessoais, use o Canal do titular de dados (seção 14): ${EMAIL_CANAL_TITULAR}.`,
    ],
  },
  {
    titulo: '2. Dados que Coletamos',
    paragrafos: ['Tratamos os dados abaixo, conforme o que você usa no serviço. A lista não é limitada a um único conjunto: se o Backfindr passar a tratar outro tipo de dado, esta política será atualizada.'],
    itens: [
      'Cadastro: nome completo, endereço de e-mail, senha (guardada somente como hash bcrypt) e telefone, que é opcional. No login via Google, recebemos nome, endereço de e-mail e foto de perfil da sua conta Google.',
      'Registros de objetos: título, descrição, fotos, características (como categoria, cor, marca e raça), localização (endereço e coordenadas informados ou captados com a sua permissão), data, recompensa, situação do registro (perdido, achado ou roubado) e o código do QR Code.',
      'IMEI do aparelho, se você optar por informá-lo (seção 12).',
      'Mensagens trocadas na área de mensagens do Backfindr (seção 13).',
      'Eventos do serviço ligados a um objeto, como leitura do QR Code, avisos enviados e mudanças de situação do registro.',
      'Dados técnicos e de uso: páginas visitadas, tipo de aparelho, navegador e interações, associados ao identificador interno da sua conta quando você está conectado (seção 11). Os fornecedores de hospedagem e de medição também podem registrar, nos próprios sistemas, o endereço IP, a data e a hora do acesso.',
      'Origem da visita: o cookie bf_acquisition guarda de qual canal você chegou (parâmetros de campanha, site de origem e página de entrada) e esses dados são copiados para o seu cadastro se você criar uma conta (seção 11).',
      'Limite de envios: para limitar a quantidade de e-mails de boas-vindas por origem, o endereço IP é transformado em um código irreversível (hash com chave secreta); o IP em claro não é gravado para essa finalidade.',
      'Dados comerciais: ao contratar um Boost ou um plano, guardamos o tipo, o valor, a data, a situação e a referência do pagamento, e o plano e sua validade. O pagamento é feito na página do Mercado Pago (Boost) ou da Stripe (planos); o Backfindr não recebe nem guarda o número do seu cartão.',
      'Aceite do Boost: antes de pagar um Boost, você marca uma caixa de aceite do aviso de que não há reembolso depois do pagamento. Guardamos a versão do aviso, a data e a hora e o plano escolhido, como prova do seu consentimento (execução de contrato e exercício regular de direitos, art. 7º, V e VI). Esse registro é mantido enquanto sua conta existir e por até 5 anos depois do pagamento, prazo em que uma contestação de consumo ainda pode ser feita.',
      'Notificações: se você ativar as notificações do navegador, guardamos a inscrição necessária para enviá-las. Os e-mails de aviso são enviados ao endereço do seu cadastro.',
      'Programa de Colaboradores: se você participa, os dados da inscrição e do recebimento, como a chave Pix, que é guardada cifrada.',
    ],
  },
  {
    titulo: '3. Como Usamos seus Dados e Bases Legais',
    paragrafos: [
      'Usamos seus dados para autenticar sua conta, operar o sistema de QR Codes, identificar possíveis correspondências, enviar notificações sobre seus objetos, operar a área de mensagens e medir o uso do serviço. Não vendemos dados pessoais e não os usamos para publicidade comportamental. Os dados obtidos via Google OAuth são usados para facilitar seu acesso à plataforma e criar seu perfil de usuário.',
      'Base legal de cada atividade (Lei Geral de Proteção de Dados, art. 7º):',
    ],
    itens: [
      'Operar o serviço: conta, registros de objetos, QR Codes, identificação de correspondências, avisos, área de mensagens e contratação de Boosts: execução de contrato (art. 7º, V).',
      'Medição de uso do serviço (seção 11): legítimo interesse do Backfindr em entender e melhorar o serviço (art. 7º, IX). Você pode se opor (seção 9).',
      'Cookie bf_acquisition, para saber de qual canal vêm os cadastros: legítimo interesse (art. 7º, IX).',
      'Histórico do serviço e prevenção de fraude e abuso: legítimo interesse (art. 7º, IX).',
      'Preservação de dados para defesa em processo judicial, administrativo ou arbitral: exercício regular de direitos (art. 7º, VI).',
      'Cumprimento de ordem judicial ou de dever legal: obrigação legal ou regulatória (art. 7º, II).',
      'IMEI do seu próprio aparelho: consentimento (art. 7º, I). IMEI de aparelho achado: legítimo interesse, com aviso próprio (seção 12).',
    ],
  },
  {
    titulo: '4. Privacidade nas Comunicações',
    paragrafos: [
      'O aviso de quem achou um objeto seu chega pelo Backfindr. Seu e-mail, seu telefone e sua localização exata não aparecem nas páginas públicas do objeto nem para quem escaneia o QR Code. Se você aceitar o aviso, vocês trocam mensagens na área de mensagens do Backfindr, que não mostra o e-mail nem o telefone do outro participante. Tudo o que você escrever nas mensagens fica visível para a outra pessoa; por isso, não envie telefone, e-mail nem endereço. O Backfindr não garante a identidade de quem avisa nem que haverá resposta. Por quanto tempo guardamos as conversas: seção 13.',
    ],
  },
  {
    titulo: '5. Publicidade dos Registros de Objetos',
    paragrafos: [
      'Os registros destinados à divulgação pública aparecem no site: nas páginas dos objetos, nas buscas e listas, no mapa, nas páginas de cidades e de categorias e nas páginas públicas de colaboradores, e podem ser encontrados por mecanismos de busca externos, como o Google. Podemos também divulgá-los nos canais do Backfindr em redes sociais e aplicativos de mensagem.',
      'Um registro público pode mostrar título, descrição, fotos, características (como cor, marca e raça), localização aproximada, data, recompensa e situação. Nos cadastros feitos por usuários, o endereço público é reduzido a bairro, cidade e UF e as coordenadas são arredondadas (cerca de 110 metros). Existe também um perfil público que mostra o nome do usuário e a data de entrada no Backfindr.',
      'O Boost amplia a visibilidade do registro: registros com Boost em vigor aparecem antes nas listas e no mapa.',
      'O e-mail, o telefone e o IMEI não são divulgados nas páginas públicas. Por isso, evite colocar nos títulos, descrições e fotos dados pessoais desnecessários seus ou de terceiros (como nomes, documentos, telefones e endereços completos): o que você escreve ali fica público.',
    ],
  },
  {
    titulo: '6. Identificação Automatizada de Possíveis Correspondências',
    paragrafos: [
      'O Backfindr compara automaticamente os registros de objetos perdidos, roubados e achados para sugerir possíveis correspondências, usando o título, a descrição, a categoria, a cor e a localização. Quando a comparação automática fica em dúvida, uma etapa de inteligência artificial (modelo de linguagem da Anthropic) recebe o título, a descrição, a cor e a categoria dos dois registros comparados. Essa etapa não recebe fotos, nem o seu nome, e-mail ou telefone; se você escrever dados pessoais na descrição, eles seguem junto.',
      'Uma correspondência é apenas um indício: não é prova de propriedade, de identidade nem de que o objeto é o mesmo. Quem recebe o aviso decide se quer conversar, e a decisão sobre qualquer devolução é das pessoas envolvidas. Se você discordar de uma correspondência, ou quiser a revisão do que foi feito de forma automatizada, use o Canal do titular de dados (seção 14).',
      'Sobre o uso desses dados para treinar modelos do fornecedor: não temos como afirmar essa informação nesta política; ela será incluída quando for verificada junto ao fornecedor.',
    ],
  },
  {
    titulo: '7. Armazenamento e Segurança',
    paragrafos: [
      'Adotamos medidas técnicas e organizacionais para proteger os dados; nenhuma medida elimina todos os riscos. As principais, que o código do serviço aplica:',
    ],
    itens: [
      'O acesso ao site usa HTTPS.',
      'Senhas são guardadas somente como hash bcrypt.',
      'Os tokens de autenticação expiram automaticamente.',
      'O IMEI é guardado cifrado (AES-256-GCM) e nunca é exibido em páginas públicas.',
      'A chave Pix de colaboradores é guardada cifrada.',
      'As áreas administrativas só abrem para contas de administrador.',
      'Os dados ficam em fornecedores de infraestrutura (seção 8). Podem existir cópias de segurança periódicas: um dado apagado pode continuar nelas por algum tempo, até serem substituídas; o IMEI, nelas, continua cifrado.',
    ],
  },
  {
    titulo: '8. Compartilhamento, Fornecedores e Transferência Internacional',
    paragrafos: [
      'Compartilhamos dados pessoais com fornecedores que operam o serviço e com os fornecedores das ferramentas de medição, apenas no que cada um precisa. Fornecedores e o que cada um recebe:',
    ],
    itens: [
      'Vercel (hospedagem do site e do aplicativo): as requisições ao site, incluindo endereço IP e dados do navegador, e o conteúdo que passa pelo aplicativo.',
      'Banco de dados gerenciado (Supabase, PostgreSQL): os dados do cadastro, dos registros, das mensagens e dos eventos; o IMEI, só cifrado e em hash.',
      'Armazenamento de arquivos compatível com S3 (Cloudflare R2): as fotos dos registros.',
      'Resend (envio de e-mails): seu endereço de e-mail, seu nome e o conteúdo dos e-mails de aviso.',
      'Mapbox (mapas e busca de endereços): as coordenadas e os endereços consultados e, ao usar mapas, o endereço IP do visitante.',
      'Mercado Pago (pagamento de Boosts): o valor, a descrição do Boost com o título do objeto e os identificadores internos do pedido; os dados de pagamento que você digita ficam com o Mercado Pago.',
      'Stripe (planos pagos, com novas assinaturas hoje pausadas): o e-mail do titular e os dados da assinatura.',
      'Google Analytics 4 e PostHog (medição de uso, seção 11): dados de navegação e eventos de uso; o PostHog recebe o identificador interno da conta quando você está conectado.',
      'Anthropic (etapa de inteligência artificial da identificação de correspondências, seção 6): título, descrição, cor e categoria de dois registros.',
      'OpenAI (assistente virtual do site): o texto que você escreve ao assistente e, se você estiver conectado, o seu nome e dados dos seus registros e avisos, quando o assistente usa inteligência artificial.',
      'Google (login com a sua conta Google): nome, e-mail e foto da sua conta, conforme a seção 10.',
      'Serviços de notificação do navegador (push): o conteúdo da notificação e a inscrição do navegador, se você ativar as notificações.',
      'Provedor de mensagens do WhatsApp (módulos opcionais de entrega, portaria e custódia, quando configurado): telefone e texto da mensagem.',
    ],
    depois: [
      'Transferência internacional: alguns desses fornecedores tratam dados fora do Brasil, inclusive nos Estados Unidos: o PostHog trata dados nos Estados Unidos; o Google Analytics 4 e os fornecedores de hospedagem, de banco de dados, de e-mail, de pagamento e de inteligência artificial podem tratar dados em outros países, inclusive nos Estados Unidos. Essas transferências são feitas para as finalidades desta política, com base no art. 33 da LGPD. Também podemos compartilhar dados para cumprir obrigações legais ou ordens judiciais e, quando a base legal aplicável for o consentimento, mediante sua obtenção. Não vendemos dados pessoais.',
    ],
  },
  {
    titulo: '9. Seus Direitos (LGPD)',
    paragrafos: [
      'De acordo com a Lei Geral de Proteção de Dados (LGPD, art. 18), você tem direito a: confirmação da existência de tratamento; acesso aos seus dados; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei; portabilidade dos dados; eliminação dos dados tratados com o seu consentimento; informação sobre as entidades com as quais compartilhamos dados; informação sobre a possibilidade de não fornecer consentimento e sobre as consequências da recusa; e retirada do consentimento que tenha dado (como o do IMEI). Você também pode se opor ao tratamento feito com base em legítimo interesse (como a medição de uso) e pedir a exclusão da sua conta e dos seus dados.',
      `Você tem ainda o direito de peticionar à Autoridade Nacional de Proteção de Dados (ANPD). Exerça seus direitos pelo Canal do titular de dados: ${EMAIL_CANAL_TITULAR}.`,
      'A exclusão da conta é tratada pela equipe a partir do seu pedido (seção 14). Dados que precisamos guardar para cumprir obrigação legal, apurar uma denúncia ou defender direitos em processo podem ser mantidos pelo tempo necessário.',
    ],
  },
  {
    titulo: '10. Uso de Dados do Google (Google API Services User Data Policy)',
    paragrafos: [
      'O uso e a transferência de informações recebidas das APIs do Google para qualquer outro aplicativo pelo Backfindr obedecerão à Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data Policy), incluindo os requisitos de Uso Limitado (Limited Use). Não utilizamos os dados do Google para veicular anúncios.',
    ],
  },
  {
    titulo: '11. Cookies e Medição de Uso',
    paragrafos: [
      'Utilizamos cookies essenciais para autenticação e preferências de sessão. Também guardamos no seu navegador um cookie próprio, chamado bf_acquisition, para atribuição de origem da visita: ele registra de qual canal você chegou ao Backfindr (parâmetros de campanha, site de origem e página de entrada), é gravado na primeira visita que traz algum sinal de origem e vale por 90 dias, sem ser renovado a cada visita. Se você criar uma conta, esses dados são copiados para o seu cadastro e ficam guardados enquanto a conta existir; não há hoje um prazo automático menor para eles.',
      'Usamos ferramentas de medição de terceiros para entender como o serviço é usado e melhorá-lo, com legítimo interesse (seção 3). O Google Analytics 4 mede as páginas visitadas e o uso do site. O PostHog mede eventos de uso e associa esses eventos ao identificador interno da conta quando você está conectado; a gravação de sessões do PostHog está desativada na configuração do projeto. Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog. Essas ferramentas podem gravar cookies ou dados no seu navegador e receber informações como páginas visitadas, tipo de aparelho e interações. Não vendemos dados pessoais.',
      'O Microsoft Clarity, que gravava a interação com a página em modo de mascaramento rígido, não está em uso desde 19 de dezembro de 2026. Antes de qualquer religamento, esta política será atualizada. Os dados que ele já coletou seguem os prazos da ferramenta: gravações por até 30 dias e dados agregados (cliques e mapas de calor) por até 13 meses.',
      'Prazo de retenção da medição, por ferramenta: o Google Analytics 4 guarda dados de evento e de usuário por 14 meses; o PostHog guarda eventos por até 12 meses e não grava sessões. Você pode bloquear ou limitar cookies e rastreadores nas configurações do seu navegador.',
    ],
  },
  {
    titulo: '12. IMEI do Aparelho (opcional)',
    ancora: 'imei',
    paragrafos: [
      'Ao registrar um celular ou eletrônico, você pode informar o IMEI (até dois, quando o aparelho possuir mais de um IMEI). É opcional. Finalidade: usar o IMEI apenas como chave interna para avisar você, ou quem registrou o aparelho como achado, quando outro cadastro do Backfindr traz o mesmo IMEI.',
      'Aparelho seu: a base legal é o seu consentimento (art. 7º, I), dado quando você preenche o campo, e que você pode retirar a qualquer momento removendo o IMEI do cadastro. Aparelho que você achou: o IMEI é tratado com base no legítimo interesse (art. 7º, IX) em tentar identificar o dono, apenas para essa finalidade, e o campo tem um aviso próprio.',
      'Quem vê: somente você, na edição do seu cadastro. O IMEI não aparece em páginas públicas, buscas, mensagens, e-mails nem notificações, e o aviso de coincidência não traz o IMEI, nem seu nome, telefone ou e-mail; quem recebe o aviso decide se quer conversar. Armazenamento: cifrado.',
      'Acesso interno da equipe, sem que o IMEI seja mostrado a outros usuários: em caso de suspeita de fraude, de IMEI repetido em contas diferentes, para apurar uma denúncia ou para cumprir obrigação legal.',
      'Retenção: guardamos o IMEI enquanto o registro existir e a finalidade existir. Quando o registro deixa de ser perdido, roubado ou achado (por exemplo, é marcado como devolvido ou arquivado), o IMEI deixa de ser usado para avisos, mas continua guardado, cifrado, até você removê-lo ou até o objeto ou a conta serem excluídos; ainda não há rotina automática que o elimine nesse caso. Ao removê-lo, o valor cifrado e o código de comparação (hash) são apagados, e também a marca interna de revisão que ele tenha gerado (ela guarda apenas o código de comparação). Cópias de segurança podem manter o IMEI, sempre cifrado, até serem substituídas.',
    ],
  },
  {
    titulo: '13. Conversas entre Quem Achou e o Dono',
    paragrafos: [
      'As mensagens trocadas na área de mensagens do Backfindr ficam guardadas para permitir a devolução do objeto e para o caso de você precisar delas depois. Depois que a conversa é encerrada, o conteúdo das mensagens é mantido por 12 meses e então apagado. Em caso de denúncia, suspeita fundamentada de fraude, disputa, obrigação legal ou ordem judicial, o conteúdo pode ser preservado por até 3 anos ou por prazo adicional que a situação exigir, para apuração e para o exercício de direitos.',
      'Você pode pedir a exclusão do conteúdo das suas conversas pelo Canal do titular de dados (seção 14); atendemos o pedido, salvo quando a guarda for necessária para cumprir obrigação legal, apurar uma denúncia ou exercer direitos em processo.',
      'Se a sua conta for excluída, a conversa deixa de apontar para o seu cadastro (desvinculação da identificação direta); o texto que você escreveu pode continuar a existir até os prazos acima, e o que você escreveu nele pode, por si só, identificar você.',
      'O acesso da equipe ao conteúdo das conversas é restrito e feito por motivo (denúncia, suspeita de fraude, disputa, obrigação legal ou ordem judicial). Registros técnicos de acesso à aplicação são tratados separadamente do conteúdo das mensagens; o Backfindr não grava endereço IP em claro nas conversas, e os registros técnicos de acesso ficam com os fornecedores de hospedagem (seção 8).',
    ],
  },
  {
    titulo: '14. Canal do Titular de Dados e Prazos',
    paragrafos: [
      `Canal do titular de dados: ${EMAIL_CANAL_TITULAR}. Os pedidos são atendidos nos prazos previstos na legislação e na regulamentação. Pela LGPD (art. 19), a confirmação da existência de tratamento e o acesso aos dados são atendidos de forma imediata, em formato simplificado, ou por declaração completa em até 15 dias, contados do pedido.`,
    ],
  },
];
