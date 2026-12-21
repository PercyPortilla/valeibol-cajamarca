import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
const read = (path: string) => readFileSync(path, "utf8");
const hero = read("components/platform/HomeHero.tsx");
const styles = read("app/styles/caxas-editorial-2026.css");
const valeibol = read("components/site/ValeibolLanding.tsx");
const sanSebastian = read("components/platform/SanSebastianCinematic.tsx");

test("portada conserva búsqueda GET y usa una imagen promocional explícitamente ilustrativa y optimizada", () => {
  assert.match(hero, /src="\/images\/caxas-sport-action.webp"/);
  assert.match(hero, /<figcaption>Imagen ilustrativa<\/figcaption>/);
  assert.ok(statSync("public/images/caxas-sport-action.webp").size < 300_000);
  assert.match(hero, /action="\/buscar" method="get"/);
  assert.match(hero, /<Button[^>]*type="submit"[^>]*label="Explorar canchas"/);
  assert.match(hero, /<Theme theme=\{themes\[defaultThemeSlug\]\} mode="dark"/);
});

test("la composición responsive mantiene buscador y fotografía separados y no introduce apariencia global", () => {
  assert.match(styles, /grid-template-areas: "copy photo" "finder finder"/);
  assert.match(styles, /grid-template-areas: "copy" "finder" "photo"/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(styles, /transition: all/);
  assert.match(hero, /stats\.businesses > 0/);
});

test("los complejos siguen usando contenido independiente y su propia consulta de horarios", () => {
  assert.match(valeibol, /<CourtVisual \/>/);
  assert.match(valeibol, /<AvailabilityCalendar/);
  assert.match(sanSebastian, /coverImageUrl \? <Image/);
  assert.match(sanSebastian, /Dos canchas\. <em>Un solo lugar para competir\.<\/em>/);
  assert.match(sanSebastian, /san-sebastian-voley-real\.webp/);
  assert.match(sanSebastian, /<Link className="ss-cinema-button ss-cinema-button--primary" href=\{reserveHref\}/);
});
