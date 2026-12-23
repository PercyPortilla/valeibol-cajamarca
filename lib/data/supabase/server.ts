import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { PLATFORM_ADMIN_BUSINESS_COOKIE, PLATFORM_ADMIN_BUSINESS_HEADER, validPlatformBusinessId } from "@/lib/auth/platformScope";

export function hasPublicSupabaseServerConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

// Las consultas públicas de catálogo no dependen de la sesión ni de la sede
// administrativa elegida. Este cliente no lee cookies, por lo que puede usarse
// dentro de `unstable_cache` sin convertir la portada en una ruta dinámica.
export function createPublicServerSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function createServerSupabaseClient(options?: { explicitPlatformBusinessId?: string }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  const cookieStore = await cookies();
  // El selector POST necesita comprobar el RPC con el nuevo negocio antes
  // de emitir la cookie. El argumento explícito solo se usa tras autenticar
  // al ADMIN global; PostgreSQL mantiene toda la validación de permisos.
  const selectedBusinessId = options?.explicitPlatformBusinessId !== undefined
    ? validPlatformBusinessId(options.explicitPlatformBusinessId)
    : validPlatformBusinessId(cookieStore.get(PLATFORM_ADMIN_BUSINESS_COOKIE)?.value);

  return createServerClient<Database>(url, anonKey, {
    global: selectedBusinessId
      ? { headers: { [PLATFORM_ADMIN_BUSINESS_HEADER]: selectedBusinessId } }
      : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // En Server Components Next puede impedir escritura de cookies.
          // Proxy/autenticación administrativa se encarga de refrescar la sesión.
        }
      },
    },
  });
}
