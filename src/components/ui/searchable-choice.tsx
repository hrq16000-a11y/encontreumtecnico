import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import { normalizeChoice, rankChoices, type ChoiceOption } from "@/lib/searchable-options";
import { Button } from "@/components/ui/button";

interface SearchableChoiceProps {
  id: string;
  value: string;
  options: readonly ChoiceOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  onCustom?: (text: string) => void;
  customLabel?: string;
  /** Optional fields keep the confirmed value while browsing; commit changes only explicitly. */
  clearOnEdit?: boolean;
  /** Opt-in automatic commitment of a unique exact match, never a guessed prefix. */
  autoSelectExact?: (query: string, options: readonly ChoiceOption[]) => string | undefined;
  /** Optional explicit query observer, used by the locality field for postal lookup. */
  onQueryEdit?: (query: string) => void;
  isExternalQuery?: (query: string) => boolean;
  /** Optional domain-specific suggestions; the default remains literal ranking. */
  rankOptions?: (options: readonly ChoiceOption[], query: string) => ChoiceOption[];
}

// Keep a text query separate from the explicit, canonical selection. Never
// silently replace a choice with an approximate match or keep a stale ID.
export function SearchableChoice({ id, value, options, onChange, placeholder = "Digite para pesquisar", className, onCustom, customLabel = "Usar outra opção", clearOnEdit = true, rankOptions = rankChoices, autoSelectExact, onQueryEdit, isExternalQuery }: SearchableChoiceProps) {
  const selected = options.find(option => option.value === value);
  const label = selected?.displayLabel ?? selected?.label ?? "";
  const [query, setQuery] = useState(label);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const results = rankOptions(options, editing ? query : "");
  const custom = Boolean(onCustom && editing && query.trim() && !results.some(option => normalizeChoice(option.label) === normalizeChoice(query)));
  const count = results.length + Number(custom);
  const listId = id + "-choices";
  const external = Boolean(editing && isExternalQuery?.(query));
  const showOptions = open && !external;

  useEffect(() => {
    if (!editing) setQuery(label);
  }, [label, editing]);
  useEffect(() => {
    if (open && active >= 0) list.current?.querySelector<HTMLElement>('[data-choice-index="' + active + '"]')?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
  }, [active, open]);

  useEffect(() => {
    if (!autoSelectExact || !editing || !query.trim() || external) return;
    const timer = window.setTimeout(() => {
      const exact = autoSelectExact(query, options);
      const option = exact && options.find(item => item.value === exact);
      if (!option) return;
      if (option.value !== value) onChange(option.value);
      setQuery(option.displayLabel ?? option.label);
      setEditing(false); setOpen(false); setActive(-1);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [autoSelectExact, editing, query, options, value, onChange, external]);

  function commit(index: number) {
    const option = results[index];
    if (option) {
      setQuery(option.displayLabel ?? option.label);
      onChange(option.value);
    } else if (custom && index === results.length) {
      onCustom?.(query.trim().slice(0, 100));
      setQuery("");
    } else return;
    input.current?.focus({ preventScroll: true });
    setEditing(false);
    setOpen(false);
    setActive(-1);
  }

  return <div className="relative min-w-0" data-searchable-choice>
    <div className="relative">
      <input ref={input} id={id} autoComplete="off" type="text" role="combobox"
        aria-autocomplete="list" aria-expanded={showOptions} aria-controls={showOptions ? listId : undefined}
        aria-activedescendant={showOptions && active >= 0 && active < count ? listId + "-" + active : undefined}
        data-choice-value={value} className={(className ?? "") + " pr-12"}
        value={query} maxLength={140} placeholder={placeholder}
        onFocus={e => { setOpen(true); setActive(-1); e.currentTarget.select(); }}
        onClick={() => setOpen(true)}
        onBlur={() => { if (editing && autoSelectExact && !external) { const exact = autoSelectExact(query, options); if (exact && exact !== value) onChange(exact); } setOpen(false); setActive(-1); if (!clearOnEdit) setEditing(false); }}
        onChange={e => { onQueryEdit?.(e.target.value); setQuery(e.target.value); setEditing(true); setOpen(true); setActive(-1); if (clearOnEdit && value) onChange(""); }}
        onKeyDown={e => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !external) {
            e.preventDefault(); setOpen(true);
            if (count) setActive(previous => e.key === "ArrowDown" ? (previous + 1) % count : (previous < 0 ? count - 1 : (previous - 1 + count) % count));
          } else if (e.key === "Enter" && (open || external)) {
            e.preventDefault();
            if (external) return;
            const exact = results.filter(option => normalizeChoice(option.label) === normalizeChoice(query) || normalizeChoice(option.displayLabel ?? option.label) === normalizeChoice(query));
            if (active >= 0 && active < count) commit(active);
            else if (exact.length === 1 && exact[0]) commit(results.indexOf(exact[0]));
            else if (count === 1) commit(0);
          } else if (e.key === "Escape" && open) {
            e.preventDefault(); e.stopPropagation(); onQueryEdit?.(""); setOpen(false); setActive(-1); if (!clearOnEdit) setEditing(false);
          }
        }}
      />
      <Button variant="ghost" type="button" aria-label={open ? "Ocultar sugestões" : "Mostrar sugestões"} tabIndex={-1}
        className="absolute inset-y-1 right-0 h-auto min-h-11 w-12 text-muted-foreground"
        onMouseDown={e => e.preventDefault()}
        onClick={() => { if (open) { setOpen(false); setActive(-1); } else { input.current?.focus({ preventScroll: true }); setOpen(true); } }}>
        <ChevronDown aria-hidden="true" className="size-4" />
      </Button>
    </div>
    {showOptions && <div className="absolute inset-x-0 top-full z-50 mt-1 rounded-lg border border-border bg-popover text-popover-foreground shadow-soft" data-choice-suggestions>
      <p className="px-3 pt-2 text-xs text-muted-foreground">{editing ? "Selecione uma sugestão" : "Digite para filtrar as opções"}</p>
      <div ref={list} id={listId} role="listbox" aria-label="Sugestões" className="max-h-56 overflow-y-auto overscroll-contain p-1">
        {results.map((option, i) => <div key={option.value} id={listId + "-" + i} data-choice-index={i} data-option-value={option.value}
          role="option" aria-selected={active === i || (active < 0 && value === option.value)}
          onMouseDown={e => e.preventDefault()} onClick={() => commit(i)}
          className={"flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm " + (active === i ? "bg-primary/10 text-primary" : "hover:bg-muted")}>
          <span className="min-w-0 break-words"><span className="block font-medium">{option.label}</span>{option.detail && <span className="block text-xs text-muted-foreground">{option.detail}</span>}</span>
          {value === option.value && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
        </div>)}
        {custom && <div id={listId + "-" + results.length} data-choice-index={results.length} data-option-value="__custom"
          role="option" aria-selected={active === results.length} onMouseDown={e => e.preventDefault()} onClick={() => commit(results.length)}
          className={"min-h-12 cursor-pointer rounded-lg px-3 py-3 text-sm font-semibold text-primary break-words " + (active === results.length ? "bg-primary/10" : "hover:bg-muted")}>{customLabel}: “{query.trim()}”</div>}
      </div>
      {count === 0 && <p role="status" className="px-3 pb-3 text-sm text-muted-foreground">Nenhuma opção encontrada. Tente outro termo.</p>}
    </div>}
    {editing && !value && !open && query.trim() && <p className="mt-1 text-xs text-muted-foreground">Confirme uma sugestão para continuar.</p>}
  </div>;
}
