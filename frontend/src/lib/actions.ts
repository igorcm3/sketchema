/**
 * What a change to the model was, in words the history, undo tooltips and the
 * audit timeline can show (translated by `kind`, filled with `params`).
 */
export type ActionKind =
  | "created"
  | "load-demo"
  | "move-table"
  | "add-table"
  | "rename-table"
  | "delete-table"
  | "add-column"
  | "update-column"
  | "delete-column"
  | "rename-columns"
  | "reorder-columns"
  | "set-dialect"
  | "edit-sql"
  | "edit-dbml"
  | "add-relation"
  | "edit-relation"
  | "delete-relation"
  | "quick-fix"
  | "restore-version"
  | "undo"
  | "redo"
  | "edit";

export interface Action {
  kind: ActionKind;
  params?: Record<string, string>;
}

export const action = (kind: ActionKind, params?: Record<string, string>): Action => (params ? { kind, params } : { kind });
