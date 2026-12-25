/* The same, for the charts with a lot of data in them. */
import type { Both } from "../messages.js";

export const addedUp: Both = ["Added up", "Sumadas"];
export const against: Both<(one: string, other: string) => string> = [(one, other) => `${one} against ${other}`, (one, other) => `${one} frente a ${other}`];
export const allOfIt: Both = ["All of it", "Todo"];
export const allOfThem: Both = ["All", "Todos"];
export const amount: Both = ["Amount", "Cantidad"];
export const andMore: Both<(count: number) => string> = [(count) => `and ${count} more`, (count) => `y ${count} más`];
export const asBefore: Both = ["Back to how it began", "Como estaba al principio"];
export const asLongAs: Both = ["How long", "Cuánto dura"];
export const atlasKeys: Both = [
  "The arrows go to the place beside it, Enter picks it, Home and End go to the most and the least, N goes through the points, plus and minus get closer and further, zero shows all of it",
  "Las flechas van al lugar de al lado, Intro lo elige, Inicio y Fin van al que más y al que menos, N recorre los puntos, más y menos acercan y alejan, cero lo muestra todo",
];
export const average: Both = ["Average", "Media"];
export const barClose: Both = ["Close", "Cierre"];
export const barCount: Both<(count: number) => string> = [
  (count) => (Math.abs(count) === 1 ? `${count} bar` : `${count} bars`),
  (count) => (Math.abs(count) === 1 ? `${count} barra` : `${count} barras`),
];
export const barHigh: Both = ["High", "Máximo"];
export const barLetters: Both = ["O H L C", "A Máx Mín C"];
export const barLow: Both = ["Low", "Mínimo"];
export const barOpen: Both = ["Open", "Apertura"];
export const barWidth: Both = ["How wide a bar is", "Anchura de cada barra"];
export const beneath: Both<(count: string, value: string) => string> = [(count, value) => `${count} under ${value}`, (count, value) => `${count} menos de ${value}`];
export const besideIt: Both = ["Beside it", "Al lado"];
export const beyond: Both<(count: string, value: string) => string> = [(count, value) => `${count} over ${value}`, (count, value) => `${count} más de ${value}`];
export const bySurprise: Both = ["By surprise", "Por sorpresa"];
export const callsIt: Both = ["Calls it", "Quién la llama"];
export const callsMade: Both<(count: string) => string> = [
  (count) => `${count} ${count === "1" ? "call" : "calls"}`,
  (count) => `${count} ${count === "1" ? "llamada" : "llamadas"}`,
];
export const callsThat: Both<(name: string, times: string) => string> = [
  (name, times) => `Calls ${name} ${times === "1" ? "once" : `${times} times`}`,
  (name, times) => `Llama a ${name} ${times === "1" ? "una vez" : `${times} veces`}`,
];
export const chanceGives: Both<(count: string) => string> = [(count) => `${count} by chance`, (count) => `${count} por azar`];
export const chanceName: Both = ["By chance", "Por azar"];
export const changeSince: Both<(when: string) => string> = [
  (when) => (when ? `Change since ${when}` : "Change from where the view begins"),
  (when) => (when ? `Cambio desde el ${when}` : "Cambio desde donde empieza la vista"),
];
export const chartActions: Both = ["Chart", "Gráfico"];
export const chartKeys: Both = [
  "Left and right read it, up and down go from line to line, plus and minus get closer and further, zero shows all of it",
  "Izquierda y derecha lo leen, arriba y abajo pasan de una línea a otra, más y menos acercan y alejan, cero lo muestra todo",
];
export const chartTools: Both = ["Drawing tools", "Herramientas de dibujo"];
export const closedIt: Both = ["Closed", "Cerrado"];
export const closer: Both = ["Closer", "Acercar"];
export const cloudKeys: Both = [
  "The arrows go from point to point, Shift picks a box, Enter goes into it, plus and minus get closer and further, zero shows all of them",
  "Las flechas van de punto en punto, Mayúsculas elige un recuadro, Intro entra en él, más y menos acercan y alejan, cero los muestra todos",
];
export const comesFrom: Both = ["Comes from", "Viene de"];
export const dashed: Both = ["Dashed", "Discontinua"];
export const delete_: Both = ["Delete", "Borrar"];
export const deleteDrawings: Both = ["Delete everything drawn", "Borrar todo lo dibujado"];
export const dragCells: Both = ["Drag across some of them for their average.", "Arrastra sobre algunas para ver su media."];
export const dragSome: Both = ["Drag across some of them to see what they have in common.", "Arrastra sobre algunos para ver qué tienen en común."];
export const draw: Both = ["Draw", "Dibujar"];
export const drawingAt: Both<(name: string, place: number, total: number) => string> = [
  (name, place, total) => `${name}, ${place} of ${total} drawings`,
  (name, place, total) => `${name}, ${place} de ${total} dibujos`,
];
export const drawingName: Both<(kind: string) => string> = [
  (kind) => ({ point: "Crosshair", line: "Trend line", ray: "Ray", level: "Horizontal line", moment: "Vertical line", channel: "Channel", box: "Rectangle", fib: "Fibonacci", text: "Text", ruler: "Ruler" } as Record<string, string>)[kind] ?? kind,
  (kind) => ({ point: "Cruz", line: "Línea de tendencia", ray: "Rayo", level: "Línea horizontal", moment: "Línea vertical", channel: "Canal", box: "Rectángulo", fib: "Fibonacci", text: "Texto", ruler: "Regla" } as Record<string, string>)[kind] ?? kind,
];
export const drawnAlike: Both = ["All alike", "Todos iguales"];
export const drawnAs: Both = ["Drawn as", "Dibujado como"];
export const drawnBars: Both = ["Bars", "Barras"];
export const drawnBoxes: Both = ["Boxes", "Cajas"];
export const drawnCurves: Both = ["Curves", "Curvas"];
export const drawnLook: Both = ["How prices are drawn", "Cómo se dibujan los precios"];
export const drawnTrue: Both = ["As they are", "Como son"];
export const duplicate: Both = ["Duplicate", "Duplicar"];
export const endsHere: Both = ["Goes no further", "No sigue"];
export const endThere: Both<(amount: string) => string> = [(amount) => `${amount} end here`, (amount) => `${amount} no siguen`];
export const everyCall: Both<(share: string) => string> = [(share) => `Everywhere together: ${share}`, (share) => `En todas partes: ${share}`];
export const everyPlace: Both = ["Places", "Sitios"];
export const everyWay: Both = ["Ways", "Caminos"];
export const explains: Both<(share: string) => string> = [(share) => `A straight line explains ${share}`, (share) => `Una recta explica el ${share}`];
export const figures: Both = ["Figures", "Cifras"];
export const fillWindow: Both = ["Fill the window", "Llenar la ventana"];
export const findCall: Both = ["Find a call", "Buscar una llamada"];
export const flameKeys: Both = [
  "Left and right go to the call beside it, up and down to what called it and what it called. Enter shows it across the whole width, plus and minus get closer and further, C shows who calls it, Escape goes back",
  "Izquierda y derecha van a la llamada de al lado, arriba y abajo a quien la llamó y a lo que llamó. Intro la muestra a todo lo ancho, más y menos acercan y alejan, C enseña quién la llama, Escape vuelve atrás",
];
export const flowHow: Both = ["Point at anything to follow it. Press it to keep it", "Señala cualquier cosa para seguirla. Púlsala para quedarte con ella"];
export const flowKeys: Both = [
  "Right goes from a place to its widest band, up and down through the ones beside it, and right again to where it ends. Left goes back the same way. Enter keeps what you’re on, Space opens a group, and Alt with an arrow moves a place",
  "Derecha va de un sitio a su banda más ancha, arriba y abajo recorren las que tiene al lado, y derecha otra vez va a donde acaba. Izquierda vuelve por el mismo camino. Intro se queda con lo que señalas, Espacio abre un grupo y Alt con una flecha mueve un sitio",
];
export const flowTap: Both = ["Tap anything to follow it. Tap it again to keep it", "Toca cualquier cosa para seguirla. Tócala otra vez para quedarte con ella"];
export const foundCalls: Both<(calls: string, time: string, share: string) => string> = [
  (calls, time, share) => `${calls} ${calls === "1" ? "call" : "calls"}, ${time}, ${share}`,
  (calls, time, share) => `${calls} ${calls === "1" ? "llamada" : "llamadas"}, ${time}, ${share}`,
];
export const fromTo: Both<(from: string, to: string) => string> = [(from, to) => `${from} to ${to}`, (from, to) => `${from} a ${to}`];
export const further: Both = ["Further away", "Alejar"];
export const goesBack: Both = ["Goes back", "Vuelve atrás"];
export const goesTo: Both = ["Goes to", "Va a"];
export const gridKeys: Both = [
  "The arrows go from cell to cell, Shift picks several, Enter picks one, Page Up and Page Down go from group to group when there are any, plus and minus get closer and further, zero shows all of it",
  "Las flechas van de celda en celda, Mayúsculas elige varias, Intro elige una, Re Pág y Av Pág van de grupo en grupo si los hay, más y menos acercan y alejan, cero lo muestra todo",
];
export const groupAt: Both<(number: string) => string> = [(number) => `Group ${number}`, (number) => `Grupo ${number}`];
export const halfAre: Both = ["Half are under", "La mitad, menos de"];
export const halfShort: Both = ["Half", "Mitad"];
export const halfUnder: Both<(value: string) => string> = [(value) => `Half under ${value}`, (value) => `La mitad, menos de ${value}`];
export const heightOf: Both<(name: string) => string> = [(name) => `Height of ${name}`, (name) => `Altura de ${name}`];
export const hideDrawings: Both = ["Hide what’s drawn", "Ocultar lo dibujado"];
export const highest: Both = ["Highest", "Máximo"];
export const idle: Both = ["Idle", "En reposo"];
export const inAll: Both = ["In all", "En total"];
export const inSteps: Both<(count: number) => string> = [(count) => (count === 1 ? "in one step" : `in ${count} steps`), (count) => (count === 1 ? "en un paso" : `en ${count} pasos`)];
export const indicatorCount: Both<(count: number) => string> = [(count) => `${count} indicators`, (count) => `${count} indicadores`];
export const indicatorName: Both<(kind: string) => string> = [
  (kind) => ({ sma: "Simple moving average", ema: "Exponential moving average", wma: "Weighted moving average", bollinger: "Bollinger bands", vwap: "Price by volume, VWAP", ichimoku: "Ichimoku cloud", supertrend: "Supertrend", profile: "Volume profile", volume: "Volume", rsi: "Relative strength, RSI", macd: "MACD", stochastic: "Stochastic", atr: "True range, ATR", obv: "On-balance volume, OBV" } as Record<string, string>)[kind] ?? kind,
  (kind) => ({ sma: "Media móvil simple", ema: "Media móvil exponencial", wma: "Media móvil ponderada", bollinger: "Bandas de Bollinger", vwap: "Precio por volumen, VWAP", ichimoku: "Nube de Ichimoku", supertrend: "Supertrend", profile: "Perfil de volumen", volume: "Volumen", rsi: "Fuerza relativa, RSI", macd: "MACD", stochastic: "Estocástico", atr: "Rango verdadero, ATR", obv: "Volumen en balance, OBV" } as Record<string, string>)[kind] ?? kind,
];
export const indicators: Both = ["Indicators", "Indicadores"];
export const indicatorShort: Both<(kind: string) => string | undefined> = [
  (kind): string | undefined => ({ profile: "Volume profile", volume: "Volume", stochastic: "Stochastic" } as Record<string, string>)[kind],
  (kind) => ({ profile: "Perfil de volumen", volume: "Volumen", stochastic: "Estocástico" } as Record<string, string>)[kind],
];
export const inItself: Both = ["In itself", "En sí misma"];
export const inOrder: Both = ["In order", "En orden"];
export const inSoMany: Both<(some: string, all: string) => string> = [(some, all) => `in ${some} of ${all}`, (some, all) => `en ${some} de ${all}`];
export const itCalls: Both = ["It calls", "A quién llama"];
export const keptIt: Both = ["Kept", "Guardado"];
export const laneIn: Both<(some: string, all: string) => string> = [(some, all) => `${some} of ${all} have some of it`, (some, all) => `${some} de ${all} tienen parte`];
export const largerMore: Both = ["The larger, the more there are", "Cuanto más grande, más hay"];
export const latest: Both = ["Latest", "Lo último"];
export const leaveWindow: Both = ["Back to the page", "Volver a la página"];
export const lessThanBefore: Both = ["Less than before", "Menos que antes"];
export const letGo: Both = ["Let go", "Soltar"];
export const letGoIt: Both = ["Let go", "Soltado"];
export const likeOthers: Both = ["Nothing sets them apart from the others.", "Nada los distingue de los demás."];
export const lineCount: Both<(count: number) => string> = [
  (count) => `${count} lines. Press one to keep it`,
  (count) => `${count} líneas. Pulsa una para quedarte con ella`,
];
export const linesAround: Both<(name: string, above: number, below: number) => string> = [
  (name, above, below) => `${above} above ${name}, ${below} below`,
  (name, above, below) => `${above} por encima de ${name}, ${below} por debajo`,
];
export const listedAreas: Both = ["Places", "Lugares"];
export const listedPoints: Both = ["Points", "Puntos"];
export const lock: Both = ["Lock", "Bloquear"];
export const logScale: Both = ["Log scale", "Escala logarítmica"];
export const lookName: Both<(look: string) => string> = [
  (look) => ({ candles: "Candles", hollow: "Hollow candles", averaged: "Heikin-Ashi", bars: "Bars", line: "Line", area: "Area", baseline: "From a baseline" } as Record<string, string>)[look] ?? look,
  (look) => ({ candles: "Velas", hollow: "Velas huecas", averaged: "Heikin-Ashi", bars: "Barras", line: "Línea", area: "Área", baseline: "Desde una base" } as Record<string, string>)[look] ?? look,
];
export const lowest: Both = ["Lowest", "Mínimo"];
export const manyIn: Both<(count: string) => string> = [(count) => `${count} in it`, (count) => `${count} dentro`];
export const manyOfThem: Both<(count: string) => string> = [(count) => `${count} of them`, (count) => `${count} en total`];
export const measure: Both = ["Measure a stretch", "Medir un tramo"];
export const moreThanBefore: Both = ["More than before", "Más que antes"];
export const nameOfCall: Both = ["Call", "Llamada"];
export const nameOfPart: Both = ["Name", "Nombre"];
export const noCallFound: Both = ["None is called that", "Ninguna se llama así"];
export const noFigures: Both = ["No figures yet", "Aún no hay cifras"];
export const noWayThere: Both = ["There’s no way from one to the other", "No hay camino de uno a otro"];
export const noneThere: Both = ["None of them are in there.", "Ahí no hay ninguno."];
export const nothingThen: Both = ["Nothing then", "Nada entonces"];
export const numberOf: Both<(rank: string, all: string) => string> = [(rank, all) => `Number ${rank} of ${all}`, (rank, all) => `Número ${rank} de ${all}`];
export const oddTimes: Both<(times: string) => string> = [
  (times) => `${times} times as far from the others as usual`,
  (times) => `${times} veces más lejos de las demás que de costumbre`,
];
export const ofAll: Both<(share: string) => string> = [(share) => `${share} of all`, (share) => `${share} del total`];
export const ofWhat: Both<(share: string, name: string) => string> = [(share, name) => `${share} of ${name}`, (share, name) => `${share} de ${name}`];
export const onAverage: Both<(what: string) => string> = [(what) => `${what}, on average`, (what) => `${what}, de media`];
export const onItsOwn: Both<(count: string) => string> = [(count) => `${count} with nothing else`, (count) => `${count} sin nada más`];
export const oneByOne: Both = ["One by one", "Uno a uno"];
export const onlyOf: Both<(name: string, amount: string) => string> = [(name, amount) => `Only ${name}, ${amount}`, (name, amount) => `Solo ${name}, ${amount}`];
export const onlyThis: Both = ["Only this", "Solo esto"];
export const openedIt: Both<(count: number) => string> = [(count) => `Opened, ${count} in it`, (count) => `Abierto, ${count} dentro`];
export const openIt: Both<(name: string) => string> = [(name) => `Open ${name}`, (name) => `Abrir ${name}`];
export const orderAlike: Both = ["By likeness", "Por parecido"];
export const orderedBy: Both = ["In order", "En orden"];
export const orderGiven: Both = ["As it came", "Como vino"];
export const orderName: Both = ["By name", "Por nombre"];
export const orderOdd: Both = ["Oddest first", "Las raras primero"];
export const orderSize: Both = ["By size", "Por tamaño"];
export const orLess: Both<(value: string) => string> = [(value) => `${value} or less`, (value) => `${value} o menos`];
export const orMore: Both<(value: string) => string> = [(value) => `${value} or more`, (value) => `${value} o más`];
export const otherMany: Both<(count: number) => string> = [(count) => `Other ${count}`, (count) => `Otros ${count}`];
export const otherwise: Both<(value: string) => string> = [(value) => `Otherwise ${value}`, (value) => `En lo demás, ${value}`];
export const overPrices: Both = ["Over the prices", "Sobre los precios"];
export const overlapsKeys: Both = [
  "Left and right go from one combination to the next, up and down through the sets, Enter picks it and Escape lets go of them all",
  "Izquierda y derecha pasan de una combinación a otra, arriba y abajo recorren los conjuntos, Intro la elige y Escape las suelta todas",
];
export const paleIsChance: Both = ["Pale is as many as chance gives", "En pálido, los que daría el azar"];
export const pause: Both = ["Pause", "Pausa"];
export const placeWith: Both = ["Arrows move, Enter places, Escape leaves it", "Las flechas mueven, Intro coloca, Escape lo deja"];
export const play: Both = ["Play", "Reproducir"];
export const plotName: Both<(name: string) => string> = [
  (name) => ({ upper: "upper", lower: "lower", average: "average", apart: "apart", macd: "MACD", signal: "signal", conversion: "conversion", base: "base", leadA: "lead A", leadB: "lead B", lagging: "lagging" } as Record<string, string>)[name] ?? name,
  (name) => ({ upper: "superior", lower: "inferior", average: "media", apart: "distancia", macd: "MACD", signal: "señal", conversion: "conversión", base: "base", leadA: "avance A", leadB: "avance B", lagging: "retraso" } as Record<string, string>)[name] ?? name,
];
export const priceKeys: Both = [
  "Left and right go from bar to bar, Home and End to the first and the last, plus and minus get closer and further, zero goes back to the last ones",
  "Izquierda y derecha pasan de una barra a otra, Inicio y Fin van a la primera y a la última, más y menos acercan y alejan, cero vuelve a las últimas",
];
export const priceScale: Both = ["Scale", "Escala"];
export const putAllBack: Both = ["Put everything back", "Devolver todo a su sitio"];
export const quarterOver: Both<(value: string) => string> = [(value) => `A quarter over ${value}`, (value) => `Un cuarto, más de ${value}`];
export const quarterUnder: Both<(value: string) => string> = [(value) => `A quarter under ${value}`, (value) => `Un cuarto, menos de ${value}`];
export const redo: Both = ["Redo", "Rehacer"];
export const replay: Both = ["Replay", "Repetir"];
export const replayBack: Both = ["Previous bar", "Barra anterior"];
export const replayLeave: Both = ["Back to now", "Volver al presente"];
export const replayPick: Both = ["Press the bar to begin at", "Pulsa la barra en la que empezar"];
export const replaySpeed: Both = ["Bars a second", "Barras por segundo"];
export const replayStep: Both = ["Next bar", "Barra siguiente"];
export const rowKeys: Both = [
  "Left and right go through time, up and down from row to row, Enter opens one, Shift picks a stretch, plus and minus get closer and further, zero shows all of it",
  "Izquierda y derecha recorren el tiempo, arriba y abajo pasan de fila en fila, Intro abre una, Mayúsculas elige un tramo, más y menos acercan y alejan, cero lo muestra todo",
];
export const scaleAuto: Both = ["Auto", "Auto"];
export const scaleAutoHow: Both = ["Fit the scale to what’s shown", "Ajustar la escala a lo que se ve"];
export const scaleFrom: Both = ["Shows from", "Muestra desde"];
export const scaleLog: Both = ["Log", "Log"];
export const scalePercent: Both = ["Percent", "Por ciento"];
export const scaleTo: Both = ["Shows up to", "Muestra hasta"];
export const settingsFor: Both<(name: string) => string> = [(name) => `Settings for ${name}`, (name) => `Ajustes de ${name}`];
export const share: Both = ["Share", "Parte"];
export const shareLower: Both<(share: string) => string> = [(share) => `${share} are lower`, (share) => `El ${share} son menores`];
export const shareOfEach: Both = ["Share of each", "Parte de cada uno"];
export const shownFrom: Both = ["Start of what’s shown", "Principio de lo que se ve"];
export const shownTo: Both = ["End of what’s shown", "Final de lo que se ve"];
export const shutAll: Both = ["Close all", "Cerrar todas"];
export const shutIt: Both<(name: string) => string> = [(name) => `Close ${name}`, (name) => `Cerrar ${name}`];
export const simplestFirst: Both = ["Simplest first", "Primero lo simple"];
export const snapToBars: Both = ["Snap to open, high, low and close", "Ajustar a apertura, máximo, mínimo y cierre"];
export const someOf: Both<(some: string, all: string) => string> = [(some, all) => `${some} of ${all}`, (some, all) => `${some} de ${all}`];
export const spansKeys: Both = [
  "Up and down go from lane to lane, left and right along one, Shift picks a stretch of time, Enter settles on a lane, O puts them in another order, plus and minus get closer and further, zero shows all of it",
  "Arriba y abajo pasan de una línea a otra, izquierda y derecha la recorren, Mayúsculas elige un tramo de tiempo, Intro se queda con una línea, O cambia el orden, más y menos acercan y alejan, cero lo muestra todo",
];
export const spreadKeys: Both = [
  "Left and right go from bar to bar, up and down from group to group, Shift picks a stretch, plus and minus get closer and further, zero shows all of it",
  "Izquierda y derecha pasan de una barra a otra, arriba y abajo de un grupo a otro, Mayúsculas elige un tramo, más y menos acercan y alejan, cero lo muestra todo",
];
export const startsAt: Both = ["Begins", "Empieza"];
export const steppedInto: Both<(name: string) => string> = [(name) => `${name} fills it`, (name) => `${name} lo ocupa todo`];
export const stepsFrom: Both<(count: number, name: string) => string> = [(count, name) => `${count === 1 ? "One step" : `${count} steps`} from ${name}`, (count, name) => `A ${count === 1 ? "un paso" : `${count} pasos`} de ${name}`];
export const strongestTie: Both = ["Strongest tie", "Lazo más fuerte"];
export const tapNames: Both = ["Tap a name for the average of its row or column.", "Toca un nombre para ver la media de su fila o columna."];
export const theOthers: Both = ["The others", "Los demás"];
export const theRest: Both = ["The rest", "El resto"];
export const theseOnes: Both = ["These", "Estos"];
export const thickness: Both = ["Thickness", "Grosor"];
export const tiedTo: Both<(count: string) => string> = [(count) => `Tied to ${count}`.trimEnd(), (count) => `Unido a ${count}`.trimEnd()];
export const tiesHow: Both = ["Press two of them for the way from one to the other", "Pulsa dos para ver el camino de uno a otro"];
export const tiesKeys: Both = [
  "The arrows go along a tie to the next, Enter keeps it, and with two kept there’s the way between them. Home goes to the largest, Escape lets go of the last, plus and minus get closer and further, zero shows all of it",
  "Las flechas van por un lazo al siguiente, Intro lo retiene, y con dos retenidos se ve el camino entre ellos. Inicio va al más grande, Escape suelta el último, más y menos acercan y alejan, cero lo muestra todo",
];
export const tiesSecond: Both<(name: string) => string> = [(name) => `Press another for the way from ${name}`, (name) => `Pulsa otro para ver el camino desde ${name}`];
export const tilesHow: Both = ["Press one to step into it", "Pulsa uno para entrar en él"];
export const tilesKeys: Both = [
  "The arrows go to the one beside it, Enter steps into it and Escape back out. Escape at the top shows every colour again",
  "Las flechas van al de al lado, Intro entra en él y Escape vuelve a salir. Escape arriba del todo enseña otra vez todos los colores",
];
export const timesCalled: Both = ["Times", "Veces"];
export const timesChance: Both<(times: string) => string> = [(times) => `${times} that`, (times) => `${times} eso`];
export const toLatest: Both = ["To the last bar", "Ir a la última barra"];
export const toolBox: Both = ["Box", "Recuadro"];
export const toolLasso: Both = ["Lasso", "Lazo"];
export const toolMove: Both = ["Move", "Mover"];
export const toolUse: Both = ["What dragging does", "Qué hace arrastrar"];
export const traded: Both = ["Volume", "Volumen"];
export const underOnly: Both<(value: string) => string> = [(value) => `Under ${value}`, (value) => `Menos de ${value}`];
export const underPrices: Both = ["Below them", "Debajo"];
export const unlock: Both = ["Unlock", "Desbloquear"];
export const usual: Both = ["Usual", "Lo normal"];
export const whatIsListed: Both = ["What’s listed", "Qué se ve en la lista"];
export const whatItIs: Both = ["What it is", "Qué es"];
export const whatsInIt: Both = ["What’s in it", "Lo que hay dentro"];
export const when: Both = ["When", "Cuándo"];
export const whereBegins: Both = ["Beginnings", "Orígenes"];
export const whereEnds: Both = ["Ends", "Finales"];
export const whereItIs: Both = ["Where", "Dónde"];
export const whoCalls: Both = ["Who calls it", "Quién la llama"];
export const wholeChange: Both = ["Change", "Cambio"];
export const wholeView: Both = ["Show all of it", "Mostrarlo todo"];
export const withCalls: Both = ["With what it calls", "Con lo que llama"];
export const withoutRounds: Both<(once: string) => string> = [(once) => `${once} without what came round again`, (once) => `${once} sin lo que volvió a pasar`];
export const writeHere: Both = ["Write here", "Escribe aquí"];
export const zoomHow: Both<(key: string) => string> = [(key) => `Hold ${key} and scroll to get closer`, (key) => `Mantén ${key} y desplázate para acercarte`];
export const zoomTo: Both = ["Get closer to this stretch", "Acercar este tramo"];
