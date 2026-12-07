import type { Position, SchemaModel } from "../model";

export const TABLE_PALETTE = ["#5B5BF6", "#14B8A6", "#F59E0B", "#F43F5E", "#0EA5E9", "#84CC16", "#A855F7"];

const GAP_X = 320;
const GAP_Y = 280;

/** A free spot to the right of the existing tables, in rows of three. */
export function nextPosition(layout: Record<string, Position>, index = 0): Position {
  const points = Object.values(layout);
  if (!points.length) return { x: (index % 3) * GAP_X, y: Math.floor(index / 3) * GAP_Y };
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  return { x: maxX + GAP_X + Math.floor(index / 3) * GAP_X, y: minY + (index % 3) * GAP_Y };
}

/**
 * Applies a freshly parsed model on top of the current one: canvas positions
 * and header colors are kept by table id. When exactly one table disappears
 * and one appears, it is treated as a rename and keeps its place.
 */
export function mergeParsed(prev: SchemaModel, parsed: SchemaModel): SchemaModel {
  const next = keepEnumNames(prev, parsed);
  const prevById = new Map(prev.tables.map((t) => [t.id, t]));
  const nextIds = new Set(next.tables.map((t) => t.id));
  const removed = prev.tables.filter((t) => !nextIds.has(t.id));
  const added = next.tables.filter((t) => !prevById.has(t.id));
  const renamedFrom = removed.length === 1 && added.length === 1 ? removed[0] : undefined;

  const layout: Record<string, Position> = {};
  let placed = 0;
  let colorIndex = prev.tables.length;
  const tables = next.tables.map((t) => {
    const before = prevById.get(t.id) ?? (renamedFrom && t.id === added[0].id ? renamedFrom : undefined);
    const pos = before ? prev.layout[before.id] : undefined;
    layout[t.id] = pos ?? nextPosition({ ...prev.layout, ...layout }, placed++);
    const color = t.color ?? before?.color ?? TABLE_PALETTE[colorIndex++ % TABLE_PALETTE.length];
    return { ...t, color };
  });
  return { ...next, dialect: prev.dialect, tables, layout };
}

/**
 * MySQL enums are inline, so parsing names them `<table>_<column>_enum`. When
 * an enum with the same values existed before, keep its name.
 */
function keepEnumNames(prev: SchemaModel, next: SchemaModel): SchemaModel {
  const nextIds = new Set(next.enums.map((e) => e.id));
  const free = prev.enums.filter((e) => !nextIds.has(e.id));
  const prevIds = new Set(prev.enums.map((e) => e.id));
  const rename = new Map<string, (typeof prev.enums)[number]>();
  for (const e of next.enums) {
    if (prevIds.has(e.id)) continue;
    const i = free.findIndex((p) => p.values.join("\u0000") === e.values.join("\u0000"));
    if (i >= 0) rename.set(e.id, free.splice(i, 1)[0]);
  }
  if (!rename.size) return next;
  return {
    ...next,
    enums: next.enums.map((e) => rename.get(e.id) ?? e),
    tables: next.tables.map((t) => ({
      ...t,
      columns: t.columns.map((c) => (rename.has(c.type) ? { ...c, type: rename.get(c.type)!.id } : c)),
    })),
  };
}
