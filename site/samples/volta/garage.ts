/* The one car there is. Kept for the next visit, and shared between two windows of this browser: lock it on the phone, and it's locked on the glass. */
import { useSyncExternalStore } from "react";

import { fresh, readCar, writeCar, type Car } from "./model/car.js";

const KEY = "bisel-volta";
let car = fresh;
let read = false;
let borrowed = false;
let saving: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

export function getCar(): Car {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      car = readCar(localStorage.getItem(KEY));
    } catch {
      // Nothing can be kept here. It's a new car every time.
    }
    addEventListener("storage", (event) => {
      if (event.key !== KEY || borrowed) return;
      car = readCar(event.newValue);
      tell();
    });
    addEventListener("pagehide", save);
  }
  return car;
}
/** Another car for as long as this visit lasts: the one that's kept stays as it is. */
export function borrow(part: Partial<Car>) {
  getCar();
  borrowed = true;
  car = { ...fresh, met: true, ...part };
  tell();
}
export function save() {
  clearTimeout(saving);
  saving = undefined;
  if (borrowed) return;
  try {
    localStorage.setItem(KEY, writeCar(car));
  } catch {
    // It holds for this visit.
  }
}
/** Changes some of it. What's written down follows a moment later, once. */
export function setCar(part: Partial<Car> | ((car: Car) => Partial<Car>)) {
  car = { ...getCar(), ...(typeof part === "function" ? part(getCar()) : part) };
  saving ??= setTimeout(save, 400);
  tell();
}
export const onCar = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useCar = (): Car => useSyncExternalStore(onCar, getCar, () => fresh);
