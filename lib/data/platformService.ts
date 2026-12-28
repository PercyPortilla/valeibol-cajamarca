import { hasPublicSupabaseServerConfig } from "@/lib/data/supabase/server";
import { MockPlatformRepository } from "./repositories/mockPlatformRepository";
import { SupabasePlatformRepository } from "./repositories/supabasePlatformRepository";
import type { PlatformCatalogQuery } from "./repositories/platformRepository";
import { platformConfig } from "@/config/platform";
import { unstable_cache } from "next/cache";
import { cache } from "react";

async function readPublicPlatformCatalog(query: PlatformCatalogQuery = {}) {
  if (!hasPublicSupabaseServerConfig() && process.env.NODE_ENV === "production") {
    console.error("[platform-catalog] Supabase público no está configurado.");
    return { catalog: [], failed: true };
  }
  const repository = hasPublicSupabaseServerConfig()
    ? new SupabasePlatformRepository()
    : new MockPlatformRepository();

  try {
    return { catalog: await repository.listCatalog({ ...query, city: platformConfig.city }), failed: false };
  } catch (error) {
    console.error("[platform-catalog] No se pudo cargar el catálogo.", error instanceof Error ? error.message : "unknown");
    if (process.env.NODE_ENV === "production") {
      return { catalog: [], failed: true };
    }
    return { catalog: await new MockPlatformRepository().listCatalog({ ...query, city: platformConfig.city }), failed: false };
  }
}

// La portada recibe el mismo catálogo en cada visita. Un cache corto evita
// esperar a Supabase en cada navegación sin impedir que una sede nueva aparezca
// en un máximo de un minuto.
const getCachedHomeCatalog = unstable_cache(
  () => readPublicPlatformCatalog({ city: platformConfig.city }),
  ["caxas-public-home-catalog-v1"],
  { revalidate: 60, tags: ["caxas-public-catalog"] },
);

export async function getPublicPlatformCatalogResult(query: PlatformCatalogQuery = {}) {
  const isHomeCatalog = !query.sportSlug && !query.businessSlug && (!query.city || query.city === platformConfig.city);
  return isHomeCatalog ? getCachedHomeCatalog() : readPublicPlatformCatalog(query);
}

export async function getPublicPlatformCatalog(query: PlatformCatalogQuery = {}) {
  const result = await getPublicPlatformCatalogResult(query);
  return result.catalog;
}
const getCachedPublicSports = unstable_cache(async () => {
  if (!hasPublicSupabaseServerConfig() && process.env.NODE_ENV === "production") return [];
  const repository = hasPublicSupabaseServerConfig()
    ? new SupabasePlatformRepository()
    : new MockPlatformRepository();
  try {
    return await repository.listSports();
  } catch (error) {
    console.error("[platform-sports] No se pudo cargar el catálogo de deportes.", error instanceof Error ? error.message : "unknown");
    if (process.env.NODE_ENV === "production") return [];
    return new MockPlatformRepository().listSports();
  }
}, ["caxas-public-sports-v1"], { revalidate: 3600, tags: ["caxas-public-catalog"] });

export const getPublicSports = cache(() => getCachedPublicSports());

export const getPublicSportBySlug = cache(async (slug: string) => {
  const normalized = slug.trim().toLowerCase();
  return (await getPublicSports()).find((sport) => sport.slug === normalized) ?? null;
});
