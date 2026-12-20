// Texto dos Termos de Uso. Cada afirmação tem prova no código (ver o relatório do PR).
// A frase «a conversa acontece pelo chat da plataforma» segue VETADA (nenhum texto promete contato protegido; Q-32).
// Reembolso e direito de arrependimento do Boost: texto neutro «conforme a legislação aplicável»; decisão do Marcos pendente (docs/privacidade-confirmar-com-juridico.md).
import { EMAIL_CONTATO_LEGAL, RESPONSAVEL_BACKFINDR } from './versao';
import type { SecaoLegal } from './politica';

export const SECOES_TERMOS: SecaoLegal[] = [
  {
    titulo: '1. Quem Responde pelo Backfindr',
    paragrafos: [`${RESPONSAVEL_BACKFINDR}. O tratamento de dados pessoais segue a Política de Privacidade.`],
  },
  {
    titulo: '2. Aceitação dos Termos',
    paragrafos: ['Ao acessar e usar o Backfindr, você concorda com estes Termos de Uso. Se não concordar, não utilize a plataforma. Reservamo-nos o direito de atualizar estes termos a qualquer momento, com notificação prévia por e-mail.'],
  },
  {
    titulo: '3. Descrição do Serviço',
    paragrafos: ['O Backfindr é uma plataforma de apoio à recuperação de objetos perdidos, roubados ou achados. Hoje ela permite:'],
    itens: [
      'registrar objetos e gerar QR Codes únicos para colar neles;',
      'identificar automaticamente possíveis correspondências entre registros, inclusive com apoio de inteligência artificial;',
      'trocar mensagens, na área de mensagens do Backfindr, entre quem achou e o dono;',
      'informar, de forma opcional, o IMEI de celulares e eletrônicos, para receber aviso quando outro registro trouxer o mesmo IMEI;',
      'ampliar a visibilidade de um registro por meio do Boost.',
    ],
    depois: ['O Backfindr é um intermediário tecnológico: não participa da devolução dos objetos.'],
  },
  {
    titulo: '4. Uso Aceitável',
    paragrafos: ['Você concorda em usar o Backfindr apenas para fins legítimos de registro e recuperação de objetos.'],
    itens: [
      'É permitido registrar objetos próprios, objetos de terceiros com a autorização deles e objetos achados de forma legítima, com a finalidade de localizar o dono.',
      'É proibido reivindicar falsamente a propriedade de um objeto, informar dados fraudulentos, obter vantagem indevida, praticar extorsão, comercializar bens de origem ilícita, usar a plataforma para spam e praticar qualquer atividade ilegal.',
    ],
  },
  {
    titulo: '5. Objetos Achados',
    paragrafos: ['O registro de um objeto achado no Backfindr não substitui a obrigação legal de restituí-lo ao dono ou de entregá-lo à autoridade competente. Quem acha um objeto deve observar a legislação, em especial as regras sobre a restituição de coisa alheia perdida.'],
  },
  {
    titulo: '6. Segurança nas Devoluções',
    paragrafos: [
      'O Backfindr não incentiva abordagens pessoais arriscadas. Em caso de furto, roubo, ameaça, extorsão ou suspeita de crime, procure as autoridades e evite confronto. Combine devoluções, quando houver, com cautela, de preferência em locais públicos e movimentados.',
      'O Backfindr não intermedeia pagamentos entre usuários e não exige pagamento entre usuários para a devolução de um objeto. Se alguém pedir dinheiro para devolver um objeto, desconfie e, se for o caso, denuncie às autoridades. Qualquer recompensa informada em um registro é uma oferta de quem o registrou, combinada diretamente entre as pessoas.',
    ],
  },
  {
    titulo: '7. Autenticação via Terceiros (Google)',
    paragrafos: ['O Backfindr oferece a opção de login via Google para facilitar o acesso. Ao utilizar este método, você autoriza o Backfindr a acessar informações básicas do seu perfil (nome, e-mail e foto) estritamente para fins de autenticação e criação de conta, conforme detalhado em nossa Política de Privacidade.'],
  },
  {
    titulo: '8. Privacidade e Dados',
    paragrafos: ['O tratamento de dados pessoais, os prazos de guarda e os seus direitos estão na Política de Privacidade, que faz parte destes Termos. O Backfindr não garante a identidade de quem avisa nem que haverá resposta.'],
  },
  {
    titulo: '9. QR Codes e Objetos',
    paragrafos: ['Cada QR Code gerado é único e vinculado ao objeto registrado; ele funciona enquanto o registro existir e o serviço estiver disponível. O Backfindr não garante o funcionamento ininterrupto do serviço nem a permanência do QR Code em qualquer circunstância. Você é responsável pelas informações fornecidas sobre seus objetos. O Backfindr não garante a recuperação de objetos perdidos.'],
  },
  {
    titulo: '10. Planos e Boosts',
    paragrafos: ['O plano gratuito permite o registro de objetos com as funcionalidades básicas. As assinaturas de planos pagos (Pro e Business) estão temporariamente indisponíveis e não são oferecidas hoje.'],
    itens: [
      'Boost: é um pagamento único, feito na página do Mercado Pago, que amplia a visibilidade de um registro por um período de 7 dias, de 30 dias ou, no alerta regional, de 7 dias. Os valores são mostrados na página de preços antes da contratação e podem ser alterados; vale o valor mostrado no momento do pagamento.',
      'O Boost passa a valer quando a confirmação do pagamento chega ao Backfindr, e dura o período contratado a partir desse momento. Ele amplia a visibilidade do registro, mas não garante a recuperação do objeto.',
      'O Boost não está disponível para registros comprovadamente fora do Brasil.',
      'Cancelamento, reembolso e direito de arrependimento: conforme a legislação aplicável.',
    ],
  },
  {
    titulo: '11. Limitação de Responsabilidade',
    paragrafos: [
      'O Backfindr é uma plataforma de intermediação tecnológica. Não garantimos a recuperação dos objetos, a identidade dos usuários nem a veracidade das informações que eles fornecem. As tratativas entre usuários são de responsabilidade dos participantes.',
      'O Backfindr não responde por atos exclusivamente de terceiros, nas hipóteses admitidas em lei. Nada nestes Termos exclui ou limita responsabilidade que não possa ser afastada por lei, inclusive nas áreas de proteção de dados e de defesa do consumidor.',
    ],
  },
  {
    titulo: '12. Contato',
    paragrafos: [`Para dúvidas sobre estes termos, entre em contato pelo e-mail: ${EMAIL_CONTATO_LEGAL}`],
  },
];
