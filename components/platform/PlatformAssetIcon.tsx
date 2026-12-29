export type PlatformAssetIconName =
  | "search"
  | "map"
  | "stadium"
  | "clock"
  | "handshake"
  | "phone"
  | "whatsapp"
  | "football"
  | "volleyball"
  | "basketball";

const iconSources: Record<PlatformAssetIconName, string> = {
  search: "/icons/search.webp",
  map: "/icons/map.webp",
  stadium: "/icons/stadium.webp",
  clock: "/icons/clock.webp",
  handshake: "/icons/handshake.webp",
  phone: "/icons/phone.webp",
  whatsapp: "/icons/whatsapp.webp",
  football: "/icons/football.webp",
  volleyball: "/icons/volleyball.webp",
  basketball: "/icons/basketball.webp",
};

export function sportAssetIconName(slug: string): PlatformAssetIconName {
  if (slug === "voley" || slug === "volley") return "volleyball";
  if (slug === "basquet" || slug === "basket") return "basketball";
  if (slug === "futbol" || slug === "futsal") return "football";
  return "stadium";
}

export function PlatformAssetIcon({ name, size = 20, className = "" }: { name: PlatformAssetIconName; size?: number; className?: string }) {
  return <img className={`platform-asset-icon platform-asset-icon--${name}${className ? ` ${className}` : ""}`} src={iconSources[name]} alt="" width={size} height={size} aria-hidden="true" />;
}
