import type { Issue, SchemaModel } from "@sketchema/core";
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
  MiniMap,
  type OnConnectEnd,
  ReactFlow,
  type EdgeTypes,
  type NodeTypes,
  useNodesInitialized,
  useReactFlow,
  useNodesState,
} from "@xyflow/react";
import { Grid2x2Plus, Loader2, Sparkles, Table2 } from "lucide-react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { demoSchema } from "@/demo/schema";
import { useLayoutStore } from "@/store/layout";
import { useLintIssues } from "@/store/lint";
import { useRelationDialog } from "@/store/relation-dialog";
import { notifyProjectShown } from "@/store/projects";
import { action } from "@/lib/actions";
import { useSchemaStore } from "@/store/schema";
import { useViewStore } from "@/store/view";
import { CanvasDock } from "./canvas-dock";
import { ExportDialog } from "./export-dialog";
import { resolveDrop } from "./relation-defaults";
import { RelationDialog } from "./relation-dialog";
import { RelationEdge, type RelationEdgeType } from "./relation-edge";
import { handleIds, NODE_WIDTH, TableNode, type TableNodeType } from "./table-node";

const nodeTypes: NodeTypes = { table: TableNode };
const edgeTypes: EdgeTypes = { relation: RelationEdge };

function neighborsOf(model: SchemaModel, id: string | null): Set<string> {
  const set = new Set<string>();
  if (!id) return set;
  set.add(id);
  for (const r of model.refs) {
    if (r.from.table === id) set.add(r.to.table);
    if (r.to.table === id) set.add(r.from.table);
  }
  return set;
}

function checksFor(issues: Issue[], id: string): TableNodeType["data"]["checks"] {
  const mine = issues.filter((i) => i.table === id && i.severity !== "info");
  if (!mine.length) return undefined;
  return { severity: mine.some((i) => i.severity === "error") ? "error" : "warning", issues: mine };
}

function buildNodes(model: SchemaModel, focus: string | null, hovering: boolean, issues: Issue[] = []): TableNodeType[] {
  const near = neighborsOf(model, focus);
  const fkByTable = new Map<string, string[]>();
  for (const r of model.refs) {
    fkByTable.set(r.from.table, [...(fkByTable.get(r.from.table) ?? []), ...r.from.columns]);
  }
  return model.tables.map((t) => ({
    id: t.id,
    type: "table",
    position: model.layout[t.id] ?? { x: 0, y: 0 },
    data: {
      table: t,
      fkColumns: fkByTable.get(t.id) ?? [],
      state: !focus ? "idle" : near.has(t.id) ? "active" : hovering ? "dim" : "idle",
      checks: checksFor(issues, t.id),
    },
  }));
}

export function ErdCanvas({ theme }: { theme: "light" | "dark" }) {
  const model = useSchemaStore((s) => s.model);
  const hovered = useSchemaStore((s) => s.hoveredTableId);
  const selected = useSchemaStore((s) => s.selectedTableId);
  const { hoverTable, selectTable, moveTable } = useSchemaStore.getState();
  const exporting = useViewStore((s) => s.exporting !== null);
  const focus = exporting ? null : (hovered ?? selected);
  const issues = useLintIssues();
  const minimap = useLayoutStore((s) => s.minimapOpen);
  const empty = model.tables.length === 0;
  // Cards stay hidden until they are measured and framed, so a project appears in place instead of jumping.
  const [framed, setFramed] = useState(empty);
  useEffect(() => {
    if (framed) notifyProjectShown();
  }, [framed]);

  const [nodes, setNodes, onNodesChange] = useNodesState<TableNodeType>(buildNodes(model, null, false));

  // Push model/highlight changes into nodes while keeping React Flow's own
  // per-node state (measured size, selection, in-flight drag position).
  useEffect(() => {
    const fresh = new Map(buildNodes(model, focus, hovered !== null, issues).map((n) => [n.id, n]));
    setNodes((prev) => {
      const kept = prev
        .filter((n) => fresh.has(n.id))
        .map((n) => {
          const f = fresh.get(n.id)!;
          // The model owns positions (undo, restore, sync) except while the user drags the node.
          const moved = !n.dragging && (n.position.x !== f.position.x || n.position.y !== f.position.y);
          return { ...n, ...(moved && { position: f.position }), data: f.data, selected: !exporting && n.id === selected };
        });
      const added = [...fresh.values()].filter((n) => !prev.some((p) => p.id === n.id));
      return [...kept, ...added];
    });
  }, [model, focus, hovered, selected, setNodes, issues, exporting]);

  const edges = useMemo<RelationEdgeType[]>(() => {
    const pos = new Map(nodes.map((n) => [n.id, n.position.x]));
    return model.refs.map((r) => {
      const sx = pos.get(r.from.table) ?? 0;
      const tx = pos.get(r.to.table) ?? 0;
      const fromCol = r.from.columns[0];
      const toCol = r.to.columns[0];
      // Pick the facing sides; stacked tables route around the right side.
      const stacked = Math.abs(sx - tx) < NODE_WIDTH * 0.6;
      const sourceRight = stacked || sx < tx;
      const targetRight = stacked || sx > tx;
      const active = focus !== null && (r.from.table === focus || r.to.table === focus);
      const fromTable = model.tables.find((t) => t.id === r.from.table);
      const toTable = model.tables.find((t) => t.id === r.to.table);
      const optional = r.from.columns.some((c) => fromTable?.columns.find((x) => x.name === c)?.nullable);
      const [start, end] =
        r.cardinality === "many-to-one"
          ? (["many", "one"] as const)
          : r.cardinality === "one-to-many"
            ? (["one", "many"] as const)
            : r.cardinality === "many-to-many"
              ? (["many", "many"] as const)
              : (["one", "one"] as const);
      return {
        id: r.id,
        type: "relation",
        source: r.from.table,
        target: r.to.table,
        sourceHandle: sourceRight ? handleIds(fromCol).sr : handleIds(fromCol).sl,
        targetHandle: targetRight ? handleIds(toCol).tr : handleIds(toCol).tl,
        zIndex: active ? 1 : 0,
        data: {
          start,
          end,
          active,
          label: `${toTable?.name ?? r.to.table}.${toCol} — ${fromTable?.name ?? r.from.table}.${fromCol}`,
          optional: !!optional,
        },
      };
    });
  }, [model.refs, model.tables, nodes, focus]);

  // Dropping a dragged column on a card (a row, or anywhere else for a new column) opens the relation dialog.
  const onConnectEnd: OnConnectEnd = (event, state) => {
    const fromNode = state.fromNode?.id;
    const fromHandle = state.fromHandle?.id;
    if (!fromNode || !fromHandle) return;
    const column = fromHandle.replace(/^[pst]-[lr]-/, "");
    const point = "changedTouches" in event ? event.changedTouches[0] : event;
    const el = document.elementFromPoint(point.clientX, point.clientY);
    const nodeEl = el?.closest<HTMLElement>(".react-flow__node");
    const table = nodeEl?.dataset.id ?? state.toNode?.id;
    if (!table) return;
    let target: string | undefined = el?.closest<HTMLElement>("[data-column]")?.dataset.column;
    if (!target && !el?.closest("[data-new-column]") && state.toHandle?.id) target = state.toHandle.id.replace(/^[pst]-[lr]-/, "");
    if (table === fromNode && (target === column || target === undefined)) return;
    const m = useSchemaStore.getState().model;
    useRelationDialog.getState().open({ mode: "create", ...resolveDrop(m, { table: fromNode, column }, { table, column: target }) });
  };

  return (
    <div className="relative h-full w-full">
      {!framed && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" aria-busy="true">
          <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label={t("canvas.loading")} />
        </div>
      )}
      <ReactFlow<TableNodeType, RelationEdgeType>
        className={cn("transition-opacity duration-300", framed ? "opacity-100" : "opacity-0")}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeMouseEnter={(_, n) => hoverTable(n.id)}
        onNodeMouseLeave={() => hoverTable(null)}
        onNodeDragStop={(_, n) => moveTable(n.id, n.position)}
        onNodeClick={(_, n) => selectTable(n.id)}
        onPaneClick={() => selectTable(null)}
        onEdgeClick={(_, e) => useRelationDialog.getState().open({ mode: "edit", refId: e.id })}
        onConnectEnd={onConnectEnd}
        isValidConnection={() => false}
        connectionMode={ConnectionMode.Loose}
        connectionLineType={ConnectionLineType.SmoothStep}
        connectionLineStyle={{ stroke: "var(--primary)", strokeWidth: 2, strokeDasharray: "6 4" }}
        connectionRadius={0}
        nodesConnectable
        forceColorMode={theme}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
        <AutoFit tableCount={model.tables.length} onFramed={() => setFramed(true)} />
        <CanvasDock />
        <ExportDialog />
        {minimap && <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeBorderRadius={6}
          nodeColor={(n) => (n.data as TableNodeType["data"]).table.color ?? "var(--brand)"}
          style={{ width: 168, height: 112, marginBottom: 68 }}
        />}
      </ReactFlow>
      {empty && <EmptyCanvas />}
      <RelationDialog />
    </div>
  );
}

function EmptyCanvas() {
  const loadDemo = () => {
    const { model, commit } = useSchemaStore.getState();
    commit({ ...structuredClone(demoSchema), dialect: model.dialect }, action("load-demo"));
  };
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
      <div className="pointer-events-auto max-w-xs space-y-4 rounded-xl border bg-card/90 p-6 text-center shadow-sm backdrop-blur">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Table2 className="size-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">{t("canvas.emptyTitle")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("canvas.emptyBody")}
          </p>
        </div>
        <div className="flex justify-center gap-2">
          <Button size="sm" onClick={() => useSchemaStore.getState().addTable({ x: 0, y: 0 })}>
            <Grid2x2Plus className="size-3.5" />
            {t("canvas.addTable")}
          </Button>
          <Button size="sm" variant="outline" onClick={loadDemo}>
            <Sparkles className="size-3.5" />
            {t("canvas.sample")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Frames the diagram once the cards have been measured (so the real canvas
 * size is known), and again when an empty project gets its first tables.
 */
function AutoFit({ tableCount, onFramed }: { tableCount: number; onFramed: () => void }) {
  const ready = useNodesInitialized();
  const { fitView } = useReactFlow();
  const fitted = useRef(false);
  const wasEmpty = useRef(tableCount === 0);
  useEffect(() => {
    if (!ready || tableCount === 0) {
      if (tableCount === 0) wasEmpty.current = true;
      return;
    }
    if (!fitted.current || wasEmpty.current) {
      fitted.current = true;
      wasEmpty.current = false;
      requestAnimationFrame(() => {
        void fitView({ padding: 0.12, maxZoom: 1 });
        requestAnimationFrame(onFramed);
      });
    }
  }, [ready, tableCount, fitView, onFramed]);
  return null;
}
