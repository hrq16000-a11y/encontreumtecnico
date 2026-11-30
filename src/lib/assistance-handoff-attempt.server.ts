/**
 * STAGED server-only adapter. No import from a route, job or production UI.
 * Enable only after the SQL proposal, least-privilege server RPC transport,
 * hosted QA and rollout/rollback are explicitly approved.
 */
import { HANDOFF_RECEIPT_FORMAT } from "./assistance-handoff-receipt";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type AttemptOutcome = "disabled" | "recorded" | "not_recorded" | "unavailable";
type RecordAttempt = (input: { _request_id: string; _receipt: string }) => Promise<{ data: unknown; error: unknown }>;

/** No automatic retry, service key, raw backend response or caller data in logs.
 * "recorded" represents only a persisted attempt, never message delivery.
 * The future public handler must return a generic result, without row details;
 * the receipt, not the UUID alone, is the scoped capability.
 */
export async function recordAssistanceHandoffAttempt(
  enabled: boolean,
  requestId: unknown,
  receipt: unknown,
  record: RecordAttempt,
): Promise<AttemptOutcome> {
  if (enabled !== true) return "disabled";
  if (typeof requestId !== "string" || !UUID.test(requestId) ||
      typeof receipt !== "string" || !HANDOFF_RECEIPT_FORMAT.test(receipt)) return "not_recorded";
  try {
    const response = await record({ _request_id: requestId, _receipt: receipt });
    if (response.error) return "unavailable";
    if (response.data === true) return "recorded";
    if (response.data === false) return "not_recorded";
    return "unavailable";
  } catch {
    return "unavailable";
  }
}
