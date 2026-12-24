/* Where the water is on the map: whatever lies nearest to the road along the coast, on its left. The road has it there too. */
const CELL = 9;
const SHORE = 8;

/** `points` go along the whole way, each with whether the sea is on its left. The outline is made of small pieces, all of one colour. */
export function seaOf(points: (readonly [x: number, y: number, wet: boolean])[], width: number, height: number): string {
  const past = 90;
  const [across, down] = [Math.ceil((width + past * 2) / CELL) + 1, Math.ceil((height + past * 2) / CELL) + 1];
  const depth = new Float32Array(across * down);
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const [x, y] = [column * CELL - past, row * CELL - past];
      let [coast, dry, which] = [Infinity, Infinity, 1];
      for (let index = 1; index < points.length; index++) {
        const far = (points[index][0] - x) ** 2 + (points[index][1] - y) ** 2;
        if (!points[index][2]) dry = Math.min(dry, far);
        else if (far < coast) [coast, which] = [far, index];
      }
      const [[ax, ay], [bx, by]] = [points[which - 1], points[which]];
      const left = (bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0;
      // Half way to a road inland there's land again, and further out more of it is sea.
      depth[row * across + column] = Math.min((left ? 1 : -1) * Math.sqrt(coast) - SHORE, Math.sqrt(dry) - Math.sqrt(coast) * 0.72 - 6);
    }
  }
  let path = "";
  for (let row = 0; row < down - 1; row++) {
    for (let column = 0; column < across - 1; column++) {
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([dx, dy]) => [(column + dx) * CELL - past, (row + dy) * CELL - past, depth[(row + dy) * across + column + dx]] as const);
      const piece: string[] = [];
      corners.forEach(([x, y, deep], index) => {
        const [nextX, nextY, next] = corners[(index + 1) % 4];
        if (deep > 0) piece.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
        if (deep > 0 !== next > 0) {
          const share = deep / (deep - next);
          piece.push(`${(x + (nextX - x) * share).toFixed(1)} ${(y + (nextY - y) * share).toFixed(1)}`);
        }
      });
      if (piece.length > 2) path += `M${piece.join("L")}Z`;
    }
  }
  return path;
}
