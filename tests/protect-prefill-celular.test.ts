// /flow/protect: o celular precisa chegar ao formulário como «phone» (valor que o formulário reconhece) e poder vir marcado por `?item=celular`.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { categoriaDoFormulario, itemPreselecionado } from '@/lib/protectPrefill';

describe('protect: celular × phone', () => {
  it('celular vira phone; os outros itens ficam como estavam', () => {
    expect(categoriaDoFormulario('celular')).toBe('phone');
    for (const v of ['pet', 'veiculo', 'carteira', 'chaves', 'bicicleta', 'mochila', 'outro']) expect(categoriaDoFormulario(v)).toBe(v);
  });
  it('phone é mesmo uma categoria que o formulário conhece', () => {
    const src = readFileSync('src/app/dashboard/objects/new/page.tsx', 'utf8');
    expect(src).toMatch(/\{ value: 'phone', label: 'Celular'/);
  });
  it('o fluxo usa a tradução ao montar o endereço do cadastro', () => {
    const src = readFileSync('src/app/flow/protect/client.tsx', 'utf8');
    expect(src).toContain("params.set('prefill_category', categoriaDoFormulario(selectedItems[0]))");
    expect(src).not.toContain("params.set('prefill_category', selectedItems[0])");
  });
  it('?item só aceita item conhecido', () => {
    const validos = ['celular', 'pet'];
    expect(itemPreselecionado('?item=celular', validos)).toBe('celular');
    expect(itemPreselecionado('?item=xyz', validos)).toBeNull();
    expect(itemPreselecionado('', validos)).toBeNull();
    expect(itemPreselecionado('?ref=a&item=pet', validos)).toBe('pet');
  });
});
