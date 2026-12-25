/* What the components say, in English and in Spanish: a page only gets the words of what's on it. */
import type { Both } from "../messages.js";

export const actions: Both = ["Actions", "Acciones"];
export const after: Both = ["After", "Después"];
export const appearance: Both = ["Appearance", "Apariencia"];
export const back: Both = ["Back", "Volver"];
export const before: Both = ["Before", "Antes"];
export const breadcrumbs: Both = ["Breadcrumbs", "Ruta"];
export const brightness: Both = ["Brightness", "Brillo"];
export const cancel: Both = ["Cancel", "Cancelar"];
export const carousel: Both = ["carousel", "carrusel"];
export const changeHeight: Both = ["Change height", "Cambiar altura"];
export const choose: Both = ["Choose…", "Elegir…"];
export const chooseFirst: Both = ["Choose the first day", "Elige el primer día"];
export const chooseLast: Both = ["Now the last one", "Ahora el último"];
export const chooseMonth: Both = ["choose a month", "elegir un mes"];
export const chooseYear: Both = ["choose a year", "elegir un año"];
export const clear: Both = ["Clear", "Borrar"];
export const clearFilters: Both = ["Clear filters", "Quitar filtros"];
export const clearSelection: Both = ["Clear the selection", "Quitar la selección"];
export const close: Both = ["Close", "Cerrar"];
export const collapseSidebar: Both = ["Hide menu", "Ocultar menú"];
export const color: Both = ["Colour", "Color"];
export const colorCode: Both = ["Colour code", "Código del color"];
export const colorKind: Both<(kind: number) => string> = [(kind) => `Colour ${kind}`, (kind) => `Color ${kind}`];
export const comment: Both = ["Write a comment…", "Escribe un comentario…"];
export const copied: Both = ["Copied", "Copiado"];
export const copy: Both = ["Copy", "Copiar"];
export const create: Both<(name: string) => string> = [(name) => `Create “${name}”`, (name) => `Crear «${name}»`];
export const dark: Both = ["Dark", "Oscuro"];
export const dateClosed: Both = ["That day can't be chosen", "Ese día no se puede elegir"];
export const dateFrom: Both<(date: string) => string> = [(date) => `Choose ${date} or later`, (date) => `Elige ${date} o después`];
export const dateLetters: Both = ["dmy", "dma"];
export const dateUntil: Both<(date: string) => string> = [(date) => `Choose ${date} or earlier`, (date) => `Elige ${date} o antes`];
export const dayCount: Both<(count: number) => string> = [(count) => (count === 1 ? "1 day" : `${count} days`), (count) => (count === 1 ? "1 día" : `${count} días`)];
export const decrease: Both = ["Decrease", "Reducir"];
export const details: Both = ["More information", "Más información"];
export const dropFile: Both = ["Drop a file here, or choose it", "Suelta un archivo aquí o elígelo"];
export const dropFiles: Both = ["Drop files here, or choose them", "Suelta archivos aquí o elígelos"];
export const dropHere: Both = ["Drop to add", "Suelta para añadir"];
export const earlier: Both = ["Earlier", "Antes"];
export const expandSidebar: Both = ["Show menu", "Mostrar menú"];
export const fieldErrors: Both<(count: number) => string> = [
  (count) => (count === 1 ? "Check the marked field" : `Check the ${count} marked fields`),
  (count) => (count === 1 ? "Revisa el campo marcado" : `Revisa los ${count} campos marcados`),
];
export const fieldName: Both<(key: string) => string> = [
  (key) => ({ length: "Length", source: "Price", width: "Deviations", anchor: "Begins each", fast: "Fast", slow: "Slow", long: "Long", shift: "Drawn ahead", rows: "Rows", above: "Upper level", below: "Lower level", signal: "Signal", smooth: "Smoothing", close: "Close", open: "Open", high: "High", low: "Low", hl2: "Middle of high and low", hlc3: "High, low and close", ohlc4: "All four", day: "Day", week: "Week", month: "Month" } as Record<string, string>)[key] ?? key,
  (key) => ({ length: "Periodo", source: "Precio", width: "Desviaciones", anchor: "Empieza cada", fast: "Rápida", slow: "Lenta", long: "Larga", shift: "Adelantada", rows: "Filas", above: "Nivel superior", below: "Nivel inferior", signal: "Señal", smooth: "Suavizado", close: "Cierre", open: "Apertura", high: "Máximo", low: "Mínimo", hl2: "Mitad de máximo y mínimo", hlc3: "Máximo, mínimo y cierre", ohlc4: "Los cuatro", day: "Día", week: "Semana", month: "Mes" } as Record<string, string>)[key] ?? key,
];
export const fileTooLarge: Both<(name: string, limit: string) => string> = [(name, limit) => `${name} is over ${limit}`, (name, limit) => `${name} supera ${limit}`];
export const fileWrongType: Both<(name: string) => string> = [(name) => `${name} isn’t a type we accept`, (name) => `${name} no es un tipo aceptado`];
export const from: Both = ["from", "desde"];
export const hideIt: Both<(name: string) => string> = [(name) => `Hide ${name}`, (name) => `Ocultar ${name}`];
export const hidePassword: Both = ["Hide the password", "Ocultar la contraseña"];
export const holdHow: Both = ["Press and hold", "Mantén pulsado"];
export const hue: Both = ["Hue", "Tono"];
export const increase: Both = ["Increase", "Aumentar"];
export const invalidAmount: Both = ["Enter an amount, like 1,250.50", "Escribe un importe, como 1.250,50"];
export const invalidDate: Both = ["Enter a real date", "Escribe una fecha real"];
export const invalidEmail: Both = ["Enter an address like name@example.com", "Escribe una dirección como nombre@ejemplo.com"];
export const itemCount: Both<(count: number) => string> = [
  (count) => (count === 1 ? "1 item" : `${count} items`),
  (count) => (count === 1 ? "1 elemento" : `${count} elementos`),
];
export const later: Both = ["Later", "Después"];
export const letGoHere: Both = ["Drop here", "Suelta aquí"];
export const light: Both = ["Light", "Claro"];
export const loadFailed: Both = ["Couldn’t load this", "No se pudo cargar"];
export const loading: Both = ["Loading…", "Cargando…"];
export const main: Both = ["Main", "Principal"];
export const more: Both = ["More", "Más"];
export const moreItems: Both<(count: number) => string> = [(count) => `${count} more`, (count) => `${count} más`];
export const moveBack: Both = ["Previous column", "Columna anterior"];
export const moved: Both<(item: string, column: string) => string> = [(item, column) => `${item} moved to ${column}`, (item, column) => `${item} pasó a ${column}`];
export const moveDown: Both<(name: string) => string> = [(name) => `Move ${name} down`, (name) => `Bajar ${name}`];
export const moveForward: Both = ["Next column", "Columna siguiente"];
export const moveTo: Both = ["Move to", "Mover a"];
export const moveUp: Both<(name: string) => string> = [(name) => `Move ${name} up`, (name) => `Subir ${name}`];
export const next: Both = ["Next", "Siguiente"];
export const nextMonth: Both = ["Next month", "Mes siguiente"];
export const nextPage: Both = ["Next page", "Página siguiente"];
export const noResults: Both = ["No matches", "Sin resultados"];
export const notShown: Both<(name: string) => string> = [(name) => `${name}, not shown`, (name) => `${name}, sin mostrar`];
export const notifications: Both = ["Notifications", "Notificaciones"];
export const onThisPage: Both = ["On this page", "En esta página"];
export const opacity: Both = ["Opacity", "Opacidad"];
export const openDate: Both = ["Open calendar", "Abrir calendario"];
export const optional: Both = ["optional", "opcional"];
export const page: Both<(page: number, pages: number) => string> = [(page, pages) => `Page ${page} of ${pages}`, (page, pages) => `Página ${page} de ${pages}`];
export const pagination: Both = ["Pages", "Páginas"];
export const pickColor: Both = ["Pick a colour from the screen", "Tomar un color de la pantalla"];
/** Things put in order by hand, each step said aloud. */
export const pickedUp: Both<(name: string, place: number, total: number) => string> = [
  (name, place, total) => `${name} picked up. Place ${place} of ${total}`,
  (name, place, total) => `${name}, en la mano. Puesto ${place} de ${total}`,
];
export const placeNow: Both<(place: number, total: number) => string> = [(place, total) => `Place ${place} of ${total}`, (place, total) => `Puesto ${place} de ${total}`];
export const pressAgain: Both = ["Press again to confirm", "Pulsa otra vez para confirmar"];
export const previous: Both = ["Previous", "Anterior"];
export const previousMonth: Both = ["Previous month", "Mes anterior"];
export const previousPage: Both = ["Previous page", "Página anterior"];
export const progress: Both<(done: number, total: number) => string> = [(done, total) => `${done} of ${total}`, (done, total) => `${done} de ${total}`];
export const putBack: Both<(name: string) => string> = [(name) => `${name} put back`, (name) => `${name} ha vuelto a su sitio`];
export const putDown: Both<(name: string, place: number, total: number) => string> = [
  (name, place, total) => `${name} put down. Place ${place} of ${total}`,
  (name, place, total) => `${name}, en su nuevo sitio. Puesto ${place} de ${total}`,
];
export const rangeBackwards: Both = ["The end comes before the start", "El final va antes que el principio"];
export const remove: Both<(name: string) => string> = [(name) => `Remove ${name}`, (name) => `Quitar ${name}`];
export const reorder: Both<(name: string) => string> = [(name) => `Move ${name}`, (name) => `Mover ${name}`];
export const reorderKeys: Both = [
  "Space picks it up and puts it down, the arrows move it, Escape puts it back",
  "Espacio lo coge y lo suelta, las flechas lo mueven, Escape lo devuelve a su sitio",
];
export const required: Both = ["This one is needed", "Hace falta este dato"];
export const resize: Both = ["Resize", "Cambiar el tamaño"];
export const retry: Both = ["Try again", "Reintentar"];
export const reverseOrder: Both = ["Reverse the order", "Invertir el orden"];
export const saturation: Both = ["Saturation", "Saturación"];
export const save: Both = ["Save", "Guardar"];
export const search: Both = ["Search", "Buscar"];
export const selectAll: Both = ["Select all", "Seleccionar todo"];
export const selected: Both<(count: number) => string> = [(count) => `${count} selected`, (count) => (count === 1 ? "1 seleccionado" : `${count} seleccionados`)];
export const send: Both = ["Send", "Enviar"];
export const showing: Both<(from: number, to: number, total: number) => string> = [
  (from, to, total) => `${from}–${to} of ${total}`,
  (from, to, total) => `${from}–${to} de ${total}`,
];
export const showIt: Both<(name: string) => string> = [(name) => `Show ${name}`, (name) => `Mostrar ${name}`];
export const showPassword: Both = ["Show the password", "Mostrar la contraseña"];
export const skipToContent: Both = ["Skip to content", "Saltar al contenido"];
export const slide: Both = ["slide", "diapositiva"];
export const sort: Both<(column: string) => string> = [(column) => `Sort by ${column}`, (column) => `Ordenar por ${column}`];
export const sortRows: Both = ["Sort", "Ordenar"];
export const stepDone: Both = ["Done", "Hecho"];
export const system: Both = ["System", "Sistema"];
export const to: Both = ["to", "hasta"];
export const today: Both = ["Today", "Hoy"];
export const tryAnother: Both = ["Try another word.", "Prueba con otra palabra."];
