export type PlatformCatalogQuery = {
  sportSlug?: string | null;
  city?: string | null;
  businessSlug?: string | null;
};

export type PublicSport = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  sortOrder: number;
};

export type PlatformCatalogItem = {
  businessId: string;
  businessSlug: string;
  businessName: string;
  businessCity: string | null;
  businessCountry: string | null;
  businessTimezone: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  coverAltText: string | null;
  ratingAverage: number | null;
  reviewCount: number;
  venueId: string;
  venueSlug: string;
  venueName: string;
  venueCity: string | null;
  venueAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  courtId: string;
  courtSlug: string;
  courtName: string;
  courtSurface: string | null;
  sportId: string;
  sportSlug: string;
  sportName: string;
  priceFrom: number | null;
  currency: string;
};

export type PlatformBusinessCard = {
  businessId: string;
  slug: string;
  name: string;
  city: string | null;
  country: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  coverAltText: string | null;
  ratingAverage: number | null;
  reviewCount: number;
  sports: string[];
  venues: number;
  courts: number;
  multiuseCourts?: number;
  priceFrom: number | null;
  currency: string;
};

export type PlatformCourtDetail = {
  id: string;
  slug: string;
  name: string;
  surface: string | null;
  sportId: string;
  sportSlug: string;
  sportName: string;
  sports: { slug: string; name: string }[];
  priceFrom: number | null;
  currency: string;
};

export type PlatformVenueDetail = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  courts: PlatformCourtDetail[];
};

export type PlatformBusinessDetail = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  country: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  coverAltText: string | null;
  ratingAverage: number | null;
  reviewCount: number;
  venues: PlatformVenueDetail[];
};

export type PlatformLocationPoint = {
  venueId: string;
  venueName: string;
  businessId: string;
  businessSlug: string;
  businessName: string;
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  sports: string[];
};

export interface PlatformRepository {
  listCatalog(query?: PlatformCatalogQuery): Promise<PlatformCatalogItem[]>;
  listSports(): Promise<PublicSport[]>;
}

export function groupCatalogByBusiness(items: PlatformCatalogItem[], allCourtSports: PlatformCatalogItem[] = items): PlatformBusinessCard[] {
  const groups = new Map<string, PlatformBusinessCard & { venueIds: Set<string>; courtIds: Set<string>; sportNames: Set<string> }>();
  const courtSportSlugs = new Map<string, Set<string>>();
  for (const item of [...allCourtSports, ...items]) {
    const supportedSports = courtSportSlugs.get(item.courtId) ?? new Set<string>();
    supportedSports.add(item.sportSlug);
    courtSportSlugs.set(item.courtId, supportedSports);
  }

  for (const item of items) {
    const current = groups.get(item.businessId) ?? {
      businessId: item.businessId,
      slug: item.businessSlug,
      name: item.businessName,
      city: item.businessCity ?? item.venueCity,
      country: item.businessCountry,
      logoUrl: item.logoUrl,
      coverImageUrl: item.coverImageUrl,
      coverAltText: item.coverAltText,
      ratingAverage: item.ratingAverage,
      reviewCount: item.reviewCount,
      sports: [],
      venues: 0,
      courts: 0,
      priceFrom: item.priceFrom,
      currency: item.currency,
      venueIds: new Set<string>(),
      courtIds: new Set<string>(),
      sportNames: new Set<string>(),
    };

    current.venueIds.add(item.venueId);
    current.courtIds.add(item.courtId);
    current.sportNames.add(item.sportName);
    if (item.priceFrom !== null && (current.priceFrom === null || item.priceFrom < current.priceFrom)) {
      current.priceFrom = item.priceFrom;
    }
    groups.set(item.businessId, current);
  }

  return [...groups.values()].map(({ venueIds, courtIds, sportNames, ...business }) => ({
    ...business,
    sports: [...sportNames].sort(),
    venues: venueIds.size,
    courts: courtIds.size,
    multiuseCourts: [...courtIds].filter((id) => (courtSportSlugs.get(id)?.size ?? 0) > 1).length,
  }));
}

export function buildPlatformLocationPoints(items: PlatformCatalogItem[]): PlatformLocationPoint[] {
  const points = new Map<string, PlatformLocationPoint & { sportNames: Set<string> }>();

  for (const item of items) {
    const current = points.get(item.venueId) ?? {
      venueId: item.venueId,
      venueName: item.venueName,
      businessId: item.businessId,
      businessSlug: item.businessSlug,
      businessName: item.businessName,
      city: item.venueCity ?? item.businessCity,
      address: item.venueAddress,
      latitude: item.latitude,
      longitude: item.longitude,
      sports: [],
      sportNames: new Set<string>(),
    };
    current.sportNames.add(item.sportName);
    points.set(item.venueId, current);
  }

  return [...points.values()].map(({ sportNames, ...point }) => ({
    ...point,
    sports: [...sportNames].sort(),
  }));
}

export function buildBusinessDetail(items: PlatformCatalogItem[], slug: string): PlatformBusinessDetail | null {
  const rows = items.filter((item) => item.businessSlug === slug);
  const first = rows[0];
  if (!first) return null;

  const venues = new Map<string, PlatformVenueDetail>();
  for (const item of rows) {
    const venue = venues.get(item.venueId) ?? {
      id: item.venueId,
      slug: item.venueSlug,
      name: item.venueName,
      city: item.venueCity,
      address: item.venueAddress,
      latitude: item.latitude,
      longitude: item.longitude,
      courts: [],
    };

    const currentCourt = venue.courts.find((court) => court.id === item.courtId);
    if (!currentCourt) {
      venue.courts.push({
        id: item.courtId,
        slug: item.courtSlug,
        name: item.courtName,
        surface: item.courtSurface,
        sportId: item.sportId,
        sportSlug: item.sportSlug,
        sportName: item.sportName,
        sports: [{ slug: item.sportSlug, name: item.sportName }],
        priceFrom: item.priceFrom,
        currency: item.currency,
      });
    } else if (!currentCourt.sports.some((sport) => sport.slug === item.sportSlug)) {
      currentCourt.sports.push({ slug: item.sportSlug, name: item.sportName });
    }
    venues.set(item.venueId, venue);
  }

  return {
    id: first.businessId,
    slug: first.businessSlug,
    name: first.businessName,
    city: first.businessCity,
    country: first.businessCountry,
    logoUrl: first.logoUrl,
    coverImageUrl: first.coverImageUrl,
    coverAltText: first.coverAltText,
    ratingAverage: first.ratingAverage,
    reviewCount: first.reviewCount,
    venues: [...venues.values()],
  };
}
