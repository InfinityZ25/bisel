/*
 * What the components say, in English and in Spanish, with the web's own names
 * and words for what both have. A test holds the two together.
 */

/** Something said in both languages: English, then Spanish. */
export type Both<Said = string> = readonly [Said, Said];

export const actions: Both = ["Actions", "Acciones"];
export const back: Both = ["Back", "Volver"];
export const cancel: Both = ["Cancel", "Cancelar"];
export const changeHeight: Both = ["Change height", "Cambiar altura"];
export const choose: Both = ["Choose…", "Elegir…"];
export const clear: Both = ["Clear", "Borrar"];
export const close: Both = ["Close", "Cerrar"];
export const decrease: Both = ["Decrease", "Reducir"];
export const details: Both = ["More information", "Más información"];
export const fieldErrors: Both<(count: number) => string> = [
  (count) => (count === 1 ? "Check the marked field" : `Check the ${count} marked fields`),
  (count) => (count === 1 ? "Revisa el campo marcado" : `Revisa los ${count} campos marcados`),
];
export const guardFell: Both = ["The cover is down again", "La tapa ha vuelto a bajar"];
export const guardOpen: Both = ["The cover is up. Press again to switch", "La tapa está levantada. Pulsa otra vez para accionarlo"];
export const guardShut: Both = ["Under a cover. Press to lift it", "Bajo una tapa. Pulsa para levantarla"];
export const holdHow: Both = ["Press and hold", "Mantén pulsado"];
export const increase: Both = ["Increase", "Aumentar"];
export const invalidEmail: Both = ["Enter an address like name@example.com", "Escribe una dirección como nombre@example.com"];
export const isOpen: Both = ["Open", "Abierto"];
export const isShut: Both = ["Closed", "Cerrado"];
export const loadFailed: Both = ["Couldn’t load this", "No se pudo cargar"];
export const loading: Both = ["Loading…", "Cargando…"];
export const moreItems: Both<(count: number) => string> = [(count) => `${count} more`, (count) => `${count} más`];
export const newOnes: Both<(count: number | string) => string> = [(count) => `${count} new`, (count) => `${count} ${Number(count) === 1 ? "nuevo" : "nuevos"}`];
export const noResults: Both = ["No matches", "Sin resultados"];
export const notifications: Both = ["Notifications", "Notificaciones"];
export const optional: Both = ["optional", "opcional"];
export const pressAgain: Both = ["Press again to confirm", "Pulsa otra vez para confirmar"];
export const remove: Both<(name: string) => string> = [(name) => `Remove ${name}`, (name) => `Quitar ${name}`];
export const required: Both = ["This one is needed", "Hace falta este dato"];
export const save: Both = ["Save", "Guardar"];
export const search: Both = ["Search", "Buscar"];
export const somethingNew: Both = ["something new", "algo nuevo"];
export const stepDone: Both = ["Done", "Hecho"];
export const takeBack: Both = ["Put it back as it was", "Dejarlo como estaba"];
