/* What one panel asks of another without either knowing where the other is. */
function call<Given extends unknown[]>() {
  const heard = new Set<(...given: Given) => void>();
  return Object.assign((...given: Given) => heard.forEach((listener) => listener(...given)), {
    listen(listener: (...given: Given) => void) {
      heard.add(listener);
      return () => void heard.delete(listener);
    },
  });
}
/** The chart that has the keys shows what was between two moments. */
export const showStretch = call<[from: number, to: number]>();
/** Where a hand reads one of them: a moment, and a price if there's one. The charts and the picture of its orders have one hairline between them. */
export const readAt = call<[from: "chart" | "depth", code: string, moment: number | null, price: number | null]>();
/** The ticket has the hand: its quantity is to be typed. */
export const askTicket = call<[]>();
