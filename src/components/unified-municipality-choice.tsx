import { useEffect, useMemo, useRef, useState } from "react";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { useNationalMunicipalities } from "@/hooks/use-national-municipalities";
import { exactMunicipality, type LocalityOption } from "@/lib/service-locality";
import { lookupPostalCandidate, postalCodeFromQuery, validatePostalCandidate, type PostalCandidate } from "@/lib/postal-locality";
import type { ChoiceOption } from "@/lib/searchable-options";

type PostalRequest = { code: string; version: number };

export function UnifiedMunicipalityChoice({ id, city, uf, onChange }: {
  id: string; city: string; uf: string;
  onChange: (city: string, uf: string, municipalityId: number, neighborhood?: string) => void;
}) {
  const { items, error, loading, retry } = useNationalMunicipalities();
  const options = useMemo(() => items.map(item => ({value: String(item.id), label: item.name + "/" + item.uf, keywords: item.name + " " + item.uf})), [items]);
  const selected = exactMunicipality(items, city && uf ? city + "/" + uf : "");
  const display = selected ? options : city && uf ? [{ value: "current", label: city + "/" + uf }, ...options] : options;
  const [postal, setPostal] = useState<PostalRequest | null>(null);
  const [candidate, setCandidate] = useState<{ request: PostalRequest; value: PostalCandidate } | null>(null);
  const [postalError, setPostalError] = useState("");
  const requestVersion = useRef(0);
  const selectArea = useRef(onChange);
  selectArea.current = onChange;

  function edit(query: string) {
    const version = ++requestVersion.current;
    const code = postalCodeFromQuery(query);
    setPostal(code ? { code, version } : null);
    setCandidate(null); setPostalError("");
  }
  useEffect(() => {
    if (!postal) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void lookupPostalCandidate(postal.code, controller.signal).then(value => {
        if (controller.signal.aborted || postal.version !== requestVersion.current) return;
        if (value) setCandidate({ request: postal, value });
        else { setPostal(null); setPostalError("CEP não localizado. Sua região anterior foi mantida."); }
      }).catch(() => {
        if (controller.signal.aborted || postal.version !== requestVersion.current) return;
        setPostal(null); setPostalError("Consulta de CEP indisponível. Sua região anterior foi mantida.");
      });
    }, 450);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [postal]);
  useEffect(() => {
    if (!candidate || candidate.request.version !== requestVersion.current || loading) return;
    const area = !error && validatePostalCandidate(candidate.value, items);
    setPostal(null); setCandidate(null);
    if (!area) { setPostalError("Não foi possível confirmar este CEP no catálogo IBGE. Sua região anterior foi mantida."); return; }
    requestVersion.current += 1;
    selectArea.current(area.city, area.uf, area.municipalityId, area.neighborhood);
  }, [candidate, items, error, loading]);

  function autoSelect(query: string, _options: readonly ChoiceOption[]) {
    const found = exactMunicipality(items, query);
    return found ? String(found.id) : undefined;
  }
  function choose(value: string) {
    const item: LocalityOption | undefined = items.find(row => String(row.id) === value);
    if (item) { edit(""); onChange(item.name, item.uf, item.id); }
  }
  return <div className="min-w-0">
    <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor={id}>Localidade</label>
    <SearchableChoice id={id} value={selected ? String(selected.id) : city && uf ? "current" : ""} options={display}
      autoSelectExact={autoSelect} clearOnEdit={false} placeholder="Ex.: Curitiba ou CEP"
      onQueryEdit={edit} isExternalQuery={query => /^\d[\d-]*$/.test(query.trim())}
      onChange={choose} className="min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
    {postal && <p role="status" className="mt-1 text-xs text-muted-foreground">Consultando CEP e confirmando município…</p>}
    {postalError && <p role="alert" className="mt-1 text-xs text-destructive">{postalError}</p>}
    {loading && !postal && <p role="status" className="mt-1 text-xs text-muted-foreground">Consultando municípios…</p>}
    {error && <p role="alert" className="mt-1 text-xs text-muted-foreground">Catálogo temporariamente indisponível. Sua região atual permanece. <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={retry}>Tentar novamente</button></p>}
    {!loading && !error && <p className="mt-1 text-xs text-muted-foreground">Cidade e UF são preenchidas automaticamente. Se preferir, digite um CEP: ao completar 8 dígitos, o ViaCEP sugere também o bairro. O CEP não é armazenado pelo portal.</p>}
  </div>;
}
