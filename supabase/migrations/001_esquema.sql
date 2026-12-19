-- CRM @luP🔍 en Supabase: varias empresas, perfiles jefe/supervisor/vendedor.
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

create type public.rol_usuario as enum ('jefe','supervisor','vendedor');
create type public.tipo_contacto as enum ('Visita','Llamada','WhatsApp');

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 2 and 150),
  ruc text,
  activo boolean not null default true,
  creado timestamptz not null default now()
);

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id),
  nombre text not null,
  usuario text,
  telefono text,
  rol public.rol_usuario not null default 'vendedor',
  supervisor_id uuid references public.perfiles(id) on delete set null,
  activo boolean not null default true,
  creado timestamptz not null default now(),
  ultimo_ingreso timestamptz
);
create index on public.perfiles (empresa_id);
create index on public.perfiles (supervisor_id);
create unique index perfiles_usuario_u on public.perfiles (lower(usuario)) where usuario is not null;

create table public.etapas (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nombre text not null,
  orden smallint not null default 0,
  rango smallint not null default 0,
  perdida boolean not null default false,
  unique (empresa_id, nombre)
);

create table public.importaciones (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id),
  usuario_id uuid references public.perfiles(id) on delete set null,
  archivo text,
  filas int not null default 0,
  creados int not null default 0,
  duplicados int not null default 0,
  con_error int not null default 0,
  fecha timestamptz not null default now()
);
create index on public.importaciones (empresa_id);

create table public.clientes (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id),
  vendedor_id uuid references public.perfiles(id) on delete set null,
  creado_por uuid references public.perfiles(id) on delete set null,
  airtable_id text unique,
  nombre_apellido text not null,
  telefono text,
  correo text,
  direccion text,
  distrito text,
  tipo text,
  estado text,
  estado_llamada text,
  observaciones text,
  maps_url text,
  latitud numeric(9,6),
  longitud numeric(9,6),
  proxima_accion date,
  procedencia text,
  seguimiento text,
  resultado text,
  whatsapp_enviado boolean not null default false,
  fecha_recoleccion date,
  fecha_visita date,
  fecha_llamada date,
  ultima_llamada timestamptz,
  fecha_cierre date,
  monto_cotizacion numeric(12,2),
  estado_cotizacion text,
  importacion_id bigint references public.importaciones(id) on delete set null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index on public.clientes (empresa_id);
create index on public.clientes (vendedor_id);
create index on public.clientes (empresa_id, telefono);
create index on public.clientes (empresa_id, estado);
create index on public.clientes (empresa_id, proxima_accion);
create index on public.clientes (creado_por);
create index on public.clientes (importacion_id);

create table public.contactos (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id),
  cliente_id bigint not null references public.clientes(id) on delete cascade,
  usuario_id uuid references public.perfiles(id) on delete set null,
  airtable_id text unique,
  fecha_hora timestamptz not null default now(),
  tipo public.tipo_contacto not null default 'Visita',
  nota text,
  resultado text,
  latitud numeric(9,6),
  longitud numeric(9,6)
);
create index on public.contactos (cliente_id, fecha_hora);
create index on public.contactos (empresa_id, fecha_hora);
create index on public.contactos (usuario_id, fecha_hora);

create table public.fotos (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id),
  cliente_id bigint not null references public.clientes(id) on delete cascade,
  ruta text not null,          -- ruta en el almacén "fotos": empresa_id/cliente_id/archivo
  nombre text,
  url_externa text,
  subido_por uuid references public.perfiles(id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.fotos (cliente_id);
create index on public.fotos (empresa_id);
create index on public.fotos (subido_por);

create table public.asignaciones (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas(id),
  cliente_id bigint not null references public.clientes(id) on delete cascade,
  de_vendedor uuid references public.perfiles(id) on delete set null,
  a_vendedor uuid references public.perfiles(id) on delete set null,
  por_usuario uuid references public.perfiles(id) on delete set null,
  fecha timestamptz not null default now()
);
create index on public.asignaciones (cliente_id);
create index on public.asignaciones (empresa_id);
create index on public.asignaciones (de_vendedor);
create index on public.asignaciones (a_vendedor);
create index on public.asignaciones (por_usuario);

-- ===== Funciones de apoyo (sin pasar por las reglas, para evitar bucles) =====
create or replace function privado.mi_perfil() returns public.perfiles
language sql stable security definer set search_path = '' as $$
  select p.* from public.perfiles p join public.empresas e on e.id = p.empresa_id
  where p.id = (select auth.uid()) and p.activo and e.activo
$$;

create or replace function privado.mi_empresa() returns uuid
language sql stable security definer set search_path = '' as $$
  select (privado.mi_perfil()).empresa_id
$$;

create or replace function privado.mi_rol() returns public.rol_usuario
language sql stable security definer set search_path = '' as $$
  select (privado.mi_perfil()).rol
$$;

-- ¿Puedo ver/manejar los clientes de este vendedor? (jefe: todos; supervisor: él y su equipo; vendedor: él)
create or replace function privado.a_mi_cargo(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case (privado.mi_rol())
    when 'jefe' then true
    when 'supervisor' then v is null or v = (select auth.uid())
      or exists (select 1 from public.perfiles p where p.id = v and p.supervisor_id = (select auth.uid()))
    when 'vendedor' then v = (select auth.uid())
    else false end
$$;

create or replace function privado.puede_ver_cliente(c bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clientes k
    where k.id = c and k.empresa_id = privado.mi_empresa() and privado.a_mi_cargo(k.vendedor_id))
$$;

revoke all on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

-- ===== Reglas por fila =====
alter table public.empresas enable row level security;
alter table public.perfiles enable row level security;
alter table public.etapas enable row level security;
alter table public.importaciones enable row level security;
alter table public.clientes enable row level security;
alter table public.contactos enable row level security;
alter table public.fotos enable row level security;
alter table public.asignaciones enable row level security;

create policy "ver mi empresa" on public.empresas for select to authenticated
  using (id = (select privado.mi_empresa()));
create policy "jefe edita su empresa" on public.empresas for update to authenticated
  using (id = (select privado.mi_empresa()) and (select privado.mi_rol()) = 'jefe')
  with check (id = (select privado.mi_empresa()));

create policy "ver perfiles a cargo" on public.perfiles for select to authenticated
  using (id = (select auth.uid())
    or (empresa_id = (select privado.mi_empresa()) and (
         (select privado.mi_rol()) = 'jefe'
      or ((select privado.mi_rol()) = 'supervisor' and supervisor_id = (select auth.uid())))));
create policy "jefe o supervisor editan su equipo" on public.perfiles for update to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (
         (select privado.mi_rol()) = 'jefe'
      or ((select privado.mi_rol()) = 'supervisor' and supervisor_id = (select auth.uid()) and rol = 'vendedor')))
  with check (empresa_id = (select privado.mi_empresa()));

create policy "ver etapas" on public.etapas for select to authenticated
  using (empresa_id = (select privado.mi_empresa()));
create policy "jefe maneja etapas" on public.etapas for all to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) = 'jefe')
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) = 'jefe');

create policy "ver importaciones" on public.importaciones for select to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) in ('jefe','supervisor'));
create policy "crear importaciones" on public.importaciones for insert to authenticated
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) in ('jefe','supervisor'));

create policy "ver clientes a cargo" on public.clientes for select to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.a_mi_cargo(vendedor_id)));
create policy "crear clientes" on public.clientes for insert to authenticated
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.a_mi_cargo(vendedor_id)));
create policy "editar clientes a cargo" on public.clientes for update to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.a_mi_cargo(vendedor_id)))
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.a_mi_cargo(vendedor_id)));
create policy "jefe o supervisor borran clientes" on public.clientes for delete to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) in ('jefe','supervisor')
    and (select privado.a_mi_cargo(vendedor_id)));

create policy "ver contactos" on public.contactos for select to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.puede_ver_cliente(cliente_id)));
create policy "anotar contactos" on public.contactos for insert to authenticated
  with check (empresa_id = (select privado.mi_empresa()) and usuario_id = (select auth.uid())
    and (select privado.puede_ver_cliente(cliente_id)));
create policy "editar mis contactos" on public.contactos for update to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (usuario_id = (select auth.uid()) or (select privado.mi_rol()) = 'jefe'))
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.puede_ver_cliente(cliente_id)));
create policy "borrar mis contactos" on public.contactos for delete to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (usuario_id = (select auth.uid()) or (select privado.mi_rol()) = 'jefe'));

create policy "ver fotos" on public.fotos for select to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.puede_ver_cliente(cliente_id)));
create policy "subir fotos" on public.fotos for insert to authenticated
  with check (empresa_id = (select privado.mi_empresa()) and (select privado.puede_ver_cliente(cliente_id)));
create policy "borrar fotos" on public.fotos for delete to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.puede_ver_cliente(cliente_id)));

create policy "ver asignaciones" on public.asignaciones for select to authenticated
  using (empresa_id = (select privado.mi_empresa()) and (select privado.mi_rol()) in ('jefe','supervisor'));

-- ===== Guardas automáticas =====
create or replace function privado.antes_cliente() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.rol_usuario := privado.mi_rol();
begin
  if (select auth.uid()) is null then return new; end if; -- tareas del sistema
  if tg_op = 'INSERT' then
    new.empresa_id := coalesce(new.empresa_id, privado.mi_empresa());
    new.creado_por := (select auth.uid());
    if r = 'vendedor' then new.vendedor_id := (select auth.uid()); end if;
  else
    new.empresa_id := old.empresa_id;
    new.creado_por := old.creado_por;
    if r = 'vendedor' and new.vendedor_id is distinct from old.vendedor_id then
      raise exception 'Solo tu jefe o supervisor puede pasar clientes a otro vendedor.';
    end if;
    if new.vendedor_id is distinct from old.vendedor_id then
      insert into public.asignaciones (empresa_id, cliente_id, de_vendedor, a_vendedor, por_usuario)
      values (old.empresa_id, old.id, old.vendedor_id, new.vendedor_id, (select auth.uid()));
    end if;
  end if;
  new.actualizado := now();
  return new;
end $$;
create trigger antes_cliente before insert or update on public.clientes
  for each row execute function privado.antes_cliente();

create or replace function privado.antes_contacto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if tg_op = 'INSERT' then
    new.empresa_id := coalesce(new.empresa_id, privado.mi_empresa());
    new.usuario_id := (select auth.uid());
  else
    new.empresa_id := old.empresa_id;
    new.usuario_id := old.usuario_id;
  end if;
  return new;
end $$;
create trigger antes_contacto before insert or update on public.contactos
  for each row execute function privado.antes_contacto();

create or replace function privado.antes_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  new.empresa_id := coalesce(new.empresa_id, privado.mi_empresa());
  new.subido_por := (select auth.uid());
  return new;
end $$;
create trigger antes_foto before insert on public.fotos
  for each row execute function privado.antes_foto();

create or replace function privado.antes_importacion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  new.empresa_id := coalesce(new.empresa_id, privado.mi_empresa());
  new.usuario_id := (select auth.uid());
  return new;
end $$;
create trigger antes_importacion before insert on public.importaciones
  for each row execute function privado.antes_importacion();

-- Perfiles: nadie cambia su empresa; solo el jefe cambia roles o supervisores; el jefe no se quita su propio rol.
create or replace function privado.antes_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.rol_usuario := privado.mi_rol();
begin
  if (select auth.uid()) is null then return new; end if;
  new.empresa_id := old.empresa_id;
  if r is distinct from 'jefe' and (new.rol is distinct from old.rol or new.supervisor_id is distinct from old.supervisor_id) then
    raise exception 'Solo el jefe puede cambiar perfiles o supervisores.';
  end if;
  if old.id = (select auth.uid()) and (new.rol is distinct from old.rol or new.activo is distinct from old.activo) then
    raise exception 'No puedes cambiar tu propio perfil ni desactivarte.';
  end if;
  if new.supervisor_id is not null and not exists (select 1 from public.perfiles s
      where s.id = new.supervisor_id and s.empresa_id = old.empresa_id and s.rol = 'supervisor') then
    raise exception 'Ese supervisor no existe en tu empresa.';
  end if;
  return new;
end $$;
create trigger antes_perfil before update on public.perfiles
  for each row execute function privado.antes_perfil();

revoke all on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;
