export type CourtSport = { slug: string; name: string };

export function uniqueCourtSports(sports: readonly CourtSport[]) {
  return [...new Map(sports.map((sport) => [sport.slug, sport])).values()];
}

export function groupSportsByCourt(rows: readonly { courtId: string; sportSlug: string; sportName: string }[]) {
  const groups: Record<string, CourtSport[]> = {};
  for (const row of rows) {
    const current = groups[row.courtId] ?? [];
    if (!current.some((sport) => sport.slug === row.sportSlug)) {
      groups[row.courtId] = [...current, { slug: row.sportSlug, name: row.sportName }];
    }
  }
  return groups;
}

export function courtIsMultiuse(sports: readonly CourtSport[]) {
  return uniqueCourtSports(sports).length > 1;
}

export function courtSportLabel(sports: readonly CourtSport[]) {
  const names = uniqueCourtSports(sports).map((sport) => sport.name);
  return names.length > 1 ? `Multiuso · ${names.join(" / ")}` : names[0] ?? "Deporte por confirmar";
}
