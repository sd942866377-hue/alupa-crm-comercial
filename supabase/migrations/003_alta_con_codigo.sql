alter table public.empresas add column codigo_alta text unique, add column importar_airtable boolean not null default false, add column importado_en timestamptz;
alter table public.fotos add column airtable_id text unique;
revoke select on public.empresas from authenticated, anon;
grant select (id, nombre, ruc, activo, creado, importar_airtable, importado_en) on public.empresas to authenticated;
revoke update on public.empresas from authenticated, anon;
grant update (nombre, ruc, importar_airtable, importado_en) on public.empresas to authenticated;
revoke insert, delete on public.empresas from authenticated, anon;
-- Cada empresa nueva se crea con un código de alta para que su jefe cree su cuenta en "Primera vez".
