import { SERVICE_MODALITIES, type ServiceModality } from "@/lib/service-modality-contract";

export function ServiceModalityFields({ value, onChange, disabled = false }: {
  value: ServiceModality[];
  onChange: (value: ServiceModality[]) => void;
  disabled?: boolean;
}) {
  return <fieldset disabled={disabled} className="min-w-0 space-y-2">
    <legend className="text-sm font-semibold text-foreground">Modalidades efetivamente oferecidas (opcional)</legend>
    <p className="text-xs leading-5 text-muted-foreground">Marque apenas o que oferece de fato. Sem seleção, a modalidade fica não informada. Reparo em bancada exige combinar a logística; não indique o endereço do técnico para visita do cliente.</p>
    <div className="grid gap-1 sm:grid-cols-2">
      {SERVICE_MODALITIES.map(({code,label}) => <label key={code} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm text-foreground has-checked:border-primary">
        <input type="checkbox" checked={value.includes(code)}
          onChange={event => onChange(event.target.checked ? [...value, code] : value.filter(item => item !== code))}
          className="h-5 w-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-primary" />
        {code === "bench" ? "Reparo em bancada (logística a combinar)" : label}
      </label>)}
    </div>
  </fieldset>;
}
