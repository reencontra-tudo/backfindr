#!/usr/bin/env node
// Migra o IMEI que hoje está em objects.category_fields (chaves phone_imei e electronics_imei) para a tabela object_imeis (valor cifrado + hash).
// NÃO roda sozinho: o Marcos executa depois de aplicar a migration 032 e de criar os dois segredos. Nunca imprime IMEI, hash nem segredo: só contagens.
//
//   DATABASE_URL=... IMEI_CHAVE_CIFRAGEM=... IMEI_HASH_SECRET=... node tools/imei-migrar-legado.mjs              # simulação (não grava nada)
//   ... node tools/imei-migrar-legado.mjs --aplicar                                                                 # copia para object_imeis (idempotente)
//   ... node tools/imei-migrar-legado.mjs --aplicar --limpar-antigo                                                 # além de copiar, tira a chave antiga de category_fields SÓ dos que foram conferidos
//
// «Sem perda»: a limpeza só acontece depois de decifrar o valor gravado e conferir que é igual ao original.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import pg from 'pg';

const args = new Set(process.argv.slice(2));
const aplicar = args.has('--aplicar'); const limpar = args.has('--limpar-antigo');
if (limpar && !aplicar) { console.error('--limpar-antigo exige --aplicar.'); process.exit(2); }
const { DATABASE_URL, IMEI_CHAVE_CIFRAGEM, IMEI_HASH_SECRET } = process.env;
const chave = Buffer.from(IMEI_CHAVE_CIFRAGEM ?? '', 'base64');
if (!DATABASE_URL || chave.length !== 32 || (IMEI_HASH_SECRET ?? '').length < 32) { console.error('Defina DATABASE_URL, IMEI_CHAVE_CIFRAGEM (32 bytes em base64) e IMEI_HASH_SECRET (32+ caracteres).'); process.exit(2); }

const luhn = (d) => { let s = 0; for (let i = 0; i < d.length; i++) { let x = Number(d[d.length - 1 - i]); if (i % 2 === 1) { x *= 2; if (x > 9) x -= 9; } s += x; } return s % 10 === 0; };
const normalizar = (v) => { if (typeof v !== 'string' || /[^\d\s\-./]/.test(v.trim()) || !v.trim()) return null; const d = v.replace(/[\s\-./]/g, ''); return /^\d{15}$/.test(d) && luhn(d) ? d : null; };
const hash = (i) => createHmac('sha256', IMEI_HASH_SECRET).update(`imei:v1:${i}`).digest('hex');
const cifrar = (t) => { const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', chave, iv); const ct = Buffer.concat([c.update(t, 'utf8'), c.final()]); return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${ct.toString('base64')}`; };
const decifrar = (v) => { const [, iv, tag, ct] = v.split(':'); const d = createDecipheriv('aes-256-gcm', chave, Buffer.from(iv, 'base64')); d.setAuthTag(Buffer.from(tag, 'base64')); return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString('utf8'); };

const client = new pg.Client({ connectionString: DATABASE_URL }); await client.connect();
const r = await client.query(`SELECT id, user_id, category_fields FROM objects
  WHERE user_id IS NOT NULL AND (NULLIF(btrim(category_fields->>'phone_imei'), '') IS NOT NULL OR NULLIF(btrim(category_fields->>'electronics_imei'), '') IS NOT NULL)`);
const res = { encontrados: r.rows.length, invalidos: 0, copiados: 0, ja_existiam: 0, conferidos: 0, chaves_antigas_removidas: 0, limite_por_conta_ignorado: true };
for (const row of r.rows) {
  const cf = row.category_fields ?? {}; const chaveAntiga = cf.phone_imei ? 'phone_imei' : 'electronics_imei';
  const imei = normalizar(String(cf[chaveAntiga] ?? ''));
  if (!imei) { res.invalidos++; continue; }                       // inválido: fica como está (nada é perdido) e vai para revisão manual
  const h = hash(imei);
  const ja = await client.query(`SELECT imei_cifrado FROM object_imeis WHERE object_id = $1 AND imei_hash = $2`, [row.id, h]);
  if (ja.rows.length) res.ja_existiam++;
  else if (aplicar) {
    const pos = await client.query(`SELECT COALESCE(MAX(posicao), 0) + 1 AS p FROM object_imeis WHERE object_id = $1`, [row.id]);
    if (pos.rows[0].p > 2) { res.invalidos++; continue; }
    await client.query(`INSERT INTO object_imeis (object_id, user_id, posicao, imei_hash, imei_cifrado) VALUES ($1, $2, $3, $4, $5)`, [row.id, row.user_id, pos.rows[0].p, h, cifrar(imei)]);
    res.copiados++;
  }
  if (aplicar && limpar) {
    const g = await client.query(`SELECT imei_cifrado FROM object_imeis WHERE object_id = $1 AND imei_hash = $2`, [row.id, h]);
    if (g.rows.length && decifrar(g.rows[0].imei_cifrado) === imei) {
      res.conferidos++;
      await client.query(`UPDATE objects SET category_fields = category_fields - $2::text WHERE id = $1`, [row.id, chaveAntiga]);
      res.chaves_antigas_removidas++;
    }
  }
}
await client.end();
console.log(JSON.stringify({ modo: aplicar ? (limpar ? 'aplicar+limpar' : 'aplicar') : 'simulacao', ...res }));
