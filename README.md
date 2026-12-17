# Caxas SportCenter · instalación nueva

El proyecto usa Next.js, Supabase y Vercel. El botón de WhatsApp abre un chat manual. El visitante elige si envía el mensaje y el personal registra la reserva en el panel. No se requieren tokens de Meta ni trabajos programados.

## 1. Código y cuentas

Descomprime el ZIP. Usa un repositorio privado nuevo de tu GitHub definitivo y coloca package.json en su raíz. Incluye .github y .env.example. No subas archivos con credenciales. Usa el mismo correo si quieres en Vercel y Supabase. Cada servicio necesita su propio proyecto.

## 2. Base vacía

Crea un proyecto vacío en la cuenta nueva de Supabase. En la raíz del proyecto, con Node 24 y npm, ejecuta los siguientes comandos sustituyendo REF_NUEVA por el identificador del proyecto nuevo. Verifica la referencia antes de aplicar cambios.

```sh
npm ci
npx supabase login
npx supabase link --project-ref REF_NUEVA
npx supabase db push --dry-run
npx supabase db push
```

No importes copias anteriores ni ejecutes seed.sql en producción. Ese archivo contiene ejemplos locales. Las migraciones históricas de envío automático se conservan como operaciones vacías. La última comprueba que la infraestructura de mensajería automática no exista. No despliegues el procesador de mensajes ni la función de solicitudes públicas.

## 3. Administrador inicial

En Authentication crea tu usuario de administración con correo confirmado y contraseña propia. Copia su UUID. En el editor SQL del proyecto nuevo sustituye UUID_DEL_ADMIN por ese identificador. Ejecuta una sola vez y verifica que devuelve tu UUID y el rol admin.

```sql
insert into public.user_accounts (user_id, role, is_active)
select id, 'admin', true from auth.users
where id = 'UUID_DEL_ADMIN'::uuid and email_confirmed_at is not null
on conflict (user_id) do update set role = 'admin', is_active = true
returning user_id, role;
```

## 4. Vercel y acceso

Importa el repositorio en Vercel como Next.js. Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY con la URL y la clave pública anon del nuevo proyecto. No uses una clave de servicio. NEXT_PUBLIC_SITE_URL debe ser el origen HTTPS definitivo sin barra final. Vuelve a desplegar si cambian las variables. PUBLIC_BOOKING_RATE_LIMIT_SECRET solo corresponde al flujo de solicitudes web que está deshabilitado.

En Supabase Auth configura Site URL con el mismo origen. Permite las rutas de retorno /admin/activar, /admin/activar?recovery=1 y /auth/callback de ese dominio. Reemplaza https://TU-DOMINIO por el origen real en el siguiente bloque antes de ejecutarlo.

```sh
npx supabase secrets set CAXAS_SITE_URL=https://TU-DOMINIO
npx supabase functions deploy admin-access-management
npx supabase functions deploy platform-business-access
npx supabase functions deploy platform-business-onboarding
npx supabase functions deploy platform-owner-recovery
npx supabase functions deploy platform-temporary-activation
```

## 5. Verificación

Entra en /admin/login y abre /admin-global. Registra los negocios, teléfonos, propietarios, canchas, horarios y tarifas desde cero. Verifica invitaciones, acceso de propietarios, fotos, registro manual de una reserva y apertura del chat al número correcto. Sin configuración de Supabase la web puede mostrar ejemplos locales. No confundas esos ejemplos con datos de producción.

Este paquete se comprobó con npm run qa, lint, compilación y una prueba de migraciones en PostgreSQL local con servicios simulados. Falta verificar Auth, Storage, Edge Functions y despliegue en las cuentas reales. Los informes antiguos de docs son históricos.
