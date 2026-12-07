import type { Column, Dialect, Position, SchemaModel } from "@sketchema/core";
import { create } from "zustand";
import { demoSchema } from "@/demo/schema";

/**
 * Editor state. Mutations are small named commands so they can later be
 * mapped onto a Yjs document for real-time collaboration.
 */
interface SchemaState {
  model: SchemaModel;
  selectedTableId: string | null;
  hoveredTableId: string | null;
  setDialect: (d: Dialect) => void;
  selectTable: (id: string | null) => void;
  hoverTable: (id: string | null) => void;
  reorderColumns: (tableId: string, columns: Column[]) => void;
  moveTable: (tableId: string, pos: Position) => void;
}

export const useSchemaStore = create<SchemaState>()((set) => ({
  model: demoSchema,
  selectedTableId: null,
  hoveredTableId: null,
  setDialect: (dialect) => set((s) => ({ model: { ...s.model, dialect } })),
  selectTable: (selectedTableId) => set({ selectedTableId }),
  hoverTable: (hoveredTableId) => set({ hoveredTableId }),
  reorderColumns: (tableId, columns) =>
    set((s) => ({
      model: {
        ...s.model,
        tables: s.model.tables.map((t) => (t.id === tableId ? { ...t, columns } : t)),
      },
    })),
  moveTable: (tableId, pos) =>
    set((s) => ({ model: { ...s.model, layout: { ...s.model.layout, [tableId]: pos } } })),
}));
