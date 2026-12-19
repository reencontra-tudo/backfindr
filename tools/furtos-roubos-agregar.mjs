#!/usr/bin/env node
// Agregador mensal do «Mapa de furtos e roubos» (páginas /furtos-e-roubos). Roda FORA do site, na máquina de quem atualiza os dados.
// Lê a planilha oficial da SSP-SP (caminho por parâmetro), aplica as regras da categoria e grava o agregado versionado em
// src/data/furtos-roubos/<categoria>.agregado.json. Nunca grava dado pessoal nem endereço: só contagens por lugar. NÃO usa banco e NÃO commita o XLSX.
//
// Uso:
//   node tools/furtos-roubos-agregar.mjs --xlsx <caminho.xlsx> [--categoria celular] [--saida <arquivo.json>] [--sem-gravar]
// Saída: tabela no terminal e comparação com src/data/furtos-roubos/<categoria>.conferencia.csv (código de saída 1 se qualquer número divergir).
//
// Regras (celular; as de outra categoria ficam no arquivo <categoria>.regras.json):
//   • 1 BO = 1 ocorrência: chave NOME_DELEGACIA + ANO_BO + NUM_BO; linha bruta nunca vira número.
//   • BO entra se tiver ao menos uma linha com RUBRICA IGUAL a uma da lista explícita (nunca por prefixo).
//   • Lugar é o do fato: CIDADE (e BAIRRO), normalizados (maiúsculas, sem acento, espaços). Bairro = igualdade exata, dentro da mesma linha da cidade.
//   • Um BO com linhas de cidades diferentes conta em cada lugar em que aparece; por isso nunca se soma lugar com lugar.
//   • furto + roubo pode passar o total (BO com os dois tipos conta nos dois); o total de BOs é o número principal.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const xlsx = opt('xlsx');
const categoria = opt('categoria', 'celular');
const semGravar = args.includes('--sem-gravar');
if (!xlsx || !existsSync(xlsx)) { console.error('Informe --xlsx <caminho do arquivo da SSP-SP>.'); process.exit(2); }
const regrasPath = `${RAIZ}/src/data/furtos-roubos/${categoria}.regras.json`;
const regras = JSON.parse(readFileSync(regrasPath, 'utf8'));
const saida = opt('saida', `${RAIZ}/src/data/furtos-roubos/${categoria}.agregado.json`);

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim().replace(/\s+/g, ' ');
const unesc = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

function lerZip(arquivo) {
  return new Promise((res, rej) => {
    const p = spawn('unzip', ['-p', xlsx, arquivo]); const partes = [];
    p.stdout.on('data', (d) => partes.push(d)); p.on('error', rej);
    p.on('close', (c) => (c === 0 ? res(Buffer.concat(partes).toString('utf8')) : rej(new Error(`unzip ${arquivo}: código ${c}`))));
  });
}

// aba pelo nome → arquivo da folha
const wb = await lerZip('xl/workbook.xml');
const rels = await lerZip('xl/_rels/workbook.xml.rels');
const tag = [...wb.matchAll(/<sheet [^>]*>/g)].map((m) => m[0]).find((t) => unesc(/name="([^"]*)"/.exec(t)?.[1] ?? '') === regras.aba);
if (!tag) { console.error(`Aba ${regras.aba} não encontrada.`); process.exit(2); }
const rid = /r:id="([^"]*)"/.exec(tag)[1];
const alvo = [...rels.matchAll(/<Relationship [^>]*>/g)].map((m) => m[0]).find((t) => new RegExp(`Id="${rid}"`).test(t));
const folha = 'xl/' + /Target="([^"]*)"/.exec(alvo)[1].replace(/^\/?(xl\/)?/, '');

const ss = [];
for (const m of (await lerZip('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)) {
  ss.push(unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')));
}

const NEC = ['NOME_DELEGACIA', 'ANO_BO', 'NUM_BO', 'RUBRICA', 'CIDADE', 'BAIRRO', 'MES_REGISTRO_BO', 'ANO_REGISTRO_BO'];
const sha = createHash('sha256');
await new Promise((r, j) => createReadStream(xlsx).on('data', (d) => sha.update(d)).on('end', r).on('error', j));

const bos = new Map(); // chave → [{tipo, cidade, bairro}]
let linhas = 0, cab = null; const periodos = new Set();
await new Promise((res, rej) => {
  const p = spawn('unzip', ['-p', xlsx, folha], { maxBuffer: 1e10 }); let resto = '';
  const linha = (xml) => {
    const cel = {};
    for (const m of xml.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const corpo = m[3]; if (!corpo) continue;
      const v = /<v>([\s\S]*?)<\/v>/.exec(corpo);
      cel[m[1]] = v ? (/t="s"/.test(m[2]) ? ss[+v[1]] : unesc(v[1])) : unesc([...corpo.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(''));
    }
    return cel;
  };
  const tratar = (xml) => {
    const cel = linha(xml);
    if (!cab) { cab = {}; for (const [c, nome] of Object.entries(cel)) cab[nome] = c; for (const n of NEC) if (!cab[n]) return rej(new Error(`coluna ${n} ausente`)); return; }
    linhas++;
    const g = (n) => cel[cab[n]] ?? '';
    const ano = g('ANO_REGISTRO_BO'), mes = g('MES_REGISTRO_BO'); periodos.add(`${ano}-${String(mes).padStart(2, '0')}`);
    const tipo = regras.rubricas[g('RUBRICA')]; if (!tipo) { const k = `${g('NOME_DELEGACIA')}\u0001${g('ANO_BO')}\u0001${g('NUM_BO')}`; if (!bos.has(k)) bos.set(k, []); return; }
    const k = `${g('NOME_DELEGACIA')}\u0001${g('ANO_BO')}\u0001${g('NUM_BO')}`;
    if (!bos.has(k)) bos.set(k, []);
    bos.get(k).push({ tipo, cidade: norm(g('CIDADE')), bairro: norm(g('BAIRRO')) });
  };
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => { resto += d; let i; while ((i = resto.indexOf('</row>')) >= 0) { const ini = resto.lastIndexOf('<row', i); if (ini >= 0) tratar(resto.slice(ini, i)); resto = resto.slice(i + 6); } });
  p.on('error', rej); p.on('close', (c) => (c === 0 ? res() : rej(new Error(`unzip folha: código ${c}`))));
});

const nBos = bos.size;
const qualif = [...bos.values()].filter((r) => r.length > 0);
const calc = (pred) => {
  let total = 0, furto = 0, roubo = 0, ambos = 0, art156 = 0;
  for (const rs of qualif) {
    const s = rs.filter(pred); if (!s.length) continue;
    const ks = new Set(s.map((x) => x.tipo));
    const f = ks.has('furto') || ks.has('furto_art156'), r = ks.has('roubo');
    total++; if (f) furto++; if (r) roubo++; if (f && r) ambos++; if (ks.has('furto_art156')) art156++;
  }
  return { total, furto, roubo, ambos, furto_art156: art156 };
};
const ord = [...periodos].filter((p) => !p.startsWith('-')).sort();
const periodo_inicio = ord[0], periodo_fim = ord[ord.length - 1];
const meses = ord.length;

const lugares = regras.lugares.map((l) => {
  const cidades = (l.cidades ?? []).map(norm);
  const pred = l.nivel === 'estado' ? () => true
    : l.nivel === 'municipio' ? (x) => cidades.includes(x.cidade)
    : (x) => cidades.includes(x.cidade) && x.bairro === norm(l.bairro);
  return { categoria, nivel: l.nivel, slug: l.slug, nome: l.nome, municipio: l.municipio, ...(l.municipio_slug ? { municipio_slug: l.municipio_slug } : {}),
    periodo_inicio, periodo_fim, meses, ...calc(pred), fonte: 'SSP-SP celulares subtraídos (deduplicado)' };
});

const agregado = {
  categoria, periodo_inicio, periodo_fim, meses,
  gerado_com: { arquivo_sha256: sha.digest('hex'), linhas_brutas: linhas, bos_distintos: nBos, bos_de_interesse_no_estado: qualif.length },
  lugares,
};

console.log(`Arquivo: ${xlsx}\nSHA-256: ${agregado.gerado_com.arquivo_sha256}\nLinhas: ${linhas}  BOs distintos: ${nBos}  BOs de furto/roubo no estado: ${qualif.length}  Período: ${periodo_inicio} a ${periodo_fim} (${meses} meses)\n`);
console.table(lugares.map(({ nivel, slug, total, furto, roubo, ambos, furto_art156 }) => ({ nivel, slug, total, furto, roubo, ambos, furto_art156 })));

// conferência com o CSV de referência
const csvPath = `${RAIZ}/src/data/furtos-roubos/${categoria}.conferencia.csv`;
let divergiu = 0;
if (existsSync(csvPath)) {
  const [cabCsv, ...ls] = readFileSync(csvPath, 'utf8').trim().split('\n'); const cols = cabCsv.split(',');
  for (const l of ls) {
    const v = Object.fromEntries(l.split(',').map((x, i) => [cols[i], x]));
    const a = lugares.find((x) => x.nivel === v.nivel && x.slug === v.slug && (x.municipio_slug ?? '') === (v.nivel === 'bairro' ? 'sao-paulo' : ''));
    const par = [['bos_furto_mais_roubo', 'total'], ['bos_furto', 'furto'], ['bos_roubo', 'roubo'], ['bos_com_furto_e_roubo', 'ambos'], ['bos_furto_art156', 'furto_art156']];
    const dif = a ? par.filter(([c, k]) => Number(v[c]) !== a[k]).map(([c, k]) => `${k}: CSV ${v[c]} × calculado ${a[k]}`) : ['lugar ausente'];
    console.log(`${dif.length ? 'DIVERGE' : 'OK     '} ${v.nivel}/${v.slug}${dif.length ? '  ' + dif.join('; ') : ''}`); if (dif.length) divergiu++;
  }
}
if (divergiu) { console.error(`\n${divergiu} lugar(es) divergem do CSV de referência: nada foi gravado.`); process.exit(1); }
if (!semGravar) { writeFileSync(saida, JSON.stringify(agregado, null, 2) + '\n'); console.log(`\nAgregado gravado em ${saida}`); }
