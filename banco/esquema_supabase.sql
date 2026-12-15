-- ============================================================================
-- PatrimônioTI — Esquema PostgreSQL (Supabase) 100% em Português
-- Execute este arquivo inteiro no SQL Editor do Supabase (Run).
-- ============================================================================

-- 1. TABELAS
-- ----------------------------------------------------------------------------

create table if not exists public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  nome_completo text not null,
  perfil text not null default 'operador' check (perfil in ('admin', 'operador')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists public.equipamentos (
  id bigint generated always as identity primary key,
  nome text not null default '',
  entidade text not null default '',
  patrimonio text not null,
  numero_serie text not null default '',
  tipo text not null default 'Outro',
  marca text not null default '',
  modelo text not null default '',
  localizacao text not null default '',
  responsavel text not null default '',
  status text not null default 'Em Uso' check (
    status in ('Em Uso', 'Validar', 'Estoque', 'Defeito', 'Baixado', 'Ativo', 'Em manutenção', 'Em estoque')
  ),
  rede text not null default '',
  conectividade_ip text not null default '',
  observacoes text not null default '',
  ultima_conferencia_em timestamptz,
  ultima_conferencia_status text check (ultima_conferencia_status in ('ok', 'divergente') or ultima_conferencia_status is null),
  ultima_conferencia_por_id uuid references public.usuarios (id) on delete set null,
  criado_por_id uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Migração segura caso a tabela equipamentos já exista de versão anterior
alter table public.equipamentos add column if not exists nome text not null default '';
alter table public.equipamentos add column if not exists entidade text not null default '';
alter table public.equipamentos add column if not exists rede text not null default '';
alter table public.equipamentos add column if not exists conectividade_ip text not null default '';
alter table public.equipamentos drop constraint if exists equipamentos_status_check;
alter table public.equipamentos add constraint equipamentos_status_check check (
  status in ('Em Uso', 'Validar', 'Estoque', 'Defeito', 'Baixado', 'Ativo', 'Em manutenção', 'Em estoque')
);

create unique index if not exists idx_equipamentos_patrimonio_unico
  on public.equipamentos (lower(patrimonio));
create index if not exists idx_equipamentos_nome
  on public.equipamentos (lower(nome));
create index if not exists idx_equipamentos_numero_serie
  on public.equipamentos (lower(numero_serie));
create index if not exists idx_equipamentos_localizacao
  on public.equipamentos (localizacao);

create table if not exists public.movimentacoes (
  id bigint generated always as identity primary key,
  equipamento_id bigint not null references public.equipamentos (id) on delete cascade,
  local_anterior text not null default '',
  local_novo text not null default '',
  responsavel_anterior text not null default '',
  responsavel_novo text not null default '',
  motivo text not null default '',
  usuario_id uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_movimentacoes_equipamento
  on public.movimentacoes (equipamento_id, criado_em desc);

create table if not exists public.sessoes_conferencia (
  id bigint generated always as identity primary key,
  nome text not null,
  local_filtro text not null default '',
  status text not null default 'aberta' check (status in ('aberta', 'concluida')),
  observacoes text not null default '',
  criado_por_id uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  concluida_em timestamptz
);

create table if not exists public.itens_conferencia (
  id bigint generated always as identity primary key,
  sessao_id bigint references public.sessoes_conferencia (id) on delete cascade,
  equipamento_id bigint not null references public.equipamentos (id) on delete cascade,
  status text not null default 'ok' check (status in ('ok', 'divergente')),
  numero_serie_informado text not null default '',
  local_encontrado text not null default '',
  observacao text not null default '',
  usuario_id uuid references public.usuarios (id) on delete set null,
  conferido_em timestamptz not null default now()
);

create index if not exists idx_itens_conferencia_sessao
  on public.itens_conferencia (sessao_id, conferido_em desc);
create index if not exists idx_itens_conferencia_equipamento
  on public.itens_conferencia (equipamento_id, conferido_em desc);

-- 2. FUNÇÕES AUXILIARES E TRIGGERS
-- ----------------------------------------------------------------------------

create or replace function public.atualizar_data_equipamento()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists trg_equipamentos_atualizado_em on public.equipamentos;
create trigger trg_equipamentos_atualizado_em
before update on public.equipamentos
for each row execute function public.atualizar_data_equipamento();

-- Segurança: apenas o 1º usuário nasce Admin ativo.
-- Qualquer outro cadastro via signUp nasce SEMPRE como 'operador' e INATIVO (ativo = false),
-- impedindo escalonamento de privilégio ou auto-cadastro não autorizado pela API pública.
-- Somente um Administrador autenticado pode ativar ou promover usuários (via RLS).
create or replace function public.criar_perfil_usuario_novo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  eh_primeiro boolean;
  perfil_inicial text;
  ativo_inicial boolean;
  nome_informado text;
begin
  select not exists (select 1 from public.usuarios) into eh_primeiro;

  if eh_primeiro then
    perfil_inicial := 'admin';
    ativo_inicial := true;
  else
    perfil_inicial := 'operador';
    ativo_inicial := false;
  end if;

  nome_informado := nullif(trim(coalesce(new.raw_user_meta_data ->> 'nome_completo', '')), '');
  if nome_informado is null then
    nome_informado := split_part(coalesce(new.email, 'usuario'), '@', 1);
  end if;

  insert into public.usuarios (id, email, nome_completo, perfil, ativo)
  values (new.id, lower(new.email), nome_informado, perfil_inicial, ativo_inicial)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_auth_criar_perfil_usuario on auth.users;
create trigger trg_auth_criar_perfil_usuario
after insert on auth.users
for each row execute function public.criar_perfil_usuario_novo();

-- Permite à tela de login verificar se o sistema já possui o 1º administrador
create or replace function public.existe_usuario_cadastrado()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.usuarios);
$$;

grant execute on function public.existe_usuario_cadastrado() to anon, authenticated;

-- Helpers de autorização para políticas RLS
create or replace function public.usuario_esta_ativo()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and ativo = true
  );
$$;

create or replace function public.usuario_eh_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and ativo = true and perfil = 'admin'
  );
$$;

-- 3. SEGURANÇA EM NÍVEL DE LINHA (RLS)
-- ----------------------------------------------------------------------------

alter table public.usuarios enable row level security;
alter table public.equipamentos enable row level security;
alter table public.movimentacoes enable row level security;
alter table public.sessoes_conferencia enable row level security;
alter table public.itens_conferencia enable row level security;

-- Políticas: usuarios
drop policy if exists "usuarios_leitura_autenticados" on public.usuarios;
create policy "usuarios_leitura_autenticados"
  on public.usuarios for select
  to authenticated
  using (id = auth.uid() or public.usuario_esta_ativo());

drop policy if exists "usuarios_edicao_admin" on public.usuarios;
create policy "usuarios_edicao_admin"
  on public.usuarios for update
  to authenticated
  using (public.usuario_eh_admin())
  with check (public.usuario_eh_admin());

-- Políticas: equipamentos
drop policy if exists "equipamentos_leitura" on public.equipamentos;
create policy "equipamentos_leitura"
  on public.equipamentos for select
  to authenticated
  using (public.usuario_esta_ativo());

drop policy if exists "equipamentos_criacao" on public.equipamentos;
create policy "equipamentos_criacao"
  on public.equipamentos for insert
  to authenticated
  with check (public.usuario_esta_ativo());

drop policy if exists "equipamentos_edicao" on public.equipamentos;
create policy "equipamentos_edicao"
  on public.equipamentos for update
  to authenticated
  using (public.usuario_esta_ativo())
  with check (public.usuario_esta_ativo());

drop policy if exists "equipamentos_exclusao_admin" on public.equipamentos;
create policy "equipamentos_exclusao_admin"
  on public.equipamentos for delete
  to authenticated
  using (public.usuario_eh_admin());

-- Políticas: movimentacoes
drop policy if exists "movimentacoes_leitura" on public.movimentacoes;
create policy "movimentacoes_leitura"
  on public.movimentacoes for select
  to authenticated
  using (public.usuario_esta_ativo());

drop policy if exists "movimentacoes_criacao" on public.movimentacoes;
create policy "movimentacoes_criacao"
  on public.movimentacoes for insert
  to authenticated
  with check (public.usuario_esta_ativo());

-- Políticas: sessoes_conferencia
drop policy if exists "sessoes_leitura" on public.sessoes_conferencia;
create policy "sessoes_leitura"
  on public.sessoes_conferencia for select
  to authenticated
  using (public.usuario_esta_ativo());

drop policy if exists "sessoes_criacao" on public.sessoes_conferencia;
create policy "sessoes_criacao"
  on public.sessoes_conferencia for insert
  to authenticated
  with check (public.usuario_esta_ativo());

drop policy if exists "sessoes_edicao" on public.sessoes_conferencia;
create policy "sessoes_edicao"
  on public.sessoes_conferencia for update
  to authenticated
  using (public.usuario_esta_ativo())
  with check (public.usuario_esta_ativo());

drop policy if exists "sessoes_exclusao_admin" on public.sessoes_conferencia;
create policy "sessoes_exclusao_admin"
  on public.sessoes_conferencia for delete
  to authenticated
  using (public.usuario_eh_admin());

-- Políticas: itens_conferencia
drop policy if exists "itens_conferencia_leitura" on public.itens_conferencia;
create policy "itens_conferencia_leitura"
  on public.itens_conferencia for select
  to authenticated
  using (public.usuario_esta_ativo());

drop policy if exists "itens_conferencia_criacao" on public.itens_conferencia;
create policy "itens_conferencia_criacao"
  on public.itens_conferencia for insert
  to authenticated
  with check (public.usuario_esta_ativo());

drop policy if exists "itens_conferencia_edicao" on public.itens_conferencia;
create policy "itens_conferencia_edicao"
  on public.itens_conferencia for update
  to authenticated
  using (public.usuario_esta_ativo())
  with check (public.usuario_esta_ativo());

-- 4. FUNÇÕES RPC DE ALTA PERFORMANCE (SUPORTE A BASES COM 2.000+ EQUIPAMENTOS)
-- ----------------------------------------------------------------------------

-- Retorna totais do painel e listas distintas de locais/tipos em 1 consulta SQL
create or replace function public.obter_resumo_painel()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  resultado jsonb;
begin
  if not public.usuario_esta_ativo() then
    raise exception 'Acesso não autorizado';
  end if;

  select jsonb_build_object(
    'equipamentos', count(*),
    'conferidos_ok', count(*) filter (where ultima_conferencia_status = 'ok'),
    'divergentes', count(*) filter (where ultima_conferencia_status = 'divergente'),
    'sem_conferencia', count(*) filter (where ultima_conferencia_status is null),
    'localizacoes', coalesce(
      (select jsonb_agg(loc order by loc) from (
        select distinct localizacao as loc from public.equipamentos where localizacao <> ''
      ) l),
      '[]'::jsonb
    ),
    'tipos', coalesce(
      (select jsonb_agg(tp order by tp) from (
        select distinct tipo as tp from public.equipamentos where tipo <> ''
      ) t),
      '[]'::jsonb
    )
  )
  into resultado
  from public.equipamentos;

  return resultado;
end;
$$;

grant execute on function public.obter_resumo_painel() to authenticated;

-- Retorna todas as sessões de conferência já com os totais agregados no PostgreSQL
create or replace function public.resumo_sessoes_conferencia()
returns table (
  id bigint,
  nome text,
  local_filtro text,
  status text,
  observacoes text,
  criado_por_id uuid,
  criado_por_nome text,
  criado_em timestamptz,
  concluida_em timestamptz,
  total_esperado bigint,
  total_conferido bigint,
  total_ok bigint,
  total_divergente bigint,
  total_pendente bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.usuario_esta_ativo() then
    raise exception 'Acesso não autorizado';
  end if;

  return query
  with ultimos_itens as (
    select distinct on (ic.sessao_id, ic.equipamento_id)
      ic.sessao_id,
      ic.equipamento_id,
      ic.status
    from public.itens_conferencia ic
    where ic.sessao_id is not null
    order by ic.sessao_id, ic.equipamento_id, ic.conferido_em desc
  )
  select
    s.id,
    s.nome,
    s.local_filtro,
    s.status,
    s.observacoes,
    s.criado_por_id,
    coalesce(u.nome_completo, '') as criado_por_nome,
    s.criado_em,
    s.concluida_em,
    (
      select count(*)
      from public.equipamentos e
      where e.status <> 'Baixado'
        and (s.local_filtro = '' or lower(e.localizacao) = lower(s.local_filtro))
    ) as total_esperado,
    (
      select count(*) from ultimos_itens ui where ui.sessao_id = s.id
    ) as total_conferido,
    (
      select count(*) from ultimos_itens ui where ui.sessao_id = s.id and ui.status = 'ok'
    ) as total_ok,
    (
      select count(*) from ultimos_itens ui where ui.sessao_id = s.id and ui.status = 'divergente'
    ) as total_divergente,
    greatest(
      (
        select count(*)
        from public.equipamentos e
        where e.status <> 'Baixado'
          and (s.local_filtro = '' or lower(e.localizacao) = lower(s.local_filtro))
          and not exists (
            select 1 from ultimos_itens ui
            where ui.sessao_id = s.id and ui.equipamento_id = e.id
          )
      ),
      0
    ) as total_pendente
  from public.sessoes_conferencia s
  left join public.usuarios u on u.id = s.criado_por_id
  order by s.criado_em desc;
end;
$$;

grant execute on function public.resumo_sessoes_conferencia() to authenticated;
