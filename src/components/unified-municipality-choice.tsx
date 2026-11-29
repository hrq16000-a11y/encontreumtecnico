import { useMemo } from "react";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { useNationalMunicipalities } from "@/hooks/use-national-municipalities";
import { exactMunicipality, type LocalityOption } from "@/lib/service-locality";
import type { ChoiceOption } from "@/lib/searchable-options";

export function UnifiedMunicipalityChoice({ id, city, uf, onChange }: {
  id: string; city: string; uf: string;
  onChange: (city: string, uf: string, municipalityId: number) => void;
}) {
  const { items, error, loading, retry } = useNationalMunicipalities();
  const options = useMemo(() => items.map(item => ({value: String(item.id), label: item.name + "/" + item.uf, keywords: item.name + " " + item.uf})), [items]);
  const selected = exactMunicipality(items, city && uf ? city + "/" + uf : "");
  // Existing location is readable while the optional national catalogue loads.
  const display = selected ? options : city && uf ? [{ value: "current", label: city + "/" + uf }, ...options] : options;
  function autoSelect(query: string, _options: readonly ChoiceOption[]) {
    const found = exactMunicipality(items, query);
    return found ? String(found.id) : undefined;
  }
  function choose(value: string) {
    const item: LocalityOption | undefined = items.find(row => String(row.id) === value);
    if (item) onChange(item.name, item.uf, item.id);
  }
  return <div className="min-w-0">
    <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor={id}>Localidade</label>
    <SearchableChoice id={id} value={selected ? String(selected.id) : city && uf ? "current" : ""} options={display}
      autoSelectExact={autoSelect} clearOnEdit={false} placeholder="Ex.: Curitiba ou Florianópolis"
      onChange={choose} className="min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
    {loading && <p role="status" className="mt-1 text-xs text-muted-foreground">Consultando municípios…</p>}
    {error && <p role="alert" className="mt-1 text-xs text-muted-foreground">Catálogo temporariamente indisponível. Sua região atual permanece. <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={retry}>Tentar novamente</button></p>}
    {!loading && !error && <p className="mt-1 text-xs text-muted-foreground">O estado é preenchido automaticamente. Só cidades com nomes iguais precisam de confirmação.</p>}
  </div>;
}
