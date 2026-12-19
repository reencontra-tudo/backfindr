// Mapa de furtos e roubos (piloto escondido): o agregado publicado bate com o CSV de conferência, e as páginas são genéricas por categoria.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { achaLugar, categoriasComDados, lugaresDe, caminhoDe, formataNumero } from '@/lib/furtos-roubos/dados';
import { conteudoDe, urlCanonica } from '@/lib/furtos-roubos/categorias';

describe('furtos-e-roubos: dados', () => {
  it('só celular tem dados; categoria inventada ou veículo não existe', () => {
    expect(categoriasComDados()).toEqual(['celular']);
    expect(achaLugar('veiculo')).toBeNull();
    expect(conteudoDe('veiculo')).toBeNull();
  });
  it('os 5 lugares da primeira onda existem e os inventados não', () => {
    expect(lugaresDe('celular')).toHaveLength(5);
    expect(achaLugar('celular', 'sao-paulo', 'pinheiros')?.total).toBe(5468);
    expect(achaLugar('celular', 'guarulhos', 'pinheiros')).toBeNull();
    expect(achaLugar('celular', 'inventado')).toBeNull();
  });
  it('cada lugar bate com o CSV de conferência (total, furto, roubo)', () => {
    const csv = readFileSync('src/data/furtos-roubos/celular.conferencia.csv', 'utf8').trim().split('\n');
    const cab = csv[0].split(',');
    const idx = (n: string) => cab.indexOf(n);
    for (const l of lugaresDe('celular')) {
      const linha = csv.slice(1).map((r) => r.split(',')).find((r) => r[idx('slug')] === l.slug && r[idx('nivel')] === l.nivel);
      expect(linha, l.nome).toBeTruthy();
      expect(Number(linha![idx('bos_furto_mais_roubo')])).toBe(l.total);
      expect(Number(linha![idx('bos_furto')])).toBe(l.furto);
      expect(Number(linha![idx('bos_roubo')])).toBe(l.roubo);
    }
  });
  it('formato de número e canonical sem www', () => {
    expect(formataNumero(5468)).toBe('5.468');
    expect(urlCanonica(caminhoDe(achaLugar('celular')!))).toBe('https://backfindr.com/furtos-e-roubos/celular');
  });
  it('«Como contamos» tem o aviso de que furto + roubo pode passar do total, e o bloco prático está aprovado (19/12/2026)', () => {
    const c = conteudoDe('celular')!;
    expect(c.comoContamos.join(' ')).toMatch(/pode passar|passar do total|maior que o total/i);
    expect(c.textoPraticoAprovado).toBe(true); // aprovado pelo Cido em 19/12/2026
    for (const p of c.passosPraticos) expect(p.fonte.url).toMatch(/^https:\/\//);
  });
  it('último parágrafo de «Como contamos» travado (sem promessa de identificar aparelho) e nenhum texto diz «gratuito» ou «grátis»', () => {
    const c = conteudoDe('celular')!;
    expect(c.comoContamos).toHaveLength(5);
    expect(c.comoContamos[4]).toBe('Esta página mostra quantos celulares foram furtados e roubados em cada lugar. Ela não identifica nenhum aparelho específico.');
    const tudo = JSON.stringify(c) + readFileSync('src/components/furtos-roubos/cta.ts', 'utf8') + readFileSync('src/components/furtos-roubos/Pagina.tsx', 'utf8');
    expect(tudo).not.toMatch(/gratuit|gr[aá]tis/i);
  });
  it('aprovado: a marca «pendente de aprovação» só aparece se o texto NÃO estiver aprovado; o piloto continua escondido (noindex em metadados, layout e cabeçalho)', () => {
    expect(conteudoDe('celular')!.textoPraticoAprovado).toBe(true);
    expect(readFileSync('src/components/furtos-roubos/Pagina.tsx', 'utf8')).toMatch(/\{!c\.textoPraticoAprovado && <div[^>]*>[^]*pendente de aprovação/);
    expect(readFileSync('src/app/furtos-e-roubos/layout.tsx', 'utf8')).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(readFileSync('src/lib/furtos-roubos/meta.ts', 'utf8')).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(readFileSync('src/app/furtos-e-roubos/page.tsx', 'utf8')).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(readFileSync('next.config.js', 'utf8')).toContain("{ source: '/furtos-e-roubos/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }");
  });
});
