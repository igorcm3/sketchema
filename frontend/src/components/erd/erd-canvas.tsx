import type { SchemaModel } from "@sketchema/core";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type EdgeTypes,
  type NodeTypes,
  type ReactFlowInstance,
  useNodesState,
} from "@xyflow/react";
import { Sparkles, Table2 } from "lucide-react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { demoSchema } from "@/demo/schema";
import { useSchemaStore } from "@/store/schema";
import { RelationEdge, type RelationEdgeType, RelationMarkers } from "./relation-edge";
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

function buildNodes(model: SchemaModel, focus: string | null, hovering: boolean): TableNodeType[] {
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
    },
  }));
}

export function ErdCanvas({ theme }: { theme: "light" | "dark" }) {
  const model = useSchemaStore((s) => s.model);
  const hovered = useSchemaStore((s) => s.hoveredTableId);
  const selected = useSchemaStore((s) => s.selectedTableId);
  const { hoverTable, selectTable, moveTable } = useSchemaStore.getState();
  const focus = hovered ?? selected;
  const flow = useRef<ReactFlowInstance<TableNodeType, RelationEdgeType> | null>(null);
  const empty = model.tables.length === 0;
  const wasEmpty = useRef(empty);

  // Frame the diagram when an empty project gets its first tables.
  useEffect(() => {
    if (wasEmpty.current && !empty) requestAnimationFrame(() => flow.current?.fitView({ padding: 0.12 }));
    wasEmpty.current = empty;
  }, [empty]);

  const [nodes, setNodes, onNodesChange] = useNodesState<TableNodeType>(buildNodes(model, null, false));

  // Push model/highlight changes into nodes while keeping React Flow's own
  // per-node state (measured size, selection, in-flight drag position).
  useEffect(() => {
    const fresh = new Map(buildNodes(model, focus, hovered !== null).map((n) => [n.id, n]));
    setNodes((prev) => {
      const kept = prev
        .filter((n) => fresh.has(n.id))
        .map((n) => ({ ...n, data: fresh.get(n.id)!.data, selected: n.id === selected }));
      const added = [...fresh.values()].filter((n) => !prev.some((p) => p.id === n.id));
      return [...kept, ...added];
    });
  }, [model, focus, hovered, selected, setNodes]);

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
          label: `${r.from.table}.${fromCol} → ${r.to.table}.${toCol}`,
        },
      };
    });
  }, [model.refs, nodes, focus]);

  return (
    <div className="relative h-full w-full">
      <RelationMarkers />
      <ReactFlow<TableNodeType, RelationEdgeType>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onInit={(i) => {
          flow.current = i;
        }}
        onNodeMouseEnter={(_, n) => hoverTable(n.id)}
        onNodeMouseLeave={() => hoverTable(null)}
        onNodeDragStop={(_, n) => moveTable(n.id, n.position)}
        onNodeClick={(_, n) => selectTable(n.id)}
        onPaneClick={() => selectTable(null)}
        nodesConnectable={false}
        forceColorMode={theme}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeBorderRadius={6}
          nodeColor={(n) => (n.data as TableNodeType["data"]).table.color ?? "var(--brand)"}
          style={{ width: 168, height: 112 }}
        />
      </ReactFlow>
      {empty && <EmptyCanvas />}
    </div>
  );
}

function EmptyCanvas() {
  const loadDemo = () => {
    const { model, loadModel } = useSchemaStore.getState();
    loadModel({ ...structuredClone(demoSchema), dialect: model.dialect });
  };
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
      <div className="pointer-events-auto max-w-xs space-y-4 rounded-xl border bg-card/90 p-6 text-center shadow-sm backdrop-blur">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Table2 className="size-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">Empty diagram</h2>
          <p className="text-xs text-muted-foreground">
            Writing SQL or DBML to build the diagram is coming next. For now you can start from the sample schema.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadDemo}>
          <Sparkles className="size-3.5" />
          Load sample schema
        </Button>
      </div>
    </div>
  );
}
