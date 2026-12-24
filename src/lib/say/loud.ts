/* The same, for what's on the loud side. */
import type { Both } from "../messages.js";

export const cannotPlay: Both<(card: string, place: string | null) => string> = [
  (card, place) => (place ? `${card} can't go on ${place}` : `${card} can't be played now`),
  (card, place) => (place ? `${card} no va en ${place}` : `${card} no se puede jugar ahora`),
];
export const cardsLeft: Both<(count: number) => string> = [
  (count) => (count === 0 ? "None left" : `${count} left`),
  (count) => (count === 0 ? "No queda ninguna" : count === 1 ? "Queda 1" : `Quedan ${count}`),
];
export const chooseWhere: Both = ["Choose where it goes. Escape puts it back", "Elige dónde va. Escape la devuelve a la mano"];
export const comboLost: Both<(count: number) => string> = [(count) => `Lost at ${count}`, (count) => `Se perdió en ${count}`];
export const comboOf: Both<(count: number) => string> = [(count) => `${count} in a row`, (count) => `${count} seguidos`];
export const feelCalm: Both = ["Off, because your device asks for less movement", "Desactivado: tu dispositivo pide menos movimiento"];
export const feelGlow: Both = ["Light", "Luz"];
export const feelNoMotor: Both = ["This device doesn’t vibrate", "Este dispositivo no vibra"];
export const feelOff: Both = ["Off", "No"];
export const feelShake: Both = ["Shake", "Temblor"];
export const feelSound: Both = ["Sound", "Sonido"];
export const feelSparks: Both = ["Sparks", "Chispas"];
export const feelTouch: Both = ["Vibration", "Vibración"];
export const feelTry: Both<(name: string) => string> = [(name) => `Try it: ${name}`, (name) => `Probar: ${name}`];
export const go: Both = ["Go", "¡Ya!"];
export const guardFell: Both = ["The cover is down again", "La tapa ha vuelto a bajar"];
export const guardOpen: Both = ["The cover is up. Press again to switch", "La tapa está levantada. Pulsa otra vez para accionarlo"];
export const guardShut: Both = ["Under a cover. Press to lift it", "Bajo una tapa. Pulsa para levantarla"];
export const keepOpen: Both = ["Keep it open", "Dejarlo abierto"];
export const menuHow: Both = ["Hold, or press Shift F10, for actions", "Mantén pulsado, o pulsa Mayús F10, para ver las acciones"];
export const newOnes: Both<(count: number | string) => string> = [(count) => `${count} new`, (count) => `${count} ${Number(count) === 1 ? "nuevo" : "nuevos"}`];
export const played: Both<(card: string, place: string | null) => string> = [
  (card, place) => (place ? `${card} played on ${place}` : `${card} played`),
  (card, place) => (place ? `${card}, jugada en ${place}` : `${card}, jugada`),
];
export const playOn: Both<(card: string, place: string) => string> = [(card, place) => `Play ${card} on ${place}`, (card, place) => `Jugar ${card} en ${place}`];
export const somethingNew: Both = ["something new", "algo nuevo"];
export const soundOff: Both = ["Turn the sound off", "Quitar el sonido"];
export const soundOn: Both = ["Turn the sound on", "Poner el sonido"];
export const thrown: Both<(name: string, meaning: string) => string> = [(name, meaning) => `${name}: ${meaning}`, (name, meaning) => `${name}: ${meaning}`];
export const timeLeft: Both<(seconds: number) => string> = [
  (seconds) => (seconds % 60 ? `${seconds} ${seconds === 1 ? "second" : "seconds"} left` : `${seconds / 60} ${seconds === 60 ? "minute" : "minutes"} left`),
  (seconds) => (seconds % 60 ? (seconds === 1 ? "Queda 1 segundo" : `Quedan ${seconds} segundos`) : seconds === 60 ? "Queda 1 minuto" : `Quedan ${seconds / 60} minutos`),
];
export const turnOver: Both = ["Turn over", "Dar la vuelta"];
export const undo: Both = ["Undo", "Deshacer"];
