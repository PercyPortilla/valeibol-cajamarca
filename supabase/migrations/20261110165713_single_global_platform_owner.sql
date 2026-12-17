-- SportCenter Caxas: la página madre tiene un único ADMIN global activo.
-- Los propietarios y trabajadores de páginas hijas siguen en public.profiles
-- con permisos limitados a sus respectivos negocios.
-- No modifica usuarios, reservas, precios ni la propiedad de ningún negocio.

do $$
begin
  if (select count(*) from public.user_accounts where role = 'admin' and is_active) > 1 then
    raise exception 'multiple_active_platform_admins_need_review';
  end if;
end
$$;

-- El índice único ya está instalado desde la migración de alcance global.
do $$
begin
  if to_regclass('public.user_accounts_single_active_platform_admin') is null then
    raise exception 'single_global_admin_index_missing';
  end if;
end $$;
