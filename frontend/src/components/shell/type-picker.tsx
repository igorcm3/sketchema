import { COLUMN_TYPES, isKnownType } from "@sketchema/core";
import { Check, ChevronsUpDown, PenLine } from "lucide-react";
import { useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";
import { useSchemaStore } from "@/store/schema";

/**
 * Column type picker: the dialect's common types, the schema's enums, or any
 * text typed as a custom type.
 */
export function TypePicker({
  value,
  onChange,
  className,
  variant = "inline",
}: {
  value: string;
  onChange: (type: string) => void;
  className?: string;
  variant?: "inline" | "field";
}) {
  const dialect = useSchemaStore((s) => s.model.dialect);
  const enums = useSchemaStore((s) => s.model.enums);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const typed = search.trim();
  const builtIn = COLUMN_TYPES[dialect];
  const exact = typed && [...builtIn, ...enums.map((e) => e.id)].some((x) => x.toLowerCase() === typed.toLowerCase());

  const pick = (type: string) => {
    onChange(type);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={(o) => (setOpen(o), o || setSearch(""))}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("type.button", { type: value })}
          className={cn(
            "flex min-w-0 items-center gap-1 rounded font-mono text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground",
            variant === "inline" ? "max-w-[45%] shrink-0 px-1 py-0.5" : "h-8 w-full justify-between rounded-md border bg-background px-2 text-[12px] text-foreground",
            className,
          )}
        >
          <span className="truncate">{value}</span>
          {variant === "field" && <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="end" onKeyDown={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput
            placeholder={t("type.search")}
            value={search}
            onValueChange={setSearch}
            onKeyDown={(e) => {
              // Enter with no highlighted match uses the text as typed.
              if (e.key === "Enter" && typed && !exact && !document.querySelector("[cmdk-item][data-selected=true]")) pick(typed);
            }}
          />
          <CommandList className="max-h-64">
            <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">{t("type.none")}</CommandEmpty>
            {typed && !exact && (
              <CommandGroup heading={t("type.custom")}>
                <CommandItem value={`custom:${typed}`} onSelect={() => pick(typed)} className="font-mono text-xs">
                  <PenLine className="size-3.5" />
                  {t("type.use", { type: typed })}
                  {!isKnownType(typed, dialect) && <span className="ml-auto font-sans text-[10px] text-muted-foreground">{t("type.customTag")}</span>}
                </CommandItem>
              </CommandGroup>
            )}
            {enums.length > 0 && (
              <CommandGroup heading={t("type.enums")}>
                {enums.map((e) => (
                  <CommandItem key={e.id} value={e.id} onSelect={() => pick(e.id)} className="font-mono text-xs">
                    {e.id}
                    {value === e.id && <Check className="ml-auto size-3.5" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading={t("type.builtIn", { dialect: dialect === "postgres" ? "PostgreSQL" : dialect === "mysql" ? "MySQL" : "SQLite" })}>
              {builtIn.map((ty) => (
                <CommandItem key={ty} value={ty} onSelect={() => pick(ty)} className="font-mono text-xs">
                  {ty}
                  {value === ty && <Check className="ml-auto size-3.5" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
