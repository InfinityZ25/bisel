/** Every word the components say themselves. Everything else is yours to pass in. */
export type Messages = {
  actions: string;
  after: string;
  back: string;
  before: string;
  breadcrumbs: string;
  brightness: string;
  cancel: string;
  carousel: string;
  changeHeight: string;
  choose: string;
  chooseFirst: string;
  chooseLast: string;
  chooseMonth: string;
  chooseYear: string;
  clear: string;
  clearFilters: string;
  close: string;
  collapseSidebar: string;
  colorCode: string;
  comment: string;
  confirm: string;
  copied: string;
  copy: string;
  create: (name: string) => string;
  dark: string;
  dayOf: string;
  dayCount: (count: number) => string;
  decrease: string;
  details: string;
  dropFiles: string;
  dropHere: string;
  earlier: string;
  expandSidebar: string;
  fieldErrors: (count: number) => string;
  from: string;
  hidePassword: string;
  holdHow: string;
  letGoHere: string;
  fileTooLarge: (name: string, limit: string) => string;
  fileWrongType: (name: string) => string;
  hue: string;
  increase: string;
  invalidAmount: string;
  invalidDate: string;
  invalidEmail: string;
  itemCount: (count: number) => string;
  later: string;
  light: string;
  loading: string;
  loadFailed: string;
  main: string;
  more: string;
  moreItems: (count: number) => string;
  moveTo: string;
  moveBack: string;
  moveForward: string;
  moved: (item: string, column: string) => string;
  next: string;
  nextMonth: string;
  nextPage: string;
  noResults: string;
  notifications: string;
  openDate: string;
  onThisPage: string;
  opacity: string;
  optional: string;
  page: (page: number, pages: number) => string;
  pagination: string;
  pickColor: string;
  pressAgain: string;
  previous: string;
  previousMonth: string;
  previousPage: string;
  /** Things put in order by hand, each step said aloud. */
  pickedUp: (name: string, place: number, total: number) => string;
  progress: (done: number, total: number) => string;
  putBack: (name: string) => string;
  putDown: (name: string, place: number, total: number) => string;
  placeNow: (place: number, total: number) => string;
  reorder: (name: string) => string;
  reorderKeys: string;
  rangeBackwards: string;
  remove: (name: string) => string;
  required: string;
  resize: string;
  retry: string;
  saturation: string;
  save: string;
  saving: string;
  search: string;
  selected: (count: number) => string;
  selectAll: string;
  clearSelection: string;
  send: string;
  showPassword: string;
  showing: (from: number, to: number, total: number) => string;
  skipToContent: string;
  slide: string;
  sort: (column: string) => string;
  stepDone: string;
  system: string;
  to: string;
  today: string;
  tryAnother: string;
  typeToSearch: string;
  appearance: string;
};

export * as en from "./en.js";

export const es: Messages = {
  actions: "Acciones",
  after: "Después",
  back: "Volver",
  before: "Antes",
  breadcrumbs: "Ruta",
  brightness: "Brillo",
  cancel: "Cancelar",
  carousel: "carrusel",
  choose: "Elegir…",
  chooseFirst: "Elige el primer día",
  chooseLast: "Ahora el último",
  chooseMonth: "elegir un mes",
  chooseYear: "elegir un año",
  clear: "Borrar",
  clearFilters: "Quitar filtros",
  close: "Cerrar",
  collapseSidebar: "Ocultar menú",
  colorCode: "Código del color",
  comment: "Escribe un comentario…",
  confirm: "Confirmar",
  copied: "Copiado",
  copy: "Copiar",
  create: (name) => `Crear «${name}»`,
  dark: "Oscuro",
  dayOf: "Ir a hoy",
  dayCount: (count) => (count === 1 ? "1 día" : `${count} días`),
  decrease: "Reducir",
  details: "Más información",
  dropFiles: "Suelta archivos aquí o elígelos",
  dropHere: "Suelta para añadir",
  earlier: "Antes",
  expandSidebar: "Mostrar menú",
  fieldErrors: (count) => (count === 1 ? "Revisa el campo marcado" : `Revisa los ${count} campos marcados`),
  from: "desde",
  hidePassword: "Ocultar la contraseña",
  holdHow: "Mantén pulsado",
  letGoHere: "Suelta aquí",
  fileTooLarge: (name, limit) => `${name} supera ${limit}`,
  fileWrongType: (name) => `${name} no es un tipo aceptado`,
  hue: "Tono",
  increase: "Aumentar",
  invalidAmount: "Escribe un importe, como 1.250,50",
  invalidDate: "Escribe una fecha real",
  invalidEmail: "Escribe una dirección como nombre@ejemplo.com",
  itemCount: (count) => (count === 1 ? "1 elemento" : `${count} elementos`),
  later: "Después",
  light: "Claro",
  loading: "Cargando…",
  loadFailed: "No se pudo cargar",
  main: "Principal",
  more: "Más",
  moreItems: (count) => `${count} más`,
  moveTo: "Mover a",
  moveBack: "Columna anterior",
  moveForward: "Columna siguiente",
  moved: (item, column) => `${item} pasó a ${column}`,
  next: "Siguiente",
  nextMonth: "Mes siguiente",
  nextPage: "Página siguiente",
  noResults: "Sin resultados",
  notifications: "Notificaciones",
  openDate: "Abrir calendario",
  onThisPage: "En esta página",
  opacity: "Opacidad",
  optional: "opcional",
  page: (page, pages) => `Página ${page} de ${pages}`,
  pagination: "Páginas",
  pickColor: "Tomar un color de la pantalla",
  pressAgain: "Pulsa otra vez para confirmar",
  previous: "Anterior",
  previousMonth: "Mes anterior",
  previousPage: "Página anterior",
  pickedUp: (name, place, total) => `${name}, en la mano. Puesto ${place} de ${total}`,
  progress: (done, total) => `${done} de ${total}`,
  putBack: (name) => `${name} ha vuelto a su sitio`,
  putDown: (name, place, total) => `${name}, en su nuevo sitio. Puesto ${place} de ${total}`,
  placeNow: (place, total) => `Puesto ${place} de ${total}`,
  reorder: (name) => `Mover ${name}`,
  reorderKeys: "Espacio lo coge y lo suelta, las flechas lo mueven, Escape lo devuelve a su sitio",
  rangeBackwards: "El final va antes que el principio",
  remove: (name) => `Quitar ${name}`,
  required: "Hace falta este dato",
  changeHeight: "Cambiar altura",
  resize: "Cambiar el tamaño",
  retry: "Reintentar",
  saturation: "Saturación",
  save: "Guardar",
  saving: "Guardando…",
  search: "Buscar",
  selected: (count) => (count === 1 ? "1 seleccionado" : `${count} seleccionados`),
  selectAll: "Seleccionar todo",
  clearSelection: "Quitar la selección",
  send: "Enviar",
  showPassword: "Mostrar la contraseña",
  showing: (from, to, total) => `${from}–${to} de ${total}`,
  skipToContent: "Saltar al contenido",
  slide: "diapositiva",
  sort: (column) => `Ordenar por ${column}`,
  stepDone: "Hecho",
  system: "Sistema",
  to: "hasta",
  today: "Hoy",
  tryAnother: "Prueba con otra palabra.",
  typeToSearch: "Escribe para buscar",
  appearance: "Apariencia",
};

