-- Alta de empresa: quien se registra y aún no tiene perfil crea su empresa y queda como jefe.
create or replace function public.crear_empresa(p_empresa text, p_nombre text, p_ruc text default null, p_telefono text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_emp uuid; v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Primero inicia sesión.'; end if;
  if exists (select 1 from public.perfiles where id = v_uid) then raise exception 'Tu usuario ya pertenece a una empresa.'; end if;
  if coalesce(length(trim(p_nombre)),0) < 2 then raise exception 'Escribe tu nombre.'; end if;
  insert into public.empresas (nombre, ruc) values (trim(p_empresa), nullif(trim(p_ruc),'')) returning id into v_emp;
  insert into public.perfiles (id, empresa_id, nombre, telefono, rol) values (v_uid, v_emp, trim(p_nombre), nullif(trim(p_telefono),''), 'jefe');
  insert into public.etapas (empresa_id, nombre, orden, rango, perdida)
  select v_emp, e.n, e.o, e.r, e.p from (values
    ('Nuevo',0,0,false),('WhatsApp enviado',1,0,false),('No contesta',2,0,false),('Telp Apagado',3,0,false),
    ('telp ocupado',4,0,false),('Llamar nuevamente',5,0,false),('Contactado',6,1,false),('Seguimiento',7,1,false),
    ('Visita agendada',8,2,false),('Visitado',9,3,false),('Cotización enviada',10,4,false),('Cierre ganado',11,5,false),
    ('Cliente',12,5,false),('No quiere',13,0,true),('TelpNoExiste',14,0,true)) as e(n,o,r,p);
  return v_emp;
end $$;

-- Cada usuario corrige su nombre y teléfono.
create or replace function public.actualizar_mi_perfil(p_nombre text, p_telefono text default null)
returns void language sql security definer set search_path = '' as $$
  update public.perfiles set nombre = coalesce(nullif(trim(p_nombre),''), nombre), telefono = nullif(trim(p_telefono),'')
  where id = (select auth.uid());
$$;

-- Marca la hora del último ingreso.
create or replace function public.registrar_ingreso()
returns void language sql security definer set search_path = '' as $$
  update public.perfiles set ultimo_ingreso = now() where id = (select auth.uid());
$$;

-- Repartir clientes: jefe o supervisor pasa clientes a un vendedor (o los deja sin vendedor con null).
create or replace function public.asignar_clientes(p_clientes bigint[], p_vendedor uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if (select privado.mi_rol()) not in ('jefe','supervisor') then raise exception 'Tu perfil no tiene permiso para repartir clientes.'; end if;
  if p_vendedor is not null and not exists (select 1 from public.perfiles where id = p_vendedor and activo) then
    raise exception 'Ese vendedor no existe o no está a tu cargo.';
  end if;
  update public.clientes set vendedor_id = p_vendedor where id = any(p_clientes);
  get diagnostics n = row_count;
  return n;
end $$;

-- Resumen por vendedor (solo lo que cada perfil puede ver).
create or replace function public.resumen_equipo(p_desde date default date_trunc('month', now())::date, p_hasta date default now()::date)
returns table (vendedor_id uuid, nombre text, rol public.rol_usuario, clientes bigint, visitas bigint, llamadas bigint, whatsapp bigint, cierres bigint, monto_cierres numeric)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.nombre, p.rol,
    (select count(*) from public.clientes c where c.vendedor_id = p.id),
    (select count(*) from public.contactos k where k.usuario_id = p.id and k.tipo = 'Visita' and k.fecha_hora::date between p_desde and p_hasta),
    (select count(*) from public.contactos k where k.usuario_id = p.id and k.tipo = 'Llamada' and k.fecha_hora::date between p_desde and p_hasta),
    (select count(*) from public.contactos k where k.usuario_id = p.id and k.tipo = 'WhatsApp' and k.fecha_hora::date between p_desde and p_hasta),
    (select count(*) from public.clientes c where c.vendedor_id = p.id and c.fecha_cierre between p_desde and p_hasta and c.estado in ('Cierre ganado','Cliente')),
    (select coalesce(sum(c.monto_cotizacion),0) from public.clientes c where c.vendedor_id = p.id and c.fecha_cierre between p_desde and p_hasta and c.estado in ('Cierre ganado','Cliente'))
  from public.perfiles p
  where p.activo
  order by case p.rol when 'jefe' then 0 when 'supervisor' then 1 else 2 end, p.nombre;
$$;

revoke all on function public.crear_empresa(text,text,text,text) from public, anon;
revoke all on function public.actualizar_mi_perfil(text,text) from public, anon;
revoke all on function public.registrar_ingreso() from public, anon;
revoke all on function public.asignar_clientes(bigint[],uuid) from public, anon;
revoke all on function public.resumen_equipo(date,date) from public, anon;
grant execute on function public.crear_empresa(text,text,text,text) to authenticated;
grant execute on function public.actualizar_mi_perfil(text,text) to authenticated;
grant execute on function public.registrar_ingreso() to authenticated;
grant execute on function public.asignar_clientes(bigint[],uuid) to authenticated;
grant execute on function public.resumen_equipo(date,date) to authenticated;

-- Almacén privado de fotos: ruta empresa_id/cliente_id/archivo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos','fotos', false, 5242880, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

create or replace function privado.puede_usar_ruta(p_ruta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_ruta))[1] = (privado.mi_empresa())::text
     and (storage.foldername(p_ruta))[2] ~ '^[0-9]+$'
     and privado.puede_ver_cliente(((storage.foldername(p_ruta))[2])::bigint)
$$;
revoke all on function privado.puede_usar_ruta(text) from public, anon;
grant execute on function privado.puede_usar_ruta(text) to authenticated;

create policy "fotos ver" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (select privado.puede_usar_ruta(name)));
create policy "fotos subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (select privado.puede_usar_ruta(name)));
create policy "fotos borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (select privado.puede_usar_ruta(name)));
