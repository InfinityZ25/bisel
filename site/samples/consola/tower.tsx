/* A tower that stood once, drawn again from its slabs: the only photograph that can be made as large as you like. */
export function TowerPicture({ tower, high }: { tower: readonly (readonly [x: number, width: number])[]; high: number }) {
  const shown = tower.slice(-14);
  const from = tower.length - shown.length;
  const middle = shown[shown.length - 1][0];
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="con-tower">
      <rect width="320" height="200" className="tower-wall" />
      {shown.map(([x, width], index) => {
        const at = { x: 160 + (x - middle * 0.6 - width / 2) * 118, y: 186 - index * 11.4, width: Math.max(3, width * 118) };
        return (
          <g key={index} style={{ "--step": from + index } as React.CSSProperties}>
            <rect x={at.x} y={at.y + 1} width={at.width} height="11.4" rx="3" className="tower-cast" />
            <rect x={at.x} y={at.y} width={at.width} height="10.6" rx="3" className="tower-slab" />
            <rect x={at.x + 2} y={at.y + 0.7} width={Math.max(0, at.width - 4)} height="1" rx="0.5" className="tower-shine" />
          </g>
        );
      })}
      <text x="16" y="184" className="tower-high">{high}</text>
    </svg>
  );
}
