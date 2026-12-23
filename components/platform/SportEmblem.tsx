import { PlatformAssetIcon, sportAssetIconName } from "@/components/platform/PlatformAssetIcon";

/** Íconos deportivos proporcionados para las tarjetas de la plataforma. */
export function SportEmblem({ sportSlug }: { sportSlug: string }) {
  return <PlatformAssetIcon name={sportAssetIconName(sportSlug)} size={64} className="caxas-sport-emblem" />;
}
