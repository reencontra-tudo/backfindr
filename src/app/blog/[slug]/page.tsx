import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, Clock, Calendar, Tag } from 'lucide-react';
import RodapePublico from '@/components/RodapePublico';

// Texto inline dos artigos (escritos neste arquivo, nunca vindos de usuário): **negrito** e links INTERNOS no formato [texto](/caminho).
// Só caminhos que começam com «/» viram link; qualquer outro endereço fica como texto.
function inline(texto: string): string {
  return texto
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white">$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '<a href="$2" class="text-teal-400 underline underline-offset-2 hover:text-teal-300">$1</a>');
}

const POSTS: Record<string, {
  title: string; description: string; date: string; readTime: string;
  category: string; content: string;
}> = {
  'como-recuperar-objeto-perdido-sao-paulo': {
    title: 'Como recuperar um objeto perdido em São Paulo',
    description: 'Guia completo com os melhores passos para recuperar objetos perdidos na cidade de São Paulo, desde achados e perdidos até plataformas digitais.',
    date: '10 abr 2026', readTime: '7 min', category: 'Guias',
    content: `
Perder um objeto numa cidade grande como São Paulo dá a sensação de que ele sumiu para sempre. Na prática, muita coisa que se perde é entregue a alguém: um funcionário, um vigilante, um motorista, um vizinho. O que costuma faltar é o caminho entre quem achou e quem perdeu. Este guia reúne passos que você pode fazer no mesmo dia, em ordem, e que servem para celular, carteira, chaves, mochila, documentos e até animais.

## 1. Pare e reconstrua o seu trajeto

Antes de sair procurando, anote onde você esteve desde a última vez em que teve certeza de estar com o objeto: horários aproximados, meios de transporte, lojas, bares, consultórios, escritórios. Esse roteiro diz a quem ligar. Se você perdeu dentro de um táxi ou carro por aplicativo, o próprio aplicativo costuma ter um canal para contato com o motorista; use o histórico da corrida.

## 2. Volte ao lugar e fale com quem estava lá

Se o último lugar foi um estabelecimento, volte e converse com a recepção, o caixa ou a segurança. Peça para olhar o local com calma e deixe um contato. Muitos objetos ficam guardados por dias numa gaveta, e quem trabalha ali só entrega a quem descreve algo que só o dono saberia, como a cor da capinha, um risco na tela ou o chaveiro.

## 3. Consulte os canais oficiais do transporte

Metrô, trens, ônibus e aeroportos têm canais próprios de achados e perdidos. Horários, endereços, telefones e prazos de guarda mudam com o tempo, então confirme tudo no site ou na central oficial da empresa antes de se deslocar. Leve um documento com foto e, se tiver, a descrição e fotos do objeto.

## 4. Registre a ocorrência no Backfindr

Cadastre o objeto como perdido, com título claro, categoria, cor, marca, detalhes que o diferenciam e o local aproximado. Quanto mais específico o registro, mais fácil para quem achou reconhecer o que tem em mãos. Quem encontra algo também pode registrar como achado, e o sistema compara automaticamente os registros. Uma sugestão de correspondência não é uma confirmação: confira os detalhes antes de combinar qualquer coisa.

## 5. Avise a sua rede de forma segura

Grupos de bairro, de condomínio e de trabalho ajudam. Poste uma foto parecida com o objeto, a região e o período em que se perdeu. Evite divulgar telefone, endereço de casa ou dados de documentos em publicações abertas; peça que as pessoas respondam por mensagem e combine a entrega num lugar movimentado, de preferência durante o dia.

## 6. Documentos e objetos de valor: registre um boletim de ocorrência

Para documentos, celular, carteira e qualquer coisa que possa ser usada em golpe, registre um boletim de ocorrência. Em muitos estados é possível fazer online pela delegacia eletrônica da Polícia Civil; confira o site oficial do seu estado. O boletim ajuda na segunda via e protege você caso alguém use o documento.

## 7. Se for o celular

Use o recurso de localizar dispositivo do seu sistema (o do Google ou o da Apple), peça o bloqueio do chip à operadora, troque as senhas de e-mail e de bancos e avise o banco se havia aplicativos financeiros abertos. Anote o IMEI do aparelho (na caixa ou digitando *#06#, quando você ainda tem o aparelho) para registrar no boletim.

## 8. Cuidado com golpes

Quem perde algo e divulga fica exposto a golpistas que dizem ter achado o objeto e pedem dinheiro ou códigos de verificação. Nunca pague para receber o que é seu e nunca informe códigos recebidos por mensagem. Se a pessoa se recusar a descrever o objeto ou a encontrar você pessoalmente, desconfie.

## 9. Mantenha o registro atualizado

Se o objeto aparecer, marque como resolvido no Backfindr. Se continuar perdido, revise o registro depois de alguns dias: inclua novos detalhes, melhore a foto, corrija o local. Confira também a página de [achados e perdidos de São Paulo](/achados-perdidos/sao-paulo), que reúne canais da cidade e ocorrências registradas na região.

---

Um QR Code no objeto é um passo opcional de prevenção. Ele só ajuda se alguém achar o objeto e escanear o código, e não substitui os passos acima. O mais importante é agir cedo, descrever bem e usar os canais oficiais em paralelo.
    `.trim(),
  },
  'qr-code-para-pets-como-funciona': {
    title: 'QR Code para pets: como funciona e por que usar',
    description: 'Entenda como o QR Code do Backfindr pode salvar a vida do seu pet em caso de fuga ou perda.',
    date: '8 abr 2026', readTime: '6 min', category: 'Pets',
    content: `
Perder um pet é uma das experiências mais angustiantes para um tutor. A boa notícia é que existem hábitos simples, feitos antes e depois da fuga, que aumentam as chances de reencontro. A identificação do animal é um deles. Aqui você entende como o QR Code do Backfindr entra nessa história, o que ele não faz e o que mais vale fazer.

## O essencial vem antes da tecnologia

Um animal bem identificado é devolvido com mais facilidade. Use sempre coleira com plaquinha legível, mantenha vacinas e dados atualizados na clínica veterinária e, se o seu pet tem microchip, confirme que o cadastro do chip está com o seu telefone correto. Tenha fotos nítidas e recentes, de frente, de lado e do corpo inteiro, mostrando marcas que o diferenciam. Essas fotos serão a base de qualquer cartaz ou publicação.

## Onde entra o QR Code

O QR Code é um segundo passo, opcional. No Backfindr, cada ocorrência tem um código que pode ser impresso e preso à coleira ou a uma plaquinha. Se alguém encontrar o animal, pode escanear o código com a câmera do celular e abrir a página da ocorrência, onde há um botão para avisar o tutor. O aviso fica registrado na ocorrência. Não há garantia de resposta nem de que o animal seja encontrado por alguém que conheça o recurso, por isso o QR Code complementa, e não substitui, a plaquinha com telefone e o microchip.

Uma vantagem é que a página pode ser atualizada: se você trocar de telefone ou mudar uma informação, não precisa fazer outra plaquinha.

## Se o seu pet fugiu: o que fazer nas primeiras horas

1. Procure por perto, chamando com calma e levando algo que ele reconheça, como a ração ou um brinquedo. Muitos animais ficam escondidos perto de casa, assustados.
2. Peça ajuda a vizinhos, porteiros, entregadores e comerciantes da região. Mostre a foto.
3. Faça buscas no início da manhã e no fim da tarde, quando há menos barulho.
4. Registre o desaparecimento no Backfindr, como perdido, com foto, raça aparente, cor, porte, marcas e o último local onde foi visto.
5. Avise clínicas veterinárias e abrigos da região e pergunte se há algum animal com as características do seu. Cada município tem órgãos e canais próprios para animais recolhidos; veja os do seu na página da sua cidade em [achados e perdidos por cidade](/achados-perdidos).
6. Divulgue em grupos de bairro e redes sociais, sem colocar endereço de casa ou outros dados pessoais em publicações abertas.

## Como escrever um bom registro

- Descreva o que só o tutor saberia confirmar: uma cicatriz, o tipo de latido, um jeito de andar. Guarde um detalhe para conferir com quem disser que achou, sem divulgar.
- Informe se o animal tem coleira, plaquinha ou microchip, se é castrado e se atende pelo nome.
- Se for o caso, informe se ele toma medicamento ou precisa de cuidado especial. Essa informação é útil e dá urgência humana ao pedido, sem exageros.

## Quando alguém avisa que achou

Confirme com perguntas simples: pergunte a cor exata da coleira, uma marca no corpo ou o nome. Combine a entrega num lugar público e movimentado. Não envie dinheiro adiantado e não passe códigos recebidos por mensagem. Se estiver inseguro, leve alguém junto.

## Se você achou um animal

Verifique se há plaquinha ou microchip (clínicas veterinárias costumam ler o chip sem custo ou com custo baixo; pergunte). Tire fotos, registre no Backfindr como achado, avise vizinhos e mantenha o animal em local seguro até encontrar o tutor. Não diga o endereço onde o animal será entregue em publicações abertas.

---

Cadastre o seu pet com fotos atualizadas e deixe os dados de contato em dia. O QR Code é uma camada extra de prevenção, e funciona melhor junto com a coleira com plaquinha, o microchip e uma rede de vizinhos que conhece o seu animal.
    `.trim(),
  },
  'documentos-perdidos-o-que-fazer': {
    title: 'Perdeu documentos? Veja o que fazer passo a passo',
    description: 'RG, CPF, CNH, passaporte — saiba exatamente o que fazer quando perde documentos importantes.',
    date: '5 abr 2026', readTime: '8 min', category: 'Documentos',
    content: `
Perder documentos assusta, e com razão: RG, CPF, CNH, passaporte, carteira de trabalho e cartões podem ser usados por terceiros para abrir contas, pedir crédito ou aplicar golpes. A boa notícia é que existe uma ordem de ações que reduz o risco e acelera a segunda via. Siga este roteiro e adapte ao seu caso. Procedimentos, taxas e prazos mudam por estado e com o tempo; sempre confirme no site oficial do órgão.

## Passo 1: Registre um boletim de ocorrência

Faça o quanto antes. Muitos estados permitem o registro online pela delegacia eletrônica da Polícia Civil. Informe quais documentos foram perdidos, o local e o período. O boletim é exigido em vários pedidos de segunda via e protege você caso alguém use o documento.

## Passo 2: Bloqueie o que dá acesso a dinheiro

- **Cartões de crédito e débito:** ligue para o banco e peça o bloqueio. Aproveite para verificar compras e transferências recentes.
- **Aplicativos de banco:** troque senhas e remova o aparelho perdido da lista de dispositivos autorizados, se for o caso.
- **Chip do celular:** se o celular foi junto, peça o bloqueio à operadora para evitar clonagem e recebimento de códigos de verificação.

## Passo 3: Proteja o seu CPF e o seu nome

Documentos perdidos podem ser usados para pedir crédito. Consulte o Registrato, serviço do Banco Central que mostra contas e relacionamentos financeiros em seu nome, e acompanhe o seu cadastro nos birôs de crédito. Se aparecer algo que você não reconhece, conteste logo com a instituição e guarde os protocolos.

## Passo 4: Peça a segunda via

Cada documento tem um órgão responsável:

- **RG:** órgão de identificação civil do seu estado. Em alguns lugares o agendamento é feito online.
- **CNH:** Detran do estado onde ela foi emitida. O documento digital pode ser usado em muitos casos, mas confira a regra aplicável.
- **CPF:** o número não muda; você pode emitir o comprovante no site da Receita Federal.
- **Passaporte:** Polícia Federal, com agendamento e pagamento de taxa. Consulte as regras atuais no site oficial.
- **Título de eleitor:** Justiça Eleitoral, com opção digital em aplicativo oficial.
- **Carteira de trabalho:** a versão digital está disponível no aplicativo oficial do governo, com acesso pela conta gov.br.

## Passo 5: Registre também no Backfindr

Cadastre o documento como perdido para que, se alguém o achar e registrar como achado, o sistema possa sugerir uma correspondência. Para a sua segurança, o formulário de documento pede só o tipo, o nome do titular e os últimos quatro dígitos do número; não digite o número completo nem envie foto do documento em publicações abertas. Em ocorrências de documento achado, o nome do titular não é mostrado publicamente.

## Passo 6: Avise quem pode ter achado

Se você perdeu num lugar específico, deixe o seu contato com o local e com o transporte usado. Para documentos, muita gente entrega ao órgão emissor, a uma delegacia ou aos Correios. Pergunte nesses canais se algum documento com o seu nome foi recebido.

## Cuidados com golpes

Golpistas monitoram publicações de perda. Ignore quem pedir dinheiro para devolver documentos, quem pedir códigos recebidos por mensagem ou quem enviar links para confirmar dados. Documento achado deve ser devolvido sem custo: combine a entrega num local público ou retire no órgão que recebeu.

## Prevenção

- Tire fotos dos documentos e guarde em local seguro, com senha, e não em uma galeria aberta.
- Prefira carregar a versão digital quando ela for aceita, e deixe o original em casa.
- Anote os números principais em um cofre de senhas ou outro lugar seguro.
- Ao encontrar um documento de outra pessoa, não publique foto dele nas redes. Entregue a um órgão público ou registre como achado no Backfindr, sem colocar o nome completo do titular no texto.

---

Perder um documento dá trabalho, mas ações rápidas reduzem os riscos. Registre o boletim, bloqueie o que envolve dinheiro, peça a segunda via e use o Backfindr para ampliar as chances de o original voltar. O QR Code, quando usado em objetos de valor, é um passo opcional de prevenção e não substitui esses cuidados.
    `.trim(),
  },
  'ia-para-encontrar-objetos-perdidos': {
    title: 'Como a IA do Backfindr encontra objetos perdidos',
    description: 'Entenda o algoritmo de matching por inteligência artificial que cruza objetos perdidos com achados em tempo real.',
    date: '2 abr 2026', readTime: '6 min', category: 'Tecnologia',
    content: `
Quando alguém perde um objeto e outra pessoa o encontra, as duas dificilmente se cruzam. Uma procura nos lugares onde passou; a outra guarda o objeto sem saber de quem é. Registrar as duas pontas num mesmo lugar ajuda, mas fica difícil conferir tudo na mão. É aí que entra a comparação automática do Backfindr. Veja, de forma direta, o que ela faz, o que não faz e como você pode ajudar o sistema a ajudar você.

## O problema clássico

Sem um ponto comum de registro, quem achou precisa descobrir a quem entregar, e quem perdeu precisa descobrir onde procurar. Muitos objetos ficam guardados em gavetas, portarias e achados e perdidos de empresas sem que o dono saiba. Registros públicos, descrições claras e uma busca que cruze essas informações encurtam o caminho.

## O que o sistema compara

Quando você registra um objeto perdido ou roubado, o Backfindr procura, entre as ocorrências de achados, registros que se pareçam com o seu. Entre os sinais considerados estão:

- **As palavras da descrição:** o título e o texto do registro precisam ter termos em comum que realmente identificam o objeto. Cor sozinha não basta.
- **A categoria:** celular só é comparado com celular, documento com documento, e assim por diante.
- **O local:** registros próximos têm mais peso do que registros distantes.
- **A cor e a marca,** quando informadas.
- **A ordem das datas:** um objeto perdido só é comparado com achados feitos depois da perda.

Registros muito antigos importados de outro sistema não são comparados automaticamente. Registros públicos extraídos de notícias também não são comparados entre si, porque não há uma pessoa em cada lado para confirmar.

## O que é uma sugestão

Uma correspondência é só uma sugestão. O sistema pode apontar dois registros que parecem iguais e não são, por exemplo dois celulares da mesma cor. Por isso, a decisão final é sempre humana: leia os detalhes, compare fotos e faça perguntas que só o dono saberia responder antes de combinar a entrega.

## Como o seu registro ajuda a comparação

1. **Seja específico no título:** "Mochila preta com chaveiro de coruja" funciona melhor que "Mochila".
2. **Informe cor, marca e modelo** quando souber.
3. **Descreva sinais de uso:** arranhões, figurinhas coladas, capas, bordados, rachaduras.
4. **Indique um local próximo do real:** o endereço exato não aparece publicamente; só o bairro e a cidade.
5. **Adicione fotos nítidas** quando possível.
6. **Informe datas e horários aproximados** de quando perdeu ou achou.

## O que a comparação não faz

Ela não garante que o objeto será encontrado. Ela depende de alguém ter registrado o achado, e hoje isso ainda é a parte mais difícil. Por isso vale divulgar, procurar nos canais oficiais e avisar a sua rede ao mesmo tempo. Também não promete resposta: se alguém avisa que achou o seu objeto, o aviso fica registrado na ocorrência; não há garantia de resposta.

## Privacidade

O Backfindr mostra publicamente só o necessário para reconhecer o objeto. Nomes de pessoas em registros extraídos de notícias são ocultados, e o endereço dos cadastros de usuários aparece só com bairro e cidade. Evite colocar telefone, e-mail ou endereço no texto do registro.

## Se alguém avisar que achou

Peça uma descrição de algo que não está no registro, combine a entrega num lugar público e movimentado e nunca pague para receber o que é seu. Se o objeto for devolvido, marque a ocorrência como resolvida para não gerar novos avisos.

---

A tecnologia ajuda a encurtar o caminho, mas o resultado depende de registros bem feitos dos dois lados. Cadastre o que perdeu ou achou, com detalhes, e use também os canais oficiais da sua cidade, que você encontra na página de [achados e perdidos por cidade](/achados-perdidos).
    `.trim(),
  },
  'objetos-perdidos-no-metro-sp': {
    title: 'Objetos perdidos no Metrô de SP: como recuperar',
    description: 'Guia completo sobre o setor de achados e perdidos do Metrô de São Paulo e como aumentar suas chances de recuperação.',
    date: '28 mar 2026', readTime: '5 min', category: 'Guias',
    content: `
Metrô, trens e ônibus movimentam muita gente todos os dias, e esquecer um objeto no banco, na plataforma ou na catraca acontece com qualquer pessoa. A recuperação depende de agir cedo e de usar o canal certo. Este guia mostra o caminho para quem perdeu algo no transporte público de São Paulo e como combinar os canais oficiais com o registro no Backfindr.

## Antes de tudo: confirme no canal oficial

Horários de funcionamento, endereços, telefones, documentos exigidos e prazos de guarda dos objetos mudam com o tempo e variam entre metrô, trens e ônibus. Por isso, antes de ir pessoalmente, procure o canal de achados e perdidos no site oficial da empresa responsável pela linha ou pela viagem, ou ligue para a central de atendimento. Leve um documento com foto e anote a data, o horário aproximado, a linha, o sentido e a estação ou o ponto.

## O que fazer logo depois de perceber a perda

1. **Lembre da estação e do horário.** Quanto mais exato o trecho, mais fácil localizar o objeto.
2. **Fale com um agente.** Se ainda estiver na estação, procure o atendimento. Em muitos casos os objetos são entregues à própria equipe no mesmo dia.
3. **Entre em contato com o canal oficial.** Descreva o objeto com detalhes e anote o número do protocolo, se houver.
4. **Registre no Backfindr.** Cadastre como perdido, informando a categoria, a cor, a marca, os detalhes e o trajeto aproximado. Se alguém registrar o achado, o sistema pode sugerir uma correspondência.

## Se for o celular

Use o recurso de localizar dispositivo do Google ou da Apple logo que possível, peça o bloqueio do chip à operadora e troque as senhas de e-mail e banco. Se o celular estiver com bateria, ele pode mostrar a última posição conhecida. Não vá a locais desconhecidos sozinho para buscar o aparelho; se a localização apontar para um lugar suspeito, procure a polícia.

## Se for carteira ou documentos

Bloqueie os cartões, registre um boletim de ocorrência e peça a segunda via do que for necessário. O texto sobre [documentos perdidos](/blog/documentos-perdidos-o-que-fazer) explica o passo a passo. Procure também a delegacia mais próxima, porque documentos achados costumam ser encaminhados a órgãos públicos.

## Descreva bem para ser reconhecido

Em achados e perdidos, quem entrega o objeto precisa ter certeza de que está dando ao dono certo. Prepare uma descrição que só você saberia: marca do aparelho, cor da capa, conteúdo da mochila, riscos, figurinhas coladas, o chaveiro. Se tiver foto antiga do objeto, leve; ela ajuda a comprovar.

## Dicas para não perder de novo

- Antes de descer, olhe o assento, o porta-objetos e o chão.
- Prenda a mochila na frente do corpo e use bolsos internos para o celular e a carteira.
- Tire uma foto dos seus pertences principais e guarde em lugar seguro.
- Coloque um contato dentro da mochila (e-mail, por exemplo), sem endereço de casa.
- Um QR Code com os dados de contato pode ser colado no objeto como um passo opcional, mas ele só funciona se alguém achar e escanear; não substitui o atendimento oficial.

## Quando o objeto não aparece

Nem sempre o objeto chega ao canal oficial. Se após alguns dias não houver notícia, mantenha o registro no Backfindr ativo, revise a descrição e confira a página de [achados e perdidos de São Paulo](/achados-perdidos/sao-paulo), que lista canais da cidade e ocorrências registradas na região.

---

Combine os canais oficiais com um registro bem descrito. Uma coisa não exclui a outra: a empresa pode estar com o objeto sem saber de quem é, e uma boa descrição aproxima os dois lados.
    `.trim(),
  },
  'como-proteger-bagagem-viagem': {
    title: 'Como proteger sua bagagem em viagens com QR Code',
    description: 'Dicas práticas para proteger malas e bagagens em viagens nacionais e internacionais usando tecnologia.',
    date: '25 mar 2026', readTime: '7 min', category: 'Viagens',
    content: `
Bagagem extraviada é um dos contratempos mais comuns em viagens. Na maioria das vezes a mala aparece, mas o caminho é mais fácil quando você se prepara antes, age já no aeroporto e acompanha o processo. Este guia reúne cuidados para viagens nacionais e internacionais, sem depender de nenhum produto específico.

## Antes de viajar

1. **Fotografe a mala** por fora e por dentro, mostrando modelo, cor e detalhes únicos. Faça o mesmo com o conteúdo de maior valor.
2. **Evite malas muito comuns.** Uma fita colorida na alça, um cadeado diferente ou uma capa personalizada ajudam você a reconhecer a mala na esteira e evitam trocas.
3. **Identifique por fora e por dentro.** Coloque uma etiqueta externa e uma folha dentro da mala com o seu nome e um contato, como e-mail ou telefone. Não coloque o endereço da sua casa onde qualquer pessoa possa ler.
4. **Leve o essencial na bagagem de mão:** remédios, documentos, carregador, objetos de valor e uma troca de roupa.
5. **Guarde os comprovantes.** Mantenha acessível a etiqueta de bagagem (tag), o cartão de embarque e o comprovante de despacho.
6. **Leia as regras da companhia aérea** sobre peso, tamanho e itens que podem ou não ir despachados, e sobre a cobertura em caso de extravio.

## Sobre o QR Code na mala

Um QR Code com os dados da sua ocorrência no Backfindr pode ser colado dentro ou fora da mala como um passo opcional. Se alguém achar a mala e escanear o código, abre a página da ocorrência, onde é possível avisar você. Ele não garante que alguém escaneie nem que responda, e não substitui a etiqueta física com um contato nem o procedimento oficial da companhia. Onde colocar: na alça, em um bolso interno e dentro da mala, em um papel.

## Rastreadores

Dispositivos de rastreamento colocados dentro da mala podem ajudar a saber onde ela está. Eles dependem de bateria, de rede de outros aparelhos próximos e das regras do aeroporto e da companhia; confira se o uso é permitido e lembre que eles não substituem o registro do extravio.

## Se a mala não chegar

1. **Não saia do aeroporto sem registrar.** Procure o balcão da companhia ainda na área de desembarque e abra o registro de bagagem extraviada (o PIR, formulário padrão do setor). Peça uma cópia.
2. **Informe um endereço e contato** onde você será encontrado e peça o número do protocolo.
3. **Pergunte os prazos** e a política de reembolso para compras essenciais enquanto a mala não chega. Guarde notas fiscais.
4. **Acompanhe o processo** pelo canal indicado pela companhia e registre cada contato.
5. **Registre no Backfindr** com foto, descrição e detalhes. Se alguém registrar um achado compatível, o sistema pode sugerir uma correspondência.
6. **Confira o seguro viagem ou o cartão** usado na compra: algumas apólices e cartões cobrem atrasos e extravio, com regras próprias.

## Se você achou uma mala ou bolsa

Entregue ao balcão da companhia ou ao setor de achados e perdidos do local, e registre como achado no Backfindr, sem publicar fotos de documentos ou etiquetas com dados pessoais. Não revele o endereço de quem for dono em publicações abertas.

## Cuidados com golpes

Quem divulga uma mala perdida pode ser abordado por pessoas que dizem tê-la achado e pedem dinheiro adiantado. Combine entregas em locais públicos e confirme a descrição com perguntas sobre o conteúdo.

---

O que mais ajuda é a combinação: mala fácil de reconhecer, etiqueta com contato, fotos guardadas, registro no mesmo dia no balcão e acompanhamento. O Backfindr entra como uma camada adicional para ampliar as chances de reencontro.
    `.trim(),
  },
};

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = POSTS[params.slug];
  if (!post) return { title: 'Post não encontrado' };
  // Sem canonical próprio o artigo herda o da home do layout raiz (issue #40).
  const url = `https://backfindr.com/blog/${params.slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: { title: post.title, description: post.description, type: 'article', url },
  };
}

export default function BlogPost({ params }: { params: { slug: string } }) {
  const post = POSTS[params.slug];
  if (!post) notFound();

  const paragraphs = post.content.split('\n\n');

  return (
    <div className="min-h-screen bg-[#060809] text-white">
      {/* Header */}
      <header className="border-b border-white/[0.06] bg-[#060809]/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/blog" className="flex items-center gap-2 text-white/40 hover:text-white transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" />
            Blog
          </Link>
          <Link href="/" className="text-teal-400 font-semibold text-sm">Backfindr</Link>
        </div>
      </header>

      {/* Article */}
      <article className="max-w-3xl mx-auto px-6 py-12">
        {/* Meta */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <span className="flex items-center gap-1.5 text-teal-400 text-xs font-medium bg-teal-500/10 border border-teal-500/20 px-2.5 py-1 rounded-full">
            <Tag className="w-3 h-3" />
            {post.category}
          </span>
          <span className="flex items-center gap-1.5 text-white/30 text-xs">
            <Calendar className="w-3 h-3" />
            {post.date}
          </span>
          <span className="flex items-center gap-1.5 text-white/30 text-xs">
            <Clock className="w-3 h-3" />
            {post.readTime} de leitura
          </span>
        </div>

        {/* Title */}
        <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight mb-4">{post.title}</h1>
        <p className="text-white/50 text-lg leading-relaxed mb-10 border-b border-white/[0.06] pb-10">{post.description}</p>

        {/* Content */}
        <div className="prose prose-invert prose-sm max-w-none space-y-4">
          {paragraphs.map((block, i) => {
            if (block.startsWith('## ')) {
              return <h2 key={i} className="text-xl font-bold text-white mt-8 mb-3">{block.replace('## ', '')}</h2>;
            }
            if (block.startsWith('- ')) {
              const items = block.split('\n').filter(l => l.startsWith('- '));
              return (
                <ul key={i} className="space-y-2 pl-4">
                  {items.map((item, j) => (
                    <li key={j} className="text-white/60 text-sm leading-relaxed flex gap-2">
                      <span className="text-teal-400 mt-1">•</span>
                      <span dangerouslySetInnerHTML={{ __html: inline(item.replace('- ', '')) }} />
                    </li>
                  ))}
                </ul>
              );
            }
            if (block.startsWith('1. ') || block.match(/^\d+\./)) {
              const items = block.split('\n').filter(l => l.match(/^\d+\./));
              return (
                <ol key={i} className="space-y-2 pl-4">
                  {items.map((item, j) => (
                    <li key={j} className="text-white/60 text-sm leading-relaxed flex gap-2">
                      <span className="text-teal-400 font-bold flex-shrink-0">{j + 1}.</span>
                      <span dangerouslySetInnerHTML={{ __html: inline(item.replace(/^\d+\.\s*/, '')) }} />
                    </li>
                  ))}
                </ol>
              );
            }
            if (block.startsWith('---')) {
              return <hr key={i} className="border-white/[0.08] my-8" />;
            }
            return (
              <p key={i} className="text-white/60 text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: inline(block) }} />
            );
          })}
        </div>

        {/* CTA */}
        <div className="mt-12 p-6 bg-teal-500/[0.06] border border-teal-500/20 rounded-2xl text-center">
          <p className="text-white font-semibold mb-1">Pronto para proteger seus objetos?</p>
          <p className="text-white/40 text-sm mb-4">Cadastre-se gratuitamente e comece a usar o Backfindr agora.</p>
          <Link href="/auth/register"
            className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors">
            Criar conta grátis
          </Link>
        </div>

        {/* Back */}
        <div className="mt-8 text-center">
          <Link href="/blog" className="text-white/30 hover:text-white text-sm transition-colors">
            ← Ver todos os artigos
          </Link>
        </div>
      </article>
      <RodapePublico />
    </div>
  );
}
