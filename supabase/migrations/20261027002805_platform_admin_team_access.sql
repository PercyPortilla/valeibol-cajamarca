-- El ADMIN global accede al negocio seleccionado desde el panel madre.
-- profiles conserva el rol operativo de cada tenant.
-- Se mantienen los guards de separación entre ADMIN global y OWNER tenant.
comment on column public.user_accounts.role is
  'Rol global de plataforma. ADMIN autoriza la administración madre; los roles tenant permanecen separados en profiles.';
