-- ============================================================
--  Farma & Farma Popular - esquema do painel de ofertas
--  Rodar no SQL Editor do projeto Supabase (uma vez).
--  É idempotente: pode rodar de novo sem quebrar.
-- ============================================================

-- ---------- TABELAS ----------

create table if not exists public.admins (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  email     text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.ofertas (
  slot           smallint primary key check (slot between 1 and 3),
  titulo         text not null check (length(titulo) between 3 and 60),
  preco_cent     integer not null check (preco_cent >= 0),
  descricao      text not null check (length(descricao) between 10 and 220),
  imagem_path    text,
  imagem_alt     text,
  imagem_foco    smallint not null default 50 check (imagem_foco between 0 and 100),
  ativo          boolean not null default true,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references auth.users(id)
);

-- Migração para projeto que já existia (idempotente)
alter table public.ofertas
  add column if not exists imagem_foco smallint not null default 50
  check (imagem_foco between 0 and 100);

-- ---------- CARIMBO DE AUTORIA ----------
-- O cliente não escolhe quem editou nem quando: o trigger força.

create or replace function public.marca_autor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.atualizado_em  := now();
  new.atualizado_por := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_marca_autor on public.ofertas;
create trigger trg_marca_autor
  before insert or update on public.ofertas
  for each row execute function public.marca_autor();

-- ---------- RLS ----------

alter table public.ofertas enable row level security;
alter table public.admins  enable row level security;

-- Visitante anônimo: lê apenas ofertas ativas.
drop policy if exists "publico le ofertas ativas" on public.ofertas;
create policy "publico le ofertas ativas"
  on public.ofertas for select
  to anon
  using (ativo = true);

-- Logado e presente em admins: lê tudo, inclusive oculto.
drop policy if exists "admin le todas as ofertas" on public.ofertas;
create policy "admin le todas as ofertas"
  on public.ofertas for select
  to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Logado e presente em admins: escreve.
drop policy if exists "admin escreve ofertas" on public.ofertas;
create policy "admin escreve ofertas"
  on public.ofertas for all
  to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- admins: ninguém lê a lista pelo site. Cada um lê só a própria linha,
-- para o painel saber se a sessão tem permissão.
drop policy if exists "eu leio meu registro de admin" on public.admins;
create policy "eu leio meu registro de admin"
  on public.admins for select
  to authenticated
  using (user_id = auth.uid());

-- Sem policy de insert/update/delete em admins: incluir admin novo é
-- feito aqui no SQL Editor, nunca pelo navegador.

-- ---------- BUCKET DE IMAGENS ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ofertas', 'ofertas', true, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public             = true,
      file_size_limit    = 2097152,
      allowed_mime_types = array['image/webp', 'image/jpeg'];

-- Leitura é pública pelo próprio bucket. Escrita só para admin.

drop policy if exists "admin sobe foto de oferta" on storage.objects;
create policy "admin sobe foto de oferta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'ofertas'
    and exists (select 1 from public.admins a where a.user_id = auth.uid())
  );

-- Listar é pré-requisito de apagar: a Storage API consulta o objeto antes
-- de removê-lo. Sem esta policy, o delete do admin volta "Access denied"
-- e a foto antiga fica órfã no bucket para sempre.
drop policy if exists "admin lista fotos de oferta" on storage.objects;
create policy "admin lista fotos de oferta"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'ofertas'
    and exists (select 1 from public.admins a where a.user_id = auth.uid())
  );

drop policy if exists "admin troca foto de oferta" on storage.objects;
create policy "admin troca foto de oferta"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'ofertas'
    and exists (select 1 from public.admins a where a.user_id = auth.uid())
  );

drop policy if exists "admin apaga foto de oferta" on storage.objects;
create policy "admin apaga foto de oferta"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'ofertas'
    and exists (select 1 from public.admins a where a.user_id = auth.uid())
  );

-- ---------- CONTEÚDO INICIAL ----------
-- imagem_path fica nulo de propósito: enquanto não houver upload, o site
-- mantém a foto que já está no HTML.

insert into public.ofertas (slot, titulo, preco_cent, descricao, imagem_alt, ativo)
values
  (1, 'Melatonina Fini 60un', 4990,
   'Pastilha de goma sabor morango, sem açúcares. Ajuda a regular o sono e auxilia na qualidade do descanso.',
   'Melatonina Fini Dr.Good 60 unidades, pastilha de goma sabor morango', true),
  (2, 'Sabonete Albany Antibac 85g', 199,
   'Elimina 99,9% das bactérias testadas. Fórmula com glicerina e sensação de pele limpa e protegida.',
   'Sabonete Albany Antibac 85g, elimina 99,9% das bactérias testadas', true),
  (3, 'Apevitin BC Xarope 240ml', 1699,
   'Estimula o apetite, auxilia no crescimento e suplementa vitaminas B e C. Uso adulto e pediátrico.',
   'Xarope Apevitin BC 240ml da EMS, estimulante do apetite', true)
on conflict (slot) do nothing;

-- ---------- COMO INCLUIR UM ADMIN ----------
-- 1. Crie o usuário em Authentication > Users (email + senha, sem convite por e-mail).
-- 2. Copie o UUID e rode:
--
--    insert into public.admins (user_id, email)
--    values ('<uuid-do-usuario>', 'email@dominio.com');
