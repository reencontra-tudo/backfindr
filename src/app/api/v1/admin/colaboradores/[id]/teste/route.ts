// POST /api/v1/admin/colaboradores/[id]/teste  corpo: { teste: true|false }. Admin. Marca conta de TESTE (não ocupa vaga). Auditado; nada é apagado.
import { NextRequest, NextResponse } from 'next/server';
import { getClient } from '@/lib/db';
import { marcarTeste } from '@/lib/colaboradores/admin';
import { ehResposta, guardaAdmin, lerCorpo, SEM_CACHE, UUID } from '@/lib/colaboradores/rotaAdmin';

export const dynamic = 'force-dynamic';
const STATUS = { NAO_ENCONTRADO: 404, INTERNO: 409, SEM_VAGA: 409 } as const;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const g = await guardaAdmin(req); if (ehResposta(g)) return g;
  if (!UUID.test(params.id)) return NextResponse.json({ ok: false, erro: 'Identificador inválido.' }, { status: 400, headers: SEM_CACHE });
  const b = await lerCorpo(req);
  if (!b || typeof b.teste !== 'boolean') return NextResponse.json({ ok: false, erro: 'Corpo inválido.' }, { status: 400, headers: SEM_CACHE });
  const client = await getClient();
  try {
    const r = await marcarTeste(client, params.id, b.teste, g.adminId);
    return r.ok ? NextResponse.json(r, { headers: SEM_CACHE }) : NextResponse.json(r, { status: STATUS[r.erro], headers: SEM_CACHE });
  } catch (e) { console.error('[colaboradores] marcador de teste falhou', e instanceof Error ? e.message : 'erro'); return NextResponse.json({ ok: false, erro: 'Não foi possível concluir agora.' }, { status: 500, headers: SEM_CACHE }); }
  finally { client.release(); }
}
