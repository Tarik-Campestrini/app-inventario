-- ============================================================================
-- PatrimônioTI — Esquema PostgreSQL Multi-Regional (Supabase) 100% em Português
-- Idempotente: pode ser executado tanto em banco novo quanto para migrar banco existente.
-- ============================================================================

-- 1. TABELA DE REGIONAIS (TENANTS)
-- ----------------------------------------------------------------------------

create table if not exists public.regionais (
  id bigint generated always as identity primary key,
  nome text not null unique,
  codigo text not null unique,
  entidade_glpi text not null default '',
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Popula as 5 regionais oficiais iniciais (sem duplicar caso já existam)
insert into public.regionais (nome, codigo, entidade_glpi, ativa)
values
  ('Capital ERs', 'CAPITAL', 'SGRI > Capital ERs', true),
  ('ERG Bauru', 'BAURU', 'SGRI > Escritório Regional Bauru', true),
  ('ERG Registro', 'REGISTRO', 'SGRI > Escritório Regional Registro', true),
  ('ERG Ribeirão Preto', 'RIBEIRAO', 'SGRI > Escritório Regional Ribeirão Preto', true),
  ('ERG São José do Rio Preto', 'SJRP', 'SGRI > Escritório Regional São José do Rio Preto', true)
on conflict (codigo) do nothing;

-- 2. TABELAS PRINCIPAIS
-- ----------------------------------------------------------------------------

create table if not exists public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  nome_completo text not null,
  perfil text not null default 'operador' check (perfil in ('super_admin', 'admin', 'operador')),
  regional_id bigint references public.regionais (id) on delete set null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists public.equipamentos (
  id bigint generated always as identity primary key,
  regional_id bigint not null references public.regionais (id) on delete restrict,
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

create table if not exists public.movimentacoes (
  id bigint generated always as identity primary key,
  regional_id bigint not null references public.regionais (id) on delete restrict,
  equipamento_id bigint not null references public.equipamentos (id) on delete cascade,
  local_anterior text not null default '',
  local_novo text not null default '',
  responsavel_anterior text not null default '',
  responsavel_novo text not null default '',
  motivo text not null default '',
  usuario_id uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists public.sessoes_conferencia (
  id bigint generated always as identity primary key,
  regional_id bigint not null references public.regionais (id) on delete restrict,
  nome text not null,
  local_filtro text not null default '',
  tipo_filtro text not null default '',
  status text not null default 'aberta' check (status in ('aberta', 'concluida')),
  observacoes text not null default '',
  criado_por_id uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  concluida_em timestamptz
);

create table if not exists public.itens_conferencia (
  id bigint generated always as identity primary key,
  regional_id bigint not null references public.regionais (id) on delete restrict,
  sessao_id bigint references public.sessoes_conferencia (id) on delete cascade,
  equipamento_id bigint not null references public.equipamentos (id) on delete cascade,
  status text not null default 'ok' check (status in ('ok', 'divergente')),
  numero_serie_informado text not null default '',
  local_encontrado text not null default '',
  observacao text not null default '',
  usuario_id uuid references public.usuarios (id) on delete set null,
  conferido_em timestamptz not null default now()
);

-- 3. MIGRAÇÃO SEGURA PARA BANCOS EXISTENTES (PRESERVA DADOS NA ERG REGISTRO)
-- ----------------------------------------------------------------------------

alter table public.usuarios add column if not exists regional_id bigint references public.regionais (id) on delete set null;
alter table public.usuarios drop constraint if exists usuarios_perfil_check;
alter table public.usuarios add constraint usuarios_perfil_check check (perfil in ('super_admin', 'admin', 'operador'));

alter table public.equipamentos add column if not exists regional_id bigint references public.regionais (id) on delete restrict;
alter table public.equipamentos add column if not exists nome text not null default '';
alter table public.equipamentos add column if not exists entidade text not null default '';
alter table public.equipamentos add column if not exists rede text not null default '';
alter table public.equipamentos add column if not exists conectividade_ip text not null default '';
alter table public.equipamentos drop constraint if exists equipamentos_status_check;
alter table public.equipamentos add constraint equipamentos_status_check check (
  status in ('Em Uso', 'Validar', 'Estoque', 'Defeito', 'Baixado', 'Ativo', 'Em manutenção', 'Em estoque')
);

alter table public.movimentacoes add column if not exists regional_id bigint references public.regionais (id) on delete restrict;
alter table public.sessoes_conferencia add column if not exists regional_id bigint references public.regionais (id) on delete restrict;
alter table public.sessoes_conferencia add column if not exists tipo_filtro text not null default '';
alter table public.itens_conferencia add column if not exists regional_id bigint references public.regionais (id) on delete restrict;

-- Vincula registros antigos sem regional_id à 'ERG Registro' e promove o primeiro admin existente a super_admin
do $$
declare
  v_reg_id bigint;
begin
  select id into v_reg_id from public.regionais where codigo = 'REGISTRO' limit 1;
  if v_reg_id is null then
    select id into v_reg_id from public.regionais order by id limit 1;
  end if;

  update public.equipamentos set regional_id = v_reg_id where regional_id is null;
  update public.movimentacoes set regional_id = v_reg_id where regional_id is null;
  update public.sessoes_conferencia set regional_id = v_reg_id where regional_id is null;
  update public.itens_conferencia set regional_id = v_reg_id where regional_id is null;
  update public.usuarios set regional_id = v_reg_id where regional_id is null;

  -- Se ainda não existe nenhum super_admin, promove o primeiro admin ativo
  if not exists (select 1 from public.usuarios where perfil = 'super_admin') then
    update public.usuarios
    set perfil = 'super_admin'
    where id = (
      select id from public.usuarios where perfil = 'admin' order by criado_em asc limit 1
    );
  end if;
end;
$$;

alter table public.equipamentos alter column regional_id set not null;
alter table public.movimentacoes alter column regional_id set not null;
alter table public.sessoes_conferencia alter column regional_id set not null;
alter table public.itens_conferencia alter column regional_id set not null;

-- Índices (patrimônio único POR REGIONAL, evitando conflito entre regionais diferentes)
alter table public.equipamentos drop constraint if exists equipamentos_patrimonio_key;
drop index if exists public.idx_equipamentos_patrimonio_unico;
create unique index if not exists idx_equipamentos_regional_patrimonio_unico
  on public.equipamentos (regional_id, lower(patrimonio));
create index if not exists idx_equipamentos_regional on public.equipamentos (regional_id);
create index if not exists idx_equipamentos_nome on public.equipamentos (regional_id, lower(nome));
create index if not exists idx_equipamentos_numero_serie on public.equipamentos (regional_id, lower(numero_serie));
create index if not exists idx_equipamentos_localizacao on public.equipamentos (regional_id, localizacao);
create index if not exists idx_movimentacoes_regional on public.movimentacoes (regional_id, criado_em desc);
create index if not exists idx_movimentacoes_equipamento on public.movimentacoes (equipamento_id, criado_em desc);
create index if not exists idx_sessoes_regional on public.sessoes_conferencia (regional_id, criado_em desc);
create index if not exists idx_itens_conferencia_sessao on public.itens_conferencia (sessao_id, conferido_em desc);
create index if not exists idx_itens_conferencia_equipamento on public.itens_conferencia (equipamento_id, conferido_em desc);

-- 4. FUNÇÕES AUXILIARES, TRIGGERS E AUTORIZAÇÃO MULTI-TENANT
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

-- Segurança: apenas o 1º usuário nasce Super Admin ativo.
-- Qualquer outro signUp nasce SEMPRE como 'operador' e INATIVO (ativo = false).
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
  regional_padrao bigint;
begin
  select not exists (select 1 from public.usuarios) into eh_primeiro;
  select id into regional_padrao from public.regionais where codigo = 'REGISTRO' limit 1;
  if regional_padrao is null then
    select id into regional_padrao from public.regionais order by id limit 1;
  end if;

  if eh_primeiro then
    perfil_inicial := 'super_admin';
    ativo_inicial := true;
  else
    perfil_inicial := 'operador';
    ativo_inicial := false;
    -- Novos cadastros aguardando ativação ficam sem regional até o Admin vincular à sua própria regional
    regional_padrao := null;
  end if;

  nome_informado := nullif(trim(coalesce(new.raw_user_meta_data ->> 'nome_completo', '')), '');
  if nome_informado is null then
    nome_informado := split_part(coalesce(new.email, 'usuario'), '@', 1);
  end if;

  insert into public.usuarios (id, email, nome_completo, perfil, regional_id, ativo)
  values (new.id, lower(new.email), nome_informado, perfil_inicial, regional_padrao, ativo_inicial)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_auth_criar_perfil_usuario on auth.users;
create trigger trg_auth_criar_perfil_usuario
after insert on auth.users
for each row execute function public.criar_perfil_usuario_novo();

-- Helpers de autorização para RLS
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

create or replace function public.usuario_eh_super_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and ativo = true and perfil = 'super_admin'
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
    where id = auth.uid() and ativo = true and perfil in ('super_admin', 'admin')
  );
$$;

create or replace function public.obter_regional_usuario_atual()
returns bigint
language sql
security definer
set search_path = public
as $$
  select regional_id from public.usuarios
  where id = auth.uid() and ativo = true
  limit 1;
$$;

create or replace function public.usuario_tem_acesso_regional(p_regional_id bigint)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios u
    where u.id = auth.uid()
      and u.ativo = true
      and (u.perfil = 'super_admin' or u.regional_id = p_regional_id)
  );
$$;

-- Impede que um Admin Regional promova alguém para super_admin, altere contas de outra regional ou transfira usuários
create or replace function public.validar_edicao_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if not public.usuario_eh_super_admin() then
    if new.perfil = 'super_admin' or old.perfil = 'super_admin' then
      raise exception 'Apenas o Super Administrador pode gerenciar contas Super Admin.';
    end if;
    if old.regional_id is not null and old.regional_id is distinct from public.obter_regional_usuario_atual() then
      raise exception 'Administrador Regional não pode alterar usuários de outra regional.';
    end if;
    if new.regional_id is distinct from public.obter_regional_usuario_atual() then
      raise exception 'Administrador Regional só pode vincular usuários à própria regional.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_edicao_usuario on public.usuarios;
create trigger trg_validar_edicao_usuario
before update on public.usuarios
for each row execute function public.validar_edicao_usuario();

-- Integridade Multi-Regional: garante no banco que movimentações e conferências apontem apenas para equipamentos/sessões da MESMA regional
create or replace function public.validar_regional_movimentacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eq_regional bigint;
begin
  select regional_id into v_eq_regional from public.equipamentos where id = new.equipamento_id;
  if v_eq_regional is null or v_eq_regional <> new.regional_id then
    raise exception 'Violação Multi-Regional: o equipamento não pertence à regional informada.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_regional_movimentacao on public.movimentacoes;
create trigger trg_validar_regional_movimentacao
before insert or update on public.movimentacoes
for each row execute function public.validar_regional_movimentacao();

create or replace function public.validar_regional_item_conferencia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eq_regional bigint;
  v_sessao_regional bigint;
begin
  select regional_id into v_eq_regional from public.equipamentos where id = new.equipamento_id;
  if v_eq_regional is null or v_eq_regional <> new.regional_id then
    raise exception 'Violação Multi-Regional: o equipamento não pertence à regional informada.';
  end if;

  if new.sessao_id is not null then
    select regional_id into v_sessao_regional from public.sessoes_conferencia where id = new.sessao_id;
    if v_sessao_regional is null or v_sessao_regional <> new.regional_id then
      raise exception 'Violação Multi-Regional: a sessão de conferência não pertence à regional informada.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_regional_item_conferencia on public.itens_conferencia;
create trigger trg_validar_regional_item_conferencia
before insert or update on public.itens_conferencia
for each row execute function public.validar_regional_item_conferencia();

-- Revoga execução pública/anônima de todas as funções auxiliares e triggers internos
revoke all on function public.atualizar_data_equipamento() from public, anon, authenticated;
revoke all on function public.criar_perfil_usuario_novo() from public, anon, authenticated;
revoke all on function public.validar_edicao_usuario() from public, anon, authenticated;
revoke all on function public.validar_regional_movimentacao() from public, anon, authenticated;
revoke all on function public.validar_regional_item_conferencia() from public, anon, authenticated;

revoke all on function public.usuario_esta_ativo() from public, anon;
revoke all on function public.usuario_eh_super_admin() from public, anon;
revoke all on function public.usuario_eh_admin() from public, anon;
revoke all on function public.obter_regional_usuario_atual() from public, anon;
revoke all on function public.usuario_tem_acesso_regional(bigint) from public, anon;
grant execute on function public.usuario_esta_ativo() to authenticated;
grant execute on function public.usuario_eh_super_admin() to authenticated;
grant execute on function public.usuario_eh_admin() to authenticated;
grant execute on function public.obter_regional_usuario_atual() to authenticated;
grant execute on function public.usuario_tem_acesso_regional(bigint) to authenticated;

-- RPCs públicas seguras para a tela de login
create or replace function public.existe_usuario_cadastrado()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.usuarios);
$$;

create or replace function public.listar_regionais_ativas()
returns table (id bigint, nome text, codigo text, entidade_glpi text)
language sql
security definer
set search_path = public
as $$
  select r.id, r.nome, r.codigo, r.entidade_glpi
  from public.regionais r
  where r.ativa = true
  order by r.nome asc;
$$;

revoke all on function public.existe_usuario_cadastrado() from public;
revoke all on function public.listar_regionais_ativas() from public;
grant execute on function public.existe_usuario_cadastrado() to anon, authenticated;
grant execute on function public.listar_regionais_ativas() to anon, authenticated;

-- 5. SEGURANÇA EM NÍVEL DE LINHA (RLS MULTI-TENANT) + PRIVILÉGIOS MÍNIMOS (BLINDAGEM ANON KEY)
-- ----------------------------------------------------------------------------

-- Bloqueia completamente o papel anônimo (anon key) em todas as tabelas e sequences
revoke all on table
  public.regionais,
  public.usuarios,
  public.equipamentos,
  public.movimentacoes,
  public.sessoes_conferencia,
  public.itens_conferencia
from public, anon;

revoke all on all sequences in schema public from public, anon;

-- Princípio do menor privilégio para usuários autenticados (complementa o RLS)
revoke all on table
  public.regionais,
  public.usuarios,
  public.equipamentos,
  public.movimentacoes,
  public.sessoes_conferencia,
  public.itens_conferencia
from authenticated;

grant select, insert, update on table public.regionais to authenticated;
grant select, update on table public.usuarios to authenticated;
grant select, insert, update, delete on table public.equipamentos to authenticated;
grant select, insert on table public.movimentacoes to authenticated;
grant select, insert, update, delete on table public.sessoes_conferencia to authenticated;
grant select, insert, update, delete on table public.itens_conferencia to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter table public.regionais enable row level security;
alter table public.usuarios enable row level security;
alter table public.equipamentos enable row level security;
alter table public.movimentacoes enable row level security;
alter table public.sessoes_conferencia enable row level security;
alter table public.itens_conferencia enable row level security;

-- Políticas: regionais
drop policy if exists "regionais_leitura" on public.regionais;
create policy "regionais_leitura"
  on public.regionais for select
  to authenticated
  using (public.usuario_eh_super_admin() or id = public.obter_regional_usuario_atual());

drop policy if exists "regionais_criacao_super_admin" on public.regionais;
create policy "regionais_criacao_super_admin"
  on public.regionais for insert
  to authenticated
  with check (public.usuario_eh_super_admin());

drop policy if exists "regionais_edicao_super_admin" on public.regionais;
create policy "regionais_edicao_super_admin"
  on public.regionais for update
  to authenticated
  using (public.usuario_eh_super_admin())
  with check (public.usuario_eh_super_admin());

-- Políticas: usuarios
drop policy if exists "usuarios_leitura_autenticados" on public.usuarios;
create policy "usuarios_leitura_autenticados"
  on public.usuarios for select
  to authenticated
  using (
    id = auth.uid()
    or public.usuario_eh_super_admin()
    or (public.usuario_esta_ativo() and regional_id = public.obter_regional_usuario_atual())
  );

drop policy if exists "usuarios_edicao_admin" on public.usuarios;
create policy "usuarios_edicao_admin"
  on public.usuarios for update
  to authenticated
  using (
    public.usuario_eh_super_admin()
    or (
      public.usuario_eh_admin()
      and (
        regional_id = public.obter_regional_usuario_atual()
        or (regional_id is null and ativo = false and perfil = 'operador')
      )
    )
  )
  with check (
    public.usuario_eh_super_admin()
    or (public.usuario_eh_admin() and regional_id = public.obter_regional_usuario_atual() and perfil in ('admin', 'operador'))
  );

-- Políticas: equipamentos (ISOLAMENTO ESTRITO POR REGIONAL)
drop policy if exists "equipamentos_leitura" on public.equipamentos;
create policy "equipamentos_leitura"
  on public.equipamentos for select
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "equipamentos_criacao" on public.equipamentos;
create policy "equipamentos_criacao"
  on public.equipamentos for insert
  to authenticated
  with check (
    public.usuario_tem_acesso_regional(regional_id)
    and (criado_por_id is null or criado_por_id = auth.uid())
  );

drop policy if exists "equipamentos_edicao" on public.equipamentos;
create policy "equipamentos_edicao"
  on public.equipamentos for update
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id))
  with check (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "equipamentos_exclusao_admin" on public.equipamentos;
create policy "equipamentos_exclusao_admin"
  on public.equipamentos for delete
  to authenticated
  using (public.usuario_eh_admin() and public.usuario_tem_acesso_regional(regional_id));

-- Políticas: movimentacoes (ISOLAMENTO ESTRITO POR REGIONAL)
drop policy if exists "movimentacoes_leitura" on public.movimentacoes;
create policy "movimentacoes_leitura"
  on public.movimentacoes for select
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "movimentacoes_criacao" on public.movimentacoes;
create policy "movimentacoes_criacao"
  on public.movimentacoes for insert
  to authenticated
  with check (
    public.usuario_tem_acesso_regional(regional_id)
    and (usuario_id is null or usuario_id = auth.uid())
  );

-- Políticas: sessoes_conferencia (ISOLAMENTO ESTRITO POR REGIONAL)
drop policy if exists "sessoes_leitura" on public.sessoes_conferencia;
create policy "sessoes_leitura"
  on public.sessoes_conferencia for select
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "sessoes_criacao" on public.sessoes_conferencia;
create policy "sessoes_criacao"
  on public.sessoes_conferencia for insert
  to authenticated
  with check (
    public.usuario_tem_acesso_regional(regional_id)
    and (criado_por_id is null or criado_por_id = auth.uid())
  );

drop policy if exists "sessoes_edicao" on public.sessoes_conferencia;
create policy "sessoes_edicao"
  on public.sessoes_conferencia for update
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id))
  with check (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "sessoes_exclusao_admin" on public.sessoes_conferencia;
create policy "sessoes_exclusao_admin"
  on public.sessoes_conferencia for delete
  to authenticated
  using (public.usuario_eh_admin() and public.usuario_tem_acesso_regional(regional_id));

-- Políticas: itens_conferencia (ISOLAMENTO ESTRITO POR REGIONAL)
drop policy if exists "itens_conferencia_leitura" on public.itens_conferencia;
create policy "itens_conferencia_leitura"
  on public.itens_conferencia for select
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "itens_conferencia_criacao" on public.itens_conferencia;
create policy "itens_conferencia_criacao"
  on public.itens_conferencia for insert
  to authenticated
  with check (
    public.usuario_tem_acesso_regional(regional_id)
    and (usuario_id is null or usuario_id = auth.uid())
  );

drop policy if exists "itens_conferencia_edicao" on public.itens_conferencia;
create policy "itens_conferencia_edicao"
  on public.itens_conferencia for update
  to authenticated
  using (public.usuario_tem_acesso_regional(regional_id))
  with check (public.usuario_tem_acesso_regional(regional_id));

drop policy if exists "itens_conferencia_exclusao_admin" on public.itens_conferencia;
create policy "itens_conferencia_exclusao_admin"
  on public.itens_conferencia for delete
  to authenticated
  using (public.usuario_eh_admin() and public.usuario_tem_acesso_regional(regional_id));

-- 6. FUNÇÕES RPC MULTI-TENANT DE ALTA PERFORMANCE
-- ----------------------------------------------------------------------------

drop function if exists public.obter_resumo_painel();
drop function if exists public.obter_resumo_painel(bigint);

create or replace function public.obter_resumo_painel(p_regional_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  resultado jsonb;
begin
  if not public.usuario_tem_acesso_regional(p_regional_id) then
    raise exception 'Acesso não autorizado para esta regional.';
  end if;

  select jsonb_build_object(
    'equipamentos', count(*),
    'conferidos_ok', count(*) filter (where ultima_conferencia_status = 'ok'),
    'divergentes', count(*) filter (where ultima_conferencia_status = 'divergente'),
    'sem_conferencia', count(*) filter (where ultima_conferencia_status is null),
    'localizacoes', coalesce(
      (select jsonb_agg(loc order by loc) from (
        select distinct localizacao as loc from public.equipamentos
        where regional_id = p_regional_id and localizacao <> ''
      ) l),
      '[]'::jsonb
    ),
    'tipos', coalesce(
      (select jsonb_agg(tp order by tp) from (
        select distinct tipo as tp from public.equipamentos
        where regional_id = p_regional_id and tipo <> ''
      ) t),
      '[]'::jsonb
    )
  )
  into resultado
  from public.equipamentos
  where regional_id = p_regional_id;

  return resultado;
end;
$$;

revoke all on function public.obter_resumo_painel(bigint) from public, anon;
grant execute on function public.obter_resumo_painel(bigint) to authenticated;

drop function if exists public.resumo_sessoes_conferencia();
drop function if exists public.resumo_sessoes_conferencia(bigint);

create or replace function public.resumo_sessoes_conferencia(p_regional_id bigint)
returns table (
  id bigint,
  nome text,
  local_filtro text,
  tipo_filtro text,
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
  if not public.usuario_tem_acesso_regional(p_regional_id) then
    raise exception 'Acesso não autorizado para esta regional.';
  end if;

  return query
  with ultimos_itens as (
    select distinct on (ic.sessao_id, ic.equipamento_id)
      ic.sessao_id,
      ic.equipamento_id,
      ic.status
    from public.itens_conferencia ic
    where ic.regional_id = p_regional_id and ic.sessao_id is not null
    order by ic.sessao_id, ic.equipamento_id, ic.conferido_em desc
  )
  select
    s.id,
    s.nome,
    s.local_filtro,
    s.tipo_filtro,
    s.status,
    s.observacoes,
    s.criado_por_id,
    coalesce(u.nome_completo, '') as criado_por_nome,
    s.criado_em,
    s.concluida_em,
    (
      select count(*)
      from public.equipamentos e
      where e.regional_id = p_regional_id
        and e.status <> 'Baixado'
        and (
          s.local_filtro = ''
          or lower(trim(s.local_filtro)) in ('todos', 'todas', 'todos os locais', 'todos os ativos', 'geral')
          or e.localizacao ilike '%' || s.local_filtro || '%'
        )
        and (
          coalesce(trim(s.tipo_filtro), '') = ''
          or exists (
            select 1
            from unnest(string_to_array(s.tipo_filtro, ',')) as tf(valor)
            where (
              trim(tf.valor) = '__COMPUTADORES__'
              and lower(e.tipo) in ('desktop', 'notebook', 'mini pc', 'all-in-one', 'computador')
            )
            or lower(e.tipo) = lower(trim(tf.valor))
          )
        )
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
        where e.regional_id = p_regional_id
          and e.status <> 'Baixado'
          and (
            s.local_filtro = ''
            or lower(trim(s.local_filtro)) in ('todos', 'todas', 'todos os locais', 'todos os ativos', 'geral')
            or e.localizacao ilike '%' || s.local_filtro || '%'
          )
          and (
            coalesce(trim(s.tipo_filtro), '') = ''
            or exists (
              select 1
              from unnest(string_to_array(s.tipo_filtro, ',')) as tf(valor)
              where (
                trim(tf.valor) = '__COMPUTADORES__'
                and lower(e.tipo) in ('desktop', 'notebook', 'mini pc', 'all-in-one', 'computador')
              )
              or lower(e.tipo) = lower(trim(tf.valor))
            )
          )
          and not exists (
            select 1 from ultimos_itens ui
            where ui.sessao_id = s.id and ui.equipamento_id = e.id
          )
      ),
      0
    ) as total_pendente
  from public.sessoes_conferencia s
  left join public.usuarios u on u.id = s.criado_por_id
  where s.regional_id = p_regional_id
  order by s.criado_em desc;
end;
$$;

revoke all on function public.resumo_sessoes_conferencia(bigint) from public, anon;
grant execute on function public.resumo_sessoes_conferencia(bigint) to authenticated;

-- Resumo consolidado por regional para o Painel Admin
create or replace function public.obter_resumo_admin_regionais()
returns table (
  id bigint,
  nome text,
  codigo text,
  entidade_glpi text,
  ativa boolean,
  total_equipamentos bigint,
  conferidos_ok bigint,
  divergentes bigint,
  total_usuarios bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.usuario_eh_admin() then
    raise exception 'Permissão de administrador necessária.';
  end if;

  return query
  select
    r.id,
    r.nome,
    r.codigo,
    r.entidade_glpi,
    r.ativa,
    (select count(*) from public.equipamentos e where e.regional_id = r.id) as total_equipamentos,
    (select count(*) from public.equipamentos e where e.regional_id = r.id and e.ultima_conferencia_status = 'ok') as conferidos_ok,
    (select count(*) from public.equipamentos e where e.regional_id = r.id and e.ultima_conferencia_status = 'divergente') as divergentes,
    (select count(*) from public.usuarios u where u.regional_id = r.id and u.ativo = true) as total_usuarios
  from public.regionais r
  where public.usuario_eh_super_admin() or r.id = public.obter_regional_usuario_atual()
  order by r.nome asc;
end;
$$;

revoke all on function public.obter_resumo_admin_regionais() from public, anon;
grant execute on function public.obter_resumo_admin_regionais() to authenticated;

notify pgrst, 'reload schema';
