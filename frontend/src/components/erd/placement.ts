import type { Position, SchemaModel } from "@sketchema/core";
import { NODE_WIDTH } from "./table-node";

const CARD_H = (columns: number) => 48 + columns * 28;
const GAP = 40;

/** The nearest spot to `want` where a new card does not overlap existing ones (ring search). */
export function freeSpot(model: SchemaModel, want: Position): Position {
  const boxes = model.tables.map((t) => {
    const p = model.layout[t.id] ?? { x: 0, y: 0 };
    return { x: p.x, y: p.y, w: NODE_WIDTH, h: CARD_H(t.columns.length) };
  });
  const size = { w: NODE_WIDTH, h: CARD_H(1) };
  const free = (x: number, y: number) =>
    boxes.every((b) => x + size.w + GAP <= b.x || b.x + b.w + GAP <= x || y + size.h + GAP <= b.y || b.y + b.h + GAP <= y);
  const step = 40;
  for (let r = 0; r < 60; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (const dy of r === 0 ? [0] : [-r, r]) {
        const x = want.x + dx * step;
        const y = want.y + dy * step;
        if (free(x, y)) return { x: Math.round(x), y: Math.round(y) };
      }
    }
    for (let dy = -r + 1; dy < r; dy++) {
      for (const dx of [-r, r]) {
        const x = want.x + dx * step;
        const y = want.y + dy * step;
        if (free(x, y)) return { x: Math.round(x), y: Math.round(y) };
      }
    }
  }
  return { x: Math.round(want.x), y: Math.round(want.y) };
}

