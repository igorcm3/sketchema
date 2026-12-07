import {
  addColumn as addColumnCmd,
  addTable as addTableCmd,
  type Column,
  type ColumnPatch,
  type ColumnRename,
  convertDialect,
  deleteColumn as deleteColumnCmd,
  deleteTable as deleteTableCmd,
  type Dialect,
  emptySchema,
  mergeParsed,
  type Position,
  renameColumns,
  renameTable as renameTableCmd,
  type SchemaModel,
  type SourceLanguage,
  updateColumn as updateColumnCmd,
} from "@sketchema/core";
import { create } from "zustand";

/**
 * Editor state. Mutations are small named commands so they can later be
 * mapped onto a Yjs document for real-time collaboration.
 */
interface SchemaState {
  model: SchemaModel;
  /** Which text editor produced the latest model change, so it keeps the user's text as typed. */
  origin: SourceLanguage | null;
  selectedTableId: string | null;
  hoveredTableId: string | null;
  /** A table whose name the inspector should open for editing (just created). */
  editTableNameId: string | null;
  setDialect: (d: Dialect) => void;
  selectTable: (id: string | null) => void;
  hoverTable: (id: string | null) => void;
  reorderColumns: (tableId: string, columns: Column[]) => void;
  moveTable: (tableId: string, pos: Position) => void;
  /** Renames columns at once, keeping relations attached. Throws on invalid names. */
  renameColumns: (renames: ColumnRename[]) => void;
  /** Replaces the whole model (switching projects) and clears selection. */
  loadModel: (model: SchemaModel) => void;
  /** Applies a model parsed from the SQL or DBML editor, keeping positions and colors. */
  applyParsed: (model: SchemaModel, origin: SourceLanguage) => void;
  addTable: (position?: Position) => string;
  /** Throws on an invalid or taken name. */
  renameTable: (id: string, name: string) => void;
  deleteTable: (id: string) => void;
  addColumn: (tableId: string) => string;
  updateColumn: (tableId: string, name: string, patch: ColumnPatch) => void;
  deleteColumn: (tableId: string, name: string) => void;
  clearEditTableName: () => void;
  /** Applies a model built by a core command (relations), optionally selecting a table. */
  commit: (model: SchemaModel, select?: string) => void;
}

export const useSchemaStore = create<SchemaState>()((set, get) => ({
  model: emptySchema("postgres"),
  origin: null,
  selectedTableId: null,
  hoveredTableId: null,
  editTableNameId: null,
  // Column types and defaults are mapped to the new dialect so the generated SQL stays valid.
  setDialect: (dialect) => set((s) => ({ model: convertDialect(s.model, dialect), origin: null })),
  selectTable: (selectedTableId) => set({ selectedTableId }),
  hoverTable: (hoveredTableId) => set({ hoveredTableId }),
  reorderColumns: (tableId, columns) =>
    set((s) => ({
      origin: null,
      model: {
        ...s.model,
        tables: s.model.tables.map((t) => (t.id === tableId ? { ...t, columns } : t)),
      },
    })),
  moveTable: (tableId, pos) =>
    set((s) => ({ model: { ...s.model, layout: { ...s.model.layout, [tableId]: pos } } })),
  renameColumns: (renames) => set((s) => ({ model: renameColumns(s.model, renames), origin: null })),
  loadModel: (model) => set({ model, origin: null, selectedTableId: null, hoveredTableId: null, editTableNameId: null }),
  applyParsed: (parsed, origin) =>
    set((s) => {
      const model = mergeParsed(s.model, parsed);
      const keep = (id: string | null) => (id && model.tables.some((t) => t.id === id) ? id : null);
      return { model, origin, selectedTableId: keep(s.selectedTableId), hoveredTableId: keep(s.hoveredTableId) };
    }),
  addTable: (position) => {
    const { model, id } = addTableCmd(get().model, { position });
    set({ model, origin: null, selectedTableId: id, editTableNameId: id });
    return id;
  },
  renameTable: (id, name) => {
    const s = get();
    const { model, id: newId } = renameTableCmd(s.model, id, name);
    set({
      model,
      origin: null,
      selectedTableId: s.selectedTableId === id ? newId : s.selectedTableId,
      hoveredTableId: s.hoveredTableId === id ? newId : s.hoveredTableId,
    });
  },
  deleteTable: (id) =>
    set((s) => ({
      model: deleteTableCmd(s.model, id),
      origin: null,
      selectedTableId: s.selectedTableId === id ? null : s.selectedTableId,
      hoveredTableId: null,
    })),
  addColumn: (tableId) => {
    const { model, name } = addColumnCmd(get().model, tableId);
    set({ model, origin: null });
    return name;
  },
  updateColumn: (tableId, name, patch) => set((s) => ({ model: updateColumnCmd(s.model, tableId, name, patch), origin: null })),
  deleteColumn: (tableId, name) => set((s) => ({ model: deleteColumnCmd(s.model, tableId, name), origin: null })),
  clearEditTableName: () => set({ editTableNameId: null }),
  commit: (model, select) => set((s) => ({ model, origin: null, selectedTableId: select ?? s.selectedTableId })),
}));
