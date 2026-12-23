/** Every word the components say themselves. Everything else is yours to pass in. */
export type Messages = {
  actions: string;
  back: string;
  breadcrumbs: string;
  cancel: string;
  choose: string;
  clear: string;
  clearFilters: string;
  close: string;
  collapseSidebar: string;
  comment: string;
  confirm: string;
  copied: string;
  copy: string;
  create: (name: string) => string;
  dark: string;
  dayOf: string;
  decrease: string;
  details: string;
  dropFiles: string;
  dropHere: string;
  expandSidebar: string;
  fieldErrors: (count: number) => string;
  from: string;
  letGoHere: string;
  fileTooLarge: (name: string, limit: string) => string;
  fileWrongType: (name: string) => string;
  increase: string;
  invalidAmount: string;
  invalidDate: string;
  invalidEmail: string;
  itemCount: (count: number) => string;
  light: string;
  loading: string;
  loadFailed: string;
  main: string;
  moreItems: (count: number) => string;
  moveTo: string;
  moveBack: string;
  moveForward: string;
  moved: (item: string, column: string) => string;
  nextMonth: string;
  nextPage: string;
  noResults: string;
  notifications: string;
  openDate: string;
  optional: string;
  page: (page: number, pages: number) => string;
  pagination: string;
  previousMonth: string;
  previousPage: string;
  progress: (done: number, total: number) => string;
  remove: (name: string) => string;
  required: string;
  retry: string;
  save: string;
  saving: string;
  search: string;
  selected: (count: number) => string;
  send: string;
  showing: (from: number, to: number, total: number) => string;
  skipToContent: string;
  sort: (column: string) => string;
  stepDone: string;
  system: string;
  to: string;
  today: string;
  tryAnother: string;
  typeToSearch: string;
  appearance: string;
};

export const en: Messages = {
  actions: "Actions",
  back: "Back",
  breadcrumbs: "Breadcrumbs",
  cancel: "Cancel",
  choose: "Choose…",
  clear: "Clear",
  clearFilters: "Clear filters",
  close: "Close",
  collapseSidebar: "Hide menu",
  comment: "Write a comment…",
  confirm: "Confirm",
  copied: "Copied",
  copy: "Copy",
  create: (name) => `Create “${name}”`,
  dark: "Dark",
  dayOf: "Go to today",
  decrease: "Decrease",
  details: "More information",
  dropFiles: "Drop files here, or choose them",
  dropHere: "Drop to add",
  expandSidebar: "Show menu",
  fieldErrors: (count) => (count === 1 ? "Check the marked field" : `Check the ${count} marked fields`),
  from: "from",
  letGoHere: "Drop here",
  fileTooLarge: (name, limit) => `${name} is over ${limit}`,
  fileWrongType: (name) => `${name} isn’t a type we accept`,
  increase: "Increase",
  invalidAmount: "Enter an amount, like 1,250.50",
  invalidDate: "Enter a real date",
  invalidEmail: "Enter an address like name@example.com",
  itemCount: (count) => (count === 1 ? "1 item" : `${count} items`),
  light: "Light",
  loading: "Loading…",
  loadFailed: "Couldn’t load this",
  main: "Main",
  moreItems: (count) => `${count} more`,
  moveTo: "Move to",
  moveBack: "Previous column",
  moveForward: "Next column",
  moved: (item, column) => `${item} moved to ${column}`,
  nextMonth: "Next month",
  nextPage: "Next page",
  noResults: "No matches",
  notifications: "Notifications",
  openDate: "Open calendar",
  optional: "optional",
  page: (page, pages) => `Page ${page} of ${pages}`,
  pagination: "Pages",
  previousMonth: "Previous month",
  previousPage: "Previous page",
  progress: (done, total) => `${done} of ${total}`,
  remove: (name) => `Remove ${name}`,
  required: "This one is needed",
  retry: "Try again",
  save: "Save",
  saving: "Saving…",
  search: "Search",
  selected: (count) => `${count} selected`,
  send: "Send",
  showing: (from, to, total) => `${from}–${to} of ${total}`,
  skipToContent: "Skip to content",
  sort: (column) => `Sort by ${column}`,
  stepDone: "Done",
  system: "System",
  to: "to",
  today: "Today",
  tryAnother: "Try another word.",
  typeToSearch: "Type to search",
  appearance: "Appearance",
};

export const es: Messages = {
  actions: "Acciones",
  back: "Volver",
  breadcrumbs: "Ruta",
  cancel: "Cancelar",
  choose: "Elegir…",
  clear: "Borrar",
  clearFilters: "Quitar filtros",
  close: "Cerrar",
  collapseSidebar: "Ocultar menú",
  comment: "Escribe un comentario…",
  confirm: "Confirmar",
  copied: "Copiado",
  copy: "Copiar",
  create: (name) => `Crear «${name}»`,
  dark: "Oscuro",
  dayOf: "Ir a hoy",
  decrease: "Reducir",
  details: "Más información",
  dropFiles: "Suelta archivos aquí o elígelos",
  dropHere: "Suelta para añadir",
  expandSidebar: "Mostrar menú",
  fieldErrors: (count) => (count === 1 ? "Revisa el campo marcado" : `Revisa los ${count} campos marcados`),
  from: "desde",
  letGoHere: "Suelta aquí",
  fileTooLarge: (name, limit) => `${name} supera ${limit}`,
  fileWrongType: (name) => `${name} no es un tipo aceptado`,
  increase: "Aumentar",
  invalidAmount: "Escribe un importe, como 1.250,50",
  invalidDate: "Escribe una fecha real",
  invalidEmail: "Escribe una dirección como nombre@ejemplo.com",
  itemCount: (count) => (count === 1 ? "1 elemento" : `${count} elementos`),
  light: "Claro",
  loading: "Cargando…",
  loadFailed: "No se pudo cargar",
  main: "Principal",
  moreItems: (count) => `${count} más`,
  moveTo: "Mover a",
  moveBack: "Columna anterior",
  moveForward: "Columna siguiente",
  moved: (item, column) => `${item} pasó a ${column}`,
  nextMonth: "Mes siguiente",
  nextPage: "Página siguiente",
  noResults: "Sin resultados",
  notifications: "Notificaciones",
  openDate: "Abrir calendario",
  optional: "opcional",
  page: (page, pages) => `Página ${page} de ${pages}`,
  pagination: "Páginas",
  previousMonth: "Mes anterior",
  previousPage: "Página anterior",
  progress: (done, total) => `${done} de ${total}`,
  remove: (name) => `Quitar ${name}`,
  required: "Hace falta este dato",
  retry: "Reintentar",
  save: "Guardar",
  saving: "Guardando…",
  search: "Buscar",
  selected: (count) => (count === 1 ? "1 seleccionado" : `${count} seleccionados`),
  send: "Enviar",
  showing: (from, to, total) => `${from}–${to} de ${total}`,
  skipToContent: "Saltar al contenido",
  sort: (column) => `Ordenar por ${column}`,
  stepDone: "Hecho",
  system: "Sistema",
  to: "hasta",
  today: "Hoy",
  tryAnother: "Prueba con otra palabra.",
  typeToSearch: "Escribe para buscar",
  appearance: "Apariencia",
};

export const messagesFor = (locale: string): Messages => (/^es\b/i.test(locale) ? es : en);
