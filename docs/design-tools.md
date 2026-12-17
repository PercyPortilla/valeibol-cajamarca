# Herramientas de diseño de Caxas SportCenter

Instalación local del proyecto, sin suscripciones, cuentas adicionales ni claves API. No enviar datos de clientes, reservas, contraseñas ni claves de Supabase a estas herramientas. Las guías de terceros y los recursos de referencia son material de trabajo, no contenido público del sitio.

| Herramienta | Instalación | Uso |
| --- | --- | --- |
| [Hallmark](https://github.com/Nutlope/hallmark) | `.agents/skills/hallmark/` (v2.0.0) | Dirección visual, revisión de diseño y consistencia. |
| [React Bits](https://github.com/DavidHDev/react-bits) | `components/react-bits/SpotlightCard.tsx` + CSS + licencia | Interacción puntual con puntero/foco; sin animación continua. Se copia cada componente que necesite el producto, en lugar de una librería completa. |
| [Hairline](https://github.com/lucasmarkes/hairline) | `@lucasmarkes/hairline@0.5.1` y dos guías en `.agents/skills/hairline-*` | Ilustraciones interactivas de línea. |
| [Astryx](https://github.com/meta/astryx) | `@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli` (0.7.28); `@stylexjs/stylex@0.19.2`; proyecto inicializado por CLI | Componentes accesibles, tablas, formularios y paneles de administración. |
| [Unslop](https://github.com/heydamir/unslop) | `.agents/skills/unslop/` (CC BY 4.0, Damir Sokolovsky) | Eliminar redundancia, corregir jerarquía visual, contraste y espaciado. |

## Restaurar en otra máquina

Desde la raíz del repositorio, `npm ci`. Las guías y React Bits están versionados. `npx astryx --version` comprueba la CLI y `npx astryx doctor` revisa dependencias. No se requiere instalar las herramientas globalmente. Para usar Hallmark o Unslop, abre su SKILL.md y las referencias relevantes desde un agente de código. Las guías quedan fuera del lint y de TypeScript de la aplicación.

## Integración gradual

- Primera pasada: portada sin rótulos repetidos ni numeración decorativa; estado de catálogo vacío con Hairline `Query` y React Bits `SpotlightCard` con intensidad discreta, sin movimiento autónomo ni animación con preferencia de movimiento reducido. El componente mantiene los mensajes y la acción existente.
- Astryx: CLI, guía específica del proyecto, tema neutral generado y paquetes listos. El botón de búsqueda de la portada utiliza Astryx y carga sus estilos de componente bajo un tema local, sin importar el reset global. Así se mantienen los estilos de los formularios y sitios hijos.
- Segunda pasada: diseño editorial en portada, Valeibol y Polideportivo San Sebastián, con colores diferenciados, búsqueda adaptable, fotografías y paneles menos recargados. La imagen deportiva de la portada fue generada para ilustrar el concepto, no representa un local real; lleva su rótulo correspondiente.
- Respetar marcas/paletas independientes de los complejos; no cambiar disponibilidad, precios, permisos ni flujos de reservas por motivos visuales. Priorizar tiempos de carga móvil, accesibilidad y funcionalidad antes de efectos.
- Para cambios nuevos, seleccionar componentes con `npx astryx search <consulta>` y `npx astryx component <nombre>`, revisar la guía Hallmark/Unslop y validar `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. No ejecutar scripts externos de las guías sin revisar su contenido y confirmar que la operación tiene sentido para el proyecto.

Los recursos se conservan con las licencias originales. React Bits se usa como parte de esta aplicación, no para redistribuir una biblioteca independiente; el componente se adaptó mínimamente al ciclo de efectos de React 19.
