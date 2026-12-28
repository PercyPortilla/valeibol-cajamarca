/** Un complejo sin respuesta nunca se considera disponible. */
export function collectAvailableCourtIds(results: PromiseSettledResult<string[]>[]) {
  const failedCount = results.filter((result) => result.status === "rejected").length;
  if (results.length > 0 && failedCount === results.length) throw new Error("availability_unavailable");
  return {
    available: new Set(results.flatMap((result) => result.status === "fulfilled" ? result.value : [])),
    failedCount,
  };
}
