# Reglas Obligatorias de Interfaz y Diseño — SISTEMA LOA V4

Este documento define las reglas **obligatorias** que debe cumplir **cualquier nuevo módulo, vista, formulario, tabla o componente** que se implemente en **SISTEMA LOA V4**.

---

## 1. Stack Oficial
- **Frontend:** React 19 + TypeScript + Vite + **Tailwind CSS v4** + **HeroUI v3** (`@heroui/react`, `@heroui/styles`) + **Framer Motion** (`<MotionConfig>` global) + **Lucide React**.
- **Backend:** Node.js + Express 5 + TypeScript + Zod + JWT en cookie `HttpOnly` (`loa_token`).
- **Base de Datos:** PostgreSQL 16 + **Prisma ORM**.
- **Aislamiento Multi-Tenant:** obligatorio cumplir además [.agent/rules/multi-tenant.md](multi-tenant.md) en toda tabla y endpoint.
- **Producción:** Express sirve `client/dist` desde el mismo proceso Node (`npm run build` + `npm start`).

---

## 2. Estructura de Layout y Navegación
1. **Sin cabecera (`<header>`) superior** en el área principal de contenido.
2. **Sin título (`<h1>`) ni descripción de módulo** dentro de cada vista; ir directo al contenido operativo.
3. **Ancho amplio:** contenedor principal con `w-full max-w-[1680px] mx-auto`.
4. **Desktop:** Sidebar flotante con bordes redondeados (`--loa-radius` + `rounded-[22px]`), **sin** columna delgada de íconos a la izquierda.
5. **Móvil (`< lg`):**
   - **Prohibido** botón hamburguesa (`≡`) en la parte superior. El contenido inicia arriba limpio (`pt-4`).
   - Navegación inferior fija tipo **cápsula flotante** (`rounded-full`) + **cápsula circular `+`** a la derecha que abre el off-canvas lateral.
   - **Límite en navbar móvil:** la cápsula inferior solo muestra **4 íconos** principales (filtrados por permisos RBAC, `.slice(0, 4)`). El **sidebar** (desktop y off-canvas móvil) muestra **siempre todos los menús completos** autorizados para el usuario.
   - El off-canvas móvil **siempre** debe tener fondo sólido (`bg-[var(--loa-surface)]`) y **sin `overflow-hidden`** en el wrapper cuando contenga popovers.
   - Las barras de pestañas en móvil deben ir en **una sola fila horizontal deslizable** (`flex-nowrap overflow-x-auto no-scrollbar`) y `lg:flex-wrap` en escritorio.
6. **Barras de acción *Guardar cambios*:**
   - En móvil: **inline** al final del formulario (nunca `sticky` flotando sobre inputs ni tapando el navbar inferior).
   - En escritorio: `lg:sticky lg:bottom-3` con **fondo sólido limpio** (`bg-[var(--loa-surface)]`, borde fino y sombra sutil; nunca sobre franjas grises).

---

## 3. Componentes Globales Obligatorios
**PROHIBIDO** usar controles nativos del navegador (`<select>`, `<input type="date">`, `<input type="time">`, `<input type="color">`, `alert()`, `confirm()`). Usar siempre los componentes globales:

| Necesidad | Componente / Helper obligatorio | Ubicación |
| :--- | :--- | :--- |
| Selectores / desplegables | `<CustomSelect />` (`createPortal` + auto-flip) | `client/src/components/CustomSelect.tsx` |
| Fechas / calendarios | `<DatePicker />` (6 estilos globales) | `client/src/components/DatePicker.tsx` |
| Hora / reloj | `<TimePicker />` (`createPortal` + atajos) | `client/src/components/TimePicker.tsx` |
| Color picker | `<ColorPicker />` (Material Design 3 + sheet móvil) | `client/src/components/ColorPicker.tsx` |
| Switcher de tema | `<ThemeSwitcher />` (4 estilos, `w-full`) | `client/src/components/ThemeSwitcher.tsx` |
| Notificaciones / avisos | `showToast(msg, kind)` (6 estilos + 6 posiciones) | `client/src/context/DesignContext.tsx` |
| Confirmaciones destructivas | `confirmAction({ ... })` (6 estilos + 3 posiciones) | `client/src/context/DesignContext.tsx` |
| Botones principales | `getButtonClasses()` (6 estilos globales) | `client/src/context/DesignContext.tsx` |
| Badges / estados | `getBadgeClasses(tone)` (4 estilos globales) | `client/src/context/DesignContext.tsx` |
| Checkboxes | `<GlobalCheckbox />` (4 estilos globales) | `client/src/components/GlobalCheckbox.tsx` |
| Barra de selección en tablas | `<TableSelectionBar />` (sticky: Seleccionar todo, Editar, Eliminar) | `client/src/components/TableSelectionBar.tsx` |
| Cards colapsables en móvil | `<MobileCollapsibleCard />` (para todos los estilos de tabla) | `client/src/components/MobileCollapsibleCard.tsx` |
| Grilla responsive de cards | `getCardGridClass()` (columnas PC / Tablet / Móvil) | `client/src/context/DesignContext.tsx` |

> **Regla móvil para Toasts:** en pantallas `< lg`, las posiciones inferiores siempre deben respetar `bottom-24` para no tapar el navbar de cápsula flotante.

---

## 4. Tokens CSS y Personalización Global (`designConfig`)
Todo diseño nuevo **debe** usar variables CSS y respetar la configuración guardada por tenant en `WorkspaceSettings.designConfig`:

- **Colores independientes para Modo Claro y Modo Oscuro:**
  - `--loa-bg` (fondo general)
  - `--loa-surface` (fondo de cards, sidebar y popovers)
  - `--loa-border` + `--loa-card-border-style` (color y estilo de borde: `solid`, `dashed`, `dotted`, `none`)
  - `--loa-text`, `--loa-text-secondary`, `--loa-text-muted`
  - `--loa-btn-bg`, `--loa-btn-text`
  - `--loa-accent`, `--loa-accent-soft`, `--loa-accent-text`
- **Tipografía y escala:** `--loa-font`, `--loa-font-size` (`13px`–`16px`).
- **Forma y densidad:** `--loa-radius` (`sharp`/`soft`/`rounded`/`pill`), `--loa-avatar-radius` (clase `.loa-avatar`), `data-input-style` (`sleek`/`filled`/`underline`/`pill`), `data-density` (`compact`/`standard`/`spacious`).
- **Estilos globales configurables:**
  - Botones (**6**): `solid`, `soft`, `outline`, `ghost`, `pill`, `elevated`
  - Sidebar (**6**): `floating`, `classic`, `compact`, `bordered`, `tinted`, `minimal`
  - Modales (**6** + 3 posiciones): `minimal`, `glass`, `bordered`, `centered-icon`, `split`, `dark-card`
  - Toasts (**6** + 6 posiciones): `minimal`, `pill`, `glass`, `accent-bar`, `dark-solid`, `soft-card`
  - Tablas (**6**): `sleek`, `striped`, `bordered`, `floating`, `compact`, `cards`
  - Calendarios (**6**): `minimal`, `pill`, `grid-border`, `dark-header`, `soft-accent`, `compact`
  - Chat (**6**): `ios`, `whatsapp`, `modern-saas`, `telegram`, `messenger`, `workspace` (mostrados en cards con vista previa)
  - Selectores (**4**): `sleek`, `filled`, `pill`, `minimal`
  - Switcher de tema (**4**): `segmented`, `icons`, `toggle`, `dropdown`
  - Pestañas (**4**): `pill`, `underline`, `bordered`, `minimal`
  - Badges (**4**): `soft`, `solid`, `outline`, `dot`
  - Avatares (**3**): `circle`, `squircle`, `square`
  - Animaciones (**3**): `spring`, `fast`, `none`
  - Checkboxes (**4**): `check`, `round`, `switch`, `soft`
  - Cards (**4**): `default`, `flat`, `elevated`, `glass`
  - Columnas de cards: PC (`2`/`3`/`4`), Tablet (`1`/`2`/`3`), Móvil (`1`/`2`)

---

## 5. Reglas de Tablas, Formularios e Identidad
1. **Tablas (Reglas Globales):**
   - El **buscador AJAX** (con debounce y spinner) y el botón principal (**`+ Crear ...`**) deben ir **dentro de la barra superior interna del card de la tabla**.
   - **En móvil (`< md`):**
     - **Toolbar:** buscador arriba a ancho completo (`w-full`) y debajo, en **una sola línea horizontal**, el dropdown de filtro (`<CustomSelect />`) y el botón principal (`shrink-0 whitespace-nowrap`).
     - **`<CustomSelect />` en móvil** se abre como **popup centrado con fondo blur (`backdrop-blur-md`)** y búsqueda instantánea/AJAX.
     - **Todos los estilos de tabla** (`sleek`, `striped`, `bordered`, `floating`, `compact`, `cards`) se renderizan en móvil como **`<MobileCollapsibleCard />`** (card colapsable), sin scroll horizontal.
     - En cards con badge de código (ej. `ACT-0001`), el badge va arriba y el **nombre completo** debajo sin recortarse (`break-words`).
   - **Selección rápida global (obligatoria en todas las tablas):**
     - Cada fila, card de escritorio y card colapsable móvil incluye un **`<GlobalCheckbox />`** para selección rápida (y el encabezado `<thead>` incluye checkbox de **Seleccionar todo**).
     - Al seleccionar 1 o más elementos, aparece la barra fija/sticky **`<TableSelectionBar />`** arriba de la tabla con: **contador**, **Seleccionar todo / Deseleccionar**, **Editar** (cuando hay 1 seleccionado), **Eliminar** (individual o masivo con `confirmAction(...)`) y botón **Limpiar** (`X`).
   - Toda tabla debe respetar el estilo global `design.tableStyle` (incluyendo modo `cards` y `floating`) en escritorio.
   - Acciones estándar por fila: **Editar** (`Pencil`) y **Eliminar** (`Trash2`) con `confirmAction(...)`.
2. **Formularios y Modales (Reglas Globales Responsive):**
   - Todos los modales deben usar altura dinámica segura (**`max-h-[92dvh]`** o `h-[92dvh]`) con estructura `flex flex-col overflow-hidden` y cuerpo con scroll interno (`overflow-y-auto min-h-0`) para no cortarse en móvil ni con barras del navegador.
   - Padding compacto en móvil (`p-2.5 sm:p-4` en overlay, `px-4 sm:px-6` en header/footer), títulos con `truncate` y footers apilados en móvil (`flex-col-reverse sm:flex-row`) con botones a ancho completo (`w-full sm:w-auto justify-center`).
   - Campos de acceso/contraseña protegidos contra autorelleno y guardado del navegador (`autoComplete="off"`, `autoComplete="new-password"`, `data-lpignore="true"`, `data-1p-ignore="true"`, `data-form-type="other"`).
   - En móvil, los popovers/pickers anchos deben abrirse como card centrado o usar `createPortal` para no cortarse ni salirse de pantalla.
   - En formularios de varias columnas en móvil, preferir `grid-cols-2` cuando los campos sean cortos.
3. **Subida de imágenes:** usar zonas **Drag & Drop** con vista previa en vivo, overlay hover y botón *Quitar*.
4. **Identidad del tenant:**
   - `document.title` y `<link rel="icon">` se actualizan dinámicamente desde el tenant activo.
   - El card del tenant prioriza `faviconUrl` (respaldo a `logoDarkUrl` / `logoUrl` / iniciales).

---

## 6. Reglas de Seguridad y RBAC
1. **Auth:** basada en **cookie `HttpOnly` (`loa_token`)** con `credentials: 'include'`. No depender de `localStorage` para el token (envolver accesos a `localStorage` en `try/catch`).
2. **RBAC:**
   - Todo endpoint en Express debe estar protegido con `requireAuth` + `requirePermission('modulo.accion')`.
   - En frontend usar `hasPermission('modulo.accion')` para ocultar navegación, pestañas y botones no autorizados.
3. **Secretos:** nunca devolver `apiKey` ni `passwordHash` en texto plano al frontend (enmascarar API Keys en el servidor, ej. `sk_••••1234`).
4. **Build limpio:** mantener code-splitting en `client/vite.config.ts` (`manualChunks`) sin advertencias de bundle > 500 kB.

---

## 7. Checklist antes de dar por terminado un módulo nuevo
- [ ] Sin `<header>` ni `<h1>`/descripción redundante dentro de la vista.
- [ ] Usa `<CustomSelect />`, `<DatePicker />`, `<TimePicker />`, `<ColorPicker />`, `showToast`, `confirmAction`, `getButtonClasses()` y `getBadgeClasses()`.
- [ ] Usa variables CSS (`--loa-bg`, `--loa-surface`, `--loa-border`, `--loa-text`, `--loa-accent`, `--loa-radius`, `.loa-avatar`).
- [ ] Probado visualmente en **Modo Claro**, **Modo Oscuro** y **Móvil** (con navbar flotante, cards colapsables, toolbar en 2 filas, modales con `dvh` y sin desbordes).
- [ ] Tablas incluyen `<GlobalCheckbox />` por fila + `<TableSelectionBar />` sticky (`Seleccionar todo`, `Editar`, `Eliminar`).
- [ ] Backend protegido con `requireAuth` + `requirePermission(...)` y filtrado por `req.user!.tenantId`.
- [ ] `npm run build` compila servidor y cliente con **0 errores**.
