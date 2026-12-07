import { type Issue, lintModel, type SchemaModel } from "@sketchema/core";
import { useSchemaStore } from "./schema";

const cache = new WeakMap<SchemaModel, Issue[]>();

/** Lint issues for a model, computed once per model object. */
export function lintCached(model: SchemaModel): Issue[] {
  let issues = cache.get(model);
  if (!issues) {
    issues = lintModel(model);
    cache.set(model, issues);
  }
  return issues;
}

/** Lint issues for the current model, shared by all views. */
export function useLintIssues(): Issue[] {
  return useSchemaStore((s) => lintCached(s.model));
}
