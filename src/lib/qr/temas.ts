// Cores do QR Code por tema (tela de detalhes do objeto). Cada tema é só (módulos, fundo) em hexadecimal.
// Tema «teal»: até 20/12/2026 era branco sobre teal (contraste 2,49:1, abaixo do limite de leitura segura). Passou a módulos
// verde-escuro sobre fundo branco; o teal continua no cartão, na borda e nos textos ao redor (identidade visual mantida).
export const TEMAS_QR = {
  escuro: { fg: '14b8a6', bg: '0f172a' },
  claro:  { fg: '0f172a', bg: 'ffffff' },
  teal:   { fg: '134e4a', bg: 'ffffff' },
  cartaz: { fg: '0d1117', bg: 'ffffff' },
} as const;
