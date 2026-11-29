import { isServiceModality, type ServiceModality } from "./service-modality-contract";
/** Existing optional analytics bridge. No user-entered strings or identifiers
 * are forwarded. Consent is checked at the moment of each semantic event. */
export function analyticsAllowed(raw: string | null): boolean {
  try { return raw !== null && JSON.parse(raw).analytics === true; } catch { return false; }
}

export function discoveryAnalyticsAllowed(): boolean {
  try { return typeof window !== "undefined" && analyticsAllowed(window.localStorage.getItem("eut-cookie-consent")); }
  catch { return false; }
}

export type DiscoveryEvent =
  | "search_started" | "search_completed" | "search_no_results"
  | "triage_started" | "triage_completed" | "specialty_suggested" | "specialty_confirmed"
  | "location_selected" | "service_modality_selected" | "technician_profile_viewed"
  | "contact_funnel_opened" | "contact_funnel_step_completed" | "contact_funnel_completed"
  | "request_created" | "whatsapp_clicked";

type DiscoveryProperties = {
  modality?: ServiceModality;
  step?: number;
  record_kind?: "contact_message" | "service_request";
  local_only?: boolean;
  has_alternatives?: boolean;
  has_specialty?: boolean;
  has_city?: boolean;
};

export function trackDiscoveryEvent(event: DiscoveryEvent, props: DiscoveryProperties = {}): void {
  if (!discoveryAnalyticsAllowed()) return;
  // Deliberate runtime allowlist: never spread caller-supplied properties.
  const safe: Record<string, boolean | number | string> = {};
  if (event === "contact_funnel_step_completed" && typeof props.step === "number" && Number.isInteger(props.step) && props.step >= 1 && props.step <= 3) safe["step"] = props.step;
  if ((event === "request_created" || event === "whatsapp_clicked") && (props.record_kind === "contact_message" || props.record_kind === "service_request")) safe["record_kind"] = props.record_kind;
  if (event === "service_modality_selected" && isServiceModality(props.modality)) safe["modality"] = props.modality;
  if (event === "search_started") {
    if (typeof props.has_specialty === "boolean") safe["has_specialty"] = props.has_specialty;
    if (typeof props.has_city === "boolean") safe["has_city"] = props.has_city;
  }
  if (event === "search_completed" || event === "search_no_results") {
    if (typeof props.local_only === "boolean") safe["local_only"] = props.local_only;
    if (typeof props.has_alternatives === "boolean") safe["has_alternatives"] = props.has_alternatives;
  }
  try { window.__lovableEvents?.track?.(`project.${event}`, safe); } catch { /* Analytics never blocks service. */ }
}
