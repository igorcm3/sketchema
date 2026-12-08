import { generateDBML, generateDDL } from "@sketchema/core";
import { ChevronDown, Copy, FileCode2, FileDown, Image, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t, useT } from "@/i18n";
import { baseFileName, copyText, saveFile } from "@/lib/files";
import { useSchemaStore } from "@/store/schema";
import { toast } from "@/store/toast";
import { useViewStore } from "@/store/view";

const DIALECT_LABEL = { postgres: "PostgreSQL", mysql: "MySQL", sqlite: "SQLite" } as const;

function current() {
  const model = useSchemaStore.getState().model;
  return { model, sql: generateDDL(model), dbml: generateDBML(model) };
}

async function copy(text: string, what: string) {
  try {
    await copyText(text);
    toast(t("export.copied", { what }));
  } catch {
    toast(t("export.copyFailed", { what }), "error");
  }
}

async function save(kind: "sql" | "dbml") {
  const { model, sql, dbml } = current();
  const name = kind === "sql" ? `${baseFileName()}.${model.dialect}.sql` : `${baseFileName()}.dbml`;
  try {
    const where = await saveFile({
      name,
      data: kind === "sql" ? sql : dbml,
      mime: "text/plain",
      filterName: kind === "sql" ? "SQL" : "DBML",
      pattern: kind === "sql" ? "*.sql" : "*.dbml",
    });
    if (where) toast(t("export.saved", { file: where.split(/[\\/]/).pop() ?? "" }));
  } catch (e) {
    toast(e instanceof Error ? e.message : t("export.saveFailed"), "error");
  }
}

/** Copy or save the schema as SQL/DBML, or open the PNG export. */
export function ExportMenu() {
  const dialect = useSchemaStore((s) => s.model.dialect);
  const empty = useSchemaStore((s) => s.model.tables.length === 0);
  const tr = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5" disabled={empty}>
          <Share className="size-3.5" />
          {tr("export.menu")}
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{tr("export.copy")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => void copy(current().sql, "SQL")}>
          <Copy className="size-3.5" />
          SQL
          <DropdownMenuShortcut>{DIALECT_LABEL[dialect]}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copy(current().dbml, "DBML")}>
          <Copy className="size-3.5" />
          DBML
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{tr("export.saveAs")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => void save("sql")}>
          <FileCode2 className="size-3.5" />
          {tr("export.sqlFile")}
          <DropdownMenuShortcut>.sql</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void save("dbml")}>
          <FileDown className="size-3.5" />
          {tr("export.dbmlFile")}
          <DropdownMenuShortcut>.dbml</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => useViewStore.getState().setExportOpen(true)}>
          <Image className="size-3.5" />
          {tr("export.png")}
          <DropdownMenuShortcut>.png</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
