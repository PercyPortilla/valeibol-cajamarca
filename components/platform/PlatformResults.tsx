import Link from "next/link";
import { ErrorState } from "@/components/ui/States";
import { BusinessCard } from "./BusinessCard";
import { PlatformEmptyCatalog } from "./PlatformEmptyCatalog";
import type { PlatformBusinessCard } from "@/lib/data/repositories/platformRepository";

type Props = {
  businesses: PlatformBusinessCard[];
  premium?: boolean;
  lightingRequired?: boolean;
  loadFailed?: boolean;
  filtered?: boolean;
  availabilityFiltered?: boolean;
  retryHref?: string;
};

export function PlatformResults({ businesses, premium = false, lightingRequired = false, loadFailed = false, filtered = false, availabilityFiltered = false, retryHref = "/buscar" }: Props) {
  if (loadFailed) {
    return <div className="platform-results-feedback"><ErrorState title="No pudimos cargar los complejos" /><Link className="button button--secondary" href={retryHref}>Volver a intentar</Link></div>;
  }
  if (businesses.length === 0) {
    return <div className="platform-results-feedback"><PlatformEmptyCatalog
      title={availabilityFiltered ? "No encontramos complejos disponibles" : filtered ? "No hay complejos para este deporte" : "Todavía no hay complejos publicados"}
      detail={availabilityFiltered ? "Prueba otra fecha, hora o deporte. Solo mostramos canchas con horarios confirmados." : filtered ? "Prueba con otro deporte para explorar las canchas de Cajamarca." : "Los nuevos complejos aparecerán aquí cuando publiquen sus instalaciones."}
      filtered={filtered}
    /></div>;
  }

  return <div className={`platform-results-grid${premium ? " platform-results-grid--premium" : ""}${premium && businesses.length === 1 ? " platform-results-grid--spotlight" : ""}`}>{businesses.map((business) => <BusinessCard key={business.businessId} business={business} premium={premium} lightingRequired={lightingRequired} />)}</div>;
}
