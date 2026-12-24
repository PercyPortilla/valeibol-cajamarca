import { platformConfig } from "../../config/platform.ts";

function normalizeSiteUrl(value: string | undefined) {
  const candidate = value?.trim();
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function resolveSiteUrl(env: Readonly<Record<string, string | undefined>> = process.env) {
  const explicit = normalizeSiteUrl(env.NEXT_PUBLIC_SITE_URL);
  if (explicit) return explicit;

  // La rama de preview también sirve el dominio público mediante un alias de
  // Vercel. Nunca publicar su hostname efímero como canonical, OG o sitemap.
  if (env.VERCEL_ENV || env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL) {
    return platformConfig.publicSiteUrl;
  }

  return null;
}

export function absoluteSiteUrl(pathname: string) {
  const siteUrl = resolveSiteUrl();
  if (!siteUrl) return null;
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${siteUrl}${normalized === "/" ? "" : normalized}`;
}
