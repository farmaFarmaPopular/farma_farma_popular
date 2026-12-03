#!/usr/bin/env node
/* Testa as regras de acesso (RLS) do projeto Supabase.
   Sem dependências: usa fetch nativo do Node 18+.

   Uso:
     SUPABASE_URL=https://xxx.supabase.co \
     SUPABASE_KEY=<chave publicável> \
     ADMIN_EMAIL=voce@exemplo.com \
     ADMIN_PASSWORD='senha' \
     node scripts/testar-rls.mjs

   O teste de escrita do admin faz um update que grava o mesmo valor
   (não altera conteúdo), só para provar que a policy deixa passar. */

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const CHAVE = process.env.SUPABASE_KEY || '';
const EMAIL = process.env.ADMIN_EMAIL || '';
const SENHA = process.env.ADMIN_PASSWORD || '';
const TABELA = 'ofertas';
const BUCKET = 'ofertas';

if (!URL_BASE || !CHAVE || !EMAIL || !SENHA) {
  console.error('Faltam variáveis: SUPABASE_URL, SUPABASE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD.');
  process.exit(2);
}

let falhas = 0;
function ok(nome, passou, detalhe) {
  const marca = passou ? 'PASSOU' : 'FALHOU';
  console.log(`  [${marca}] ${nome}${detalhe ? ' :: ' + detalhe : ''}`);
  if (!passou) falhas++;
}

const cabAnon = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` };

async function rest(caminho, opcoes = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    ...opcoes,
    headers: { ...cabAnon, 'Content-Type': 'application/json', ...(opcoes.headers || {}) }
  });
  let corpo = null;
  try { corpo = await r.json(); } catch { /* resposta vazia */ }
  return { status: r.status, corpo };
}

async function principal() {
  console.log(`\nProjeto: ${URL_BASE}\n`);

  console.log('1. Visitante anônimo só enxerga oferta publicada');
  const todas = await rest(`${TABELA}?select=slot,titulo,ativo`);
  const lista = Array.isArray(todas.corpo) ? todas.corpo : [];
  ok('leitura pública responde 200', todas.status === 200, `status ${todas.status}`);
  ok('nenhuma linha oculta vem na leitura pública', lista.every((o) => o.ativo === true),
     `${lista.length} linha(s), ${lista.filter((o) => o.ativo !== true).length} oculta(s)`);
  ok('as três posições existem', lista.length === 3, `${lista.length} linha(s)`);

  console.log('\n2. Visitante anônimo não escreve');
  const tentativaInsert = await rest(TABELA, {
    method: 'POST',
    body: JSON.stringify({ slot: 1, titulo: 'teste rls', preco_cent: 1, descricao: 'tentativa de escrita anonima' }),
    headers: { Prefer: 'return=minimal' }
  });
  ok('insert anônimo é recusado', tentativaInsert.status >= 400 || tentativaInsert.status === 201
     ? tentativaInsert.status >= 400 : true, `status ${tentativaInsert.status}`);

  const tentativaUpdate = await rest(`${TABELA}?slot=eq.1&select=slot`, {
    method: 'PATCH',
    body: JSON.stringify({ titulo: 'sequestrado' }),
    headers: { Prefer: 'return=representation' }
  });
  const linhasAlteradas = Array.isArray(tentativaUpdate.corpo) ? tentativaUpdate.corpo.length : 0;
  ok('update anônimo não altera nenhuma linha', linhasAlteradas === 0,
     `${linhasAlteradas} linha(s) alterada(s)`);

  console.log('\n3. Visitante anônimo não sobe foto');
  const formulario = new FormData();
  formulario.append('file', new Blob([Buffer.from('nao-e-uma-imagem')], { type: 'image/webp' }), 'teste.webp');
  const upload = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/teste-rls.webp`, {
    method: 'POST',
    headers: cabAnon,
    body: formulario
  });
  ok('upload anônimo é recusado', upload.status >= 400, `status ${upload.status}`);

  console.log('\n4. Login e permissão de admin');
  const entrada = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: SENHA })
  });
  const sessao = await entrada.json();
  ok('login do admin funciona', entrada.status === 200 && !!sessao.access_token, `status ${entrada.status}`);

  if (sessao.access_token) {
    const cabAdmin = { apikey: CHAVE, Authorization: `Bearer ${sessao.access_token}` };
    const eu = await fetch(`${URL_BASE}/rest/v1/admins?select=user_id&user_id=eq.${sessao.user.id}`, { headers: cabAdmin });
    const meuRegistro = await eu.json();
    ok('usuário está na tabela admins', Array.isArray(meuRegistro) && meuRegistro.length === 1);

    const leituraAdmin = await fetch(`${URL_BASE}/rest/v1/${TABELA}?select=slot,titulo,ativo`, { headers: cabAdmin });
    const tudo = await leituraAdmin.json();
    ok('admin lê as três posições', Array.isArray(tudo) && tudo.length === 3, `${(tudo || []).length} linha(s)`);

    const semMudanca = await fetch(`${URL_BASE}/rest/v1/${TABELA}?slot=eq.1&select=slot`, {
      method: 'PATCH',
      headers: { ...cabAdmin, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ titulo: (tudo && tudo[0] && tudo[0].titulo) || 'Melatonina Fini 60un' })
    });
    const alteradas = await semMudanca.json();
    ok('admin consegue gravar', Array.isArray(alteradas) && alteradas.length === 1,
       `${Array.isArray(alteradas) ? alteradas.length : 0} linha(s)`);
  }

  console.log(`\n${falhas === 0 ? 'TUDO CERTO: nenhuma falha.' : falhas + ' FALHA(S).'}\n`);
  process.exit(falhas === 0 ? 0 : 1);
}

principal().catch((e) => {
  console.error('Erro inesperado:', e.message);
  process.exit(3);
});
