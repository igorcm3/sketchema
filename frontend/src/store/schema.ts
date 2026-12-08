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
import { type Action, action } from "@/lib/actions";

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
  /** What the latest model change was (for undo and the audit timeline). */
  lastAction: Action;
  /** Which project's history the model belongs to; changes with every load. */
  historyKey: string | null;
  /** Increments on every load, so history knows a load from an edit. */
  loadSeq: number;
  setDialect: (d: Dialect) => void;
  selectTable: (id: string | null) => void;
  hoverTable: (id: string | null) => void;
  reorderColumns: (tableId: string, columns: Column[]) => void;
  moveTable: (tableId: string, pos: Position) => void;
  /** Renames columns at once, keeping relations attached. Throws on invalid names. */
  renameColumns: (renames: ColumnRename[]) => void;
  /** Replaces the whole model (switching projects) and clears selection. Not an undoable edit. */
  loadModel: (model: SchemaModel, historyKey?: string | null) => void;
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
  /** Applies a model built by a core command (relations, fixes), optionally selecting a table. */
  commit: (model: SchemaModel, act: Action, select?: string) => void;
  /** Puts back a model from history (undo/redo) without recording a new edit. */
  replay: (model: SchemaModel, act: Action) => void;
}

const tableName = (m: SchemaModel, id: string) => m.tables.find((t) => t.id === id)?.name ?? id;

export const useSchemaStore = create<SchemaState>()((set, get) => ({
  model: emptySchema("postgres"),
  origin: null,
  selectedTableId: null,
  hoveredTableId: null,
  editTableNameId: null,
  lastAction: action("created"),
  historyKey: null,
  loadSeq: 0,
  // Column types and defaults are mapped to the new dialect so the generated SQL stays valid.
  setDialect: (dialect) => set((s) => ({ model: convertDialect(s.model, dialect), origin: null, lastAction: action("set-dialect", { dialect }) })),
  selectTable: (selectedTableId) => set({ selectedTableId }),
  hoverTable: (hoveredTableId) => set({ hoveredTableId }),
  reorderColumns: (tableId, columns) =>
    set((s) => ({
      origin: null,
      lastAction: action("reorder-columns", { table: s.model.tables.find((t) => t.id === tableId)?.name ?? tableId }),
      model: {
        ...s.model,
        tables: s.model.tables.map((t) => (t.id === tableId ? { ...t, columns } : t)),
      },
    })),
  moveTable: (tableId, pos) =>
    set((s) => ({
      model: { ...s.model, layout: { ...s.model.layout, [tableId]: pos } },
      lastAction: action("move-table", { table: s.model.tables.find((t) => t.id === tableId)?.name ?? tableId }),
    })),
  renameColumns: (renames) =>
    set((s) => ({
      model: renameColumns(s.model, renames),
      origin: null,
      lastAction: action("rename-columns", { from: renames.map((r) => r.from).join(", "), to: renames.map((r) => r.to).join(", ") }),
    })),
  loadModel: (model, historyKey = null) =>
    set((s) => ({
      model,
      origin: null,
      selectedTableId: null,
      hoveredTableId: null,
      editTableNameId: null,
      lastAction: action("created"),
      historyKey,
      loadSeq: s.loadSeq + 1,
    })),
  applyParsed: (parsed, origin) =>
    set((s) => {
      const model = mergeParsed(s.model, parsed);
      const keep = (id: string | null) => (id && model.tables.some((t) => t.id === id) ? id : null);
      return {
        model,
        origin,
        selectedTableId: keep(s.selectedTableId),
        hoveredTableId: keep(s.hoveredTableId),
        lastAction: action(origin === "sql" ? "edit-sql" : "edit-dbml"),
      };
    }),
  addTable: (position) => {
    const { model, id } = addTableCmd(get().model, { position });
    set({ model, origin: null, selectedTableId: id, editTableNameId: id, lastAction: action("add-table", { table: id }) });
    return id;
  },
  renameTable: (id, name) => {
    const s = get();
    const { model, id: newId } = renameTableCmd(s.model, id, name);
    set({
      model,
      origin: null,
      lastAction: action("rename-table", { from: s.model.tables.find((t) => t.id === id)?.name ?? id, to: name.trim() }),
      selectedTableId: s.selectedTableId === id ? newId : s.selectedTableId,
      hoveredTableId: s.hoveredTableId === id ? newId : s.hoveredTableId,
    });
  },
  deleteTable: (id) =>
    set((s) => ({
      model: deleteTableCmd(s.model, id),
      origin: null,
      lastAction: action("delete-table", { table: s.model.tables.find((t) => t.id === id)?.name ?? id }),
      selectedTableId: s.selectedTableId === id ? null : s.selectedTableId,
      hoveredTableId: null,
    })),
  addColumn: (tableId) => {
    const { model, name } = addColumnCmd(get().model, tableId);
    set({ model, origin: null, lastAction: action("add-column", { table: tableName(get().model, tableId), column: name }) });
    return name;
  },
  updateColumn: (tableId, name, patch) =>
    set((s) => ({
      model: updateColumnCmd(s.model, tableId, name, patch),
      origin: null,
      lastAction: action("update-column", { table: tableName(s.model, tableId), column: name }),
    })),
  deleteColumn: (tableId, name) =>
    set((s) => ({
      model: deleteColumnCmd(s.model, tableId, name),
      origin: null,
      lastAction: action("delete-column", { table: tableName(s.model, tableId), column: name }),
    })),
  clearEditTableName: () => set({ editTableNameId: null }),
  commit: (model, act, select) => set((s) => ({ model, origin: null, lastAction: act, selectedTableId: select ?? s.selectedTableId })),
  replay: (model, act) =>
    set((s) => {
      const keep = (id: string | null) => (id && model.tables.some((t) => t.id === id) ? id : null);
      return { model, origin: null, lastAction: act, selectedTableId: keep(s.selectedTableId), hoveredTableId: keep(s.hoveredTableId) };
    }),
}));
