import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { MySQL, PostgreSQL, SQLite, sql } from "@codemirror/lang-sql";
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { type Diagnostic as CmDiagnostic, lintGutter, setDiagnostics } from "@codemirror/lint";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { Diagnostic, Dialect, SourceLanguage } from "@sketchema/core";
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { dbmlLanguage } from "./dbml-language";

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: "var(--primary)", fontWeight: "500" },
  { tag: [t.typeName, t.number, t.bool, t.null], color: "var(--code-type)" },
  { tag: [t.string, t.special(t.string)], color: "var(--code-string)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--muted-foreground)", fontStyle: "italic" },
  { tag: [t.variableName, t.name, t.special(t.name)], color: "var(--foreground)" },
  { tag: [t.operator, t.bracket, t.punctuation], color: "var(--muted-foreground)" },
]);

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "12px", backgroundColor: "transparent", color: "var(--foreground)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.7" },
  ".cm-content": { padding: "10px 0", caretColor: "var(--primary)" },
  ".cm-cursor": { borderLeftColor: "var(--primary)", borderLeftWidth: "2px" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "color-mix(in oklab, var(--muted-foreground) 55%, transparent)" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 6px 0 10px", minWidth: "32px" },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklab, var(--muted) 45%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--foreground)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
    backgroundColor: "color-mix(in oklab, var(--primary) 22%, transparent) !important",
  },
  ".cm-gutter-lint": { width: "14px" },
  ".cm-gutter-lint .cm-gutterElement": { padding: "0 2px" },
  ".cm-tooltip": {
    backgroundColor: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: "8px",
    boxShadow: "0 8px 24px rgb(0 0 0 / 0.18)",
    overflow: "hidden",
  },
  ".cm-tooltip-lint": { padding: "2px 0" },
  ".cm-diagnostic": { fontFamily: "var(--font-sans)", fontSize: "12px", padding: "4px 10px", maxWidth: "360px" },
  ".cm-diagnostic-error": { borderLeft: "3px solid var(--destructive)" },
  ".cm-diagnostic-warning": { borderLeft: "3px solid var(--brand-amber)" },
  ".cm-diagnostic-info": { borderLeft: "3px solid var(--primary)" },
  ".cm-lintRange-error": { backgroundImage: "none", textDecoration: "underline wavy var(--destructive)", textUnderlineOffset: "3px" },
  ".cm-lintRange-warning": { backgroundImage: "none", textDecoration: "underline wavy var(--brand-amber)", textUnderlineOffset: "3px" },
  ".cm-lintRange-info": { backgroundImage: "none", textDecoration: "underline dotted color-mix(in oklab, var(--primary) 70%, transparent)", textUnderlineOffset: "3px" },
});

const SQL_DIALECT = { postgres: PostgreSQL, mysql: MySQL, sqlite: SQLite } as const;

function languageFor(lang: SourceLanguage, dialect: Dialect) {
  return lang === "dbml" ? dbmlLanguage : sql({ dialect: SQL_DIALECT[dialect], upperCaseKeywords: true });
}

/** A diagnostic that may offer fixes (shown as buttons in the editor tooltip, like VS Code's light bulb). */
export type EditorDiagnostic = Diagnostic & { actions?: { name: string; apply: () => void }[] };

function toCm(state: EditorState, diags: EditorDiagnostic[]): CmDiagnostic[] {
  const doc = state.doc;
  const pos = (line: number, column: number) => {
    const l = doc.line(Math.min(Math.max(1, line), doc.lines));
    return Math.min(l.from + Math.max(0, column - 1), l.to);
  };
  return diags.map((d) => {
    const from = pos(d.line, d.column);
    let to = d.endLine ? pos(d.endLine, d.endColumn ?? d.column + 1) : from;
    if (to <= from) {
      // Underline the word at the error, or the rest of the line.
      const line = doc.lineAt(from);
      const word = /^[^\s,;()]+/.exec(line.text.slice(from - line.from));
      to = Math.min(line.to, from + (word ? word[0].length : 1));
      if (to === from && from > line.from) return { from: from - 1, to: from, severity: d.severity, message: d.message, actions: cmActions(d) };
    }
    return { from, to, severity: d.severity, message: d.message, actions: cmActions(d) };
  });
}

function cmActions(d: EditorDiagnostic): CmDiagnostic["actions"] {
  return d.actions?.map((a) => ({ name: a.name, apply: () => a.apply() }));
}

export interface CodeEditorHandle {
  revealLine: (line: number) => void;
}

interface Props {
  value: string;
  language: SourceLanguage;
  dialect: Dialect;
  diagnostics: EditorDiagnostic[];
  onChange: (text: string) => void;
  ariaLabel: string;
}

/** CodeMirror 6 editor. `value` replaces the text only when it differs from what the user typed. */
export const CodeEditor = forwardRef<CodeEditorHandle, Props>(function CodeEditor(
  { value, language, dialect, diagnostics, onChange, ariaLabel },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const langSlot = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          lintGutter(),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          langSlot.current.of(languageFor(language, dialect)),
          syntaxHighlighting(highlight),
          theme,
          EditorView.contentAttributes.of({ "aria-label": ariaLabel, spellcheck: "false" }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && u.transactions.some((tr) => tr.isUserEvent("input") || tr.isUserEvent("delete") || tr.isUserEvent("undo") || tr.isUserEvent("redo") || tr.isUserEvent("move"))) {
              onChangeRef.current(u.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // Created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: langSlot.current.reconfigure(languageFor(language, dialect)) });
  }, [language, dialect]);

  useEffect(() => {
    const v = view.current;
    if (!v || v.state.doc.toString() === value) return;
    const head = Math.min(v.state.selection.main.head, value.length);
    v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value }, selection: { anchor: head } });
  }, [value]);

  useEffect(() => {
    const v = view.current;
    if (v) v.dispatch(setDiagnostics(v.state, toCm(v.state, diagnostics)));
  }, [diagnostics, value]);

  useImperativeHandle(ref, () => ({
    revealLine(line: number) {
      const v = view.current;
      if (!v) return;
      const l = v.state.doc.line(Math.min(Math.max(1, line), v.state.doc.lines));
      v.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: "center" }) });
      v.focus();
    },
  }));

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
});
