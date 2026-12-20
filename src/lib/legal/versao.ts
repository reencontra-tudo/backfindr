// Versão e vigência dos textos legais (Política de Privacidade e Termos de Uso): a ÚNICA constante do código.
// Ao mudar qualquer texto legal, troque só esta data (formato AAAA-MM-DD). NUNCA uma data futura: no dia do merge, ajustar para a data real (teste em tests/boost-aceite.test.ts). A página, o registro de aceite e o aviso do IMEI leem daqui.
export const VERSAO_TEXTOS_LEGAIS = '2026-12-20';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** «20 de dezembro de 2026» a partir de AAAA-MM-DD (sem depender de fuso horário). */
export function dataPorExtenso(versao: string = VERSAO_TEXTOS_LEGAIS): string {
  const [a, m, d] = versao.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export const LINHA_VERSAO = `Versão ${VERSAO_TEXTOS_LEGAIS} · em vigor desde ${dataPorExtenso()}`;

// Quem responde pelo Backfindr (decisão do Marcos em 19/12/2026): pessoa física, sem CPF nem endereço no texto público.
export const RESPONSAVEL_BACKFINDR = 'Backfindr, operado por Marcos Makarara, pessoa física';
export const EMAIL_CANAL_TITULAR = 'privacidade@backfindr.com';
export const EMAIL_CONTATO_LEGAL = 'legal@backfindr.com';
