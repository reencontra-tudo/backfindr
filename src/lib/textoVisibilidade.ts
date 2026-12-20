// Texto da tela de sucesso sobre onde o registro aparece. Só diz o que o código prova (conferido em 20/12/2026):
//  - mapa (objects/map), lista pública (objects/public) e Feed (lib/feed/query.ts) só mostram status lost, found e stolen;
//  - o mapa exige local informado (coordenadas ou endereço) e registro público; o Feed exclui cadastro legado.
// Para 'protected' (o QR Code colado no objeto) o registro NÃO aparece em nenhuma dessas páginas. Sem prometer visibilidade.
export function textoVisibilidade(status: string): { titulo: string; texto: string } {
  if (status === 'protected') {
    return {
      titulo: 'Seu registro fica protegido',
      texto: 'Ele só aparece nas páginas públicas (mapa e lista) se você marcá-lo como perdido, achado ou roubado.',
    };
  }
  return {
    titulo: 'Mapa e lista públicos',
    texto: 'Seu registro pode aparecer no mapa e na lista públicos do Backfindr quando está público e tem local informado.',
  };
}
