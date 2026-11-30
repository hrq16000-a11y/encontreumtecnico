/**
 * Staged receipt for the canonical contact-message handoff. No storage or I/O.
 * The raw value must remain in the current intake's memory; only the hash
 * belongs in the existing INSERT. Never put the receipt in a URL, analytics,
 * draft storage, WhatsApp text, logs or an administrative export.
 */
export const HANDOFF_RECEIPT_FORMAT = /^[a-f0-9]{64}$/;
type ReceiptCrypto = Pick<Crypto, "getRandomValues" | "subtle">;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

export async function createAssistanceHandoffReceipt(provider: ReceiptCrypto = globalThis.crypto): Promise<{ receipt: string; hash: string }> {
  const receipt = toHex(provider.getRandomValues(new Uint8Array(32)));
  const hash = toHex(new Uint8Array(await provider.subtle.digest("SHA-256", new TextEncoder().encode(receipt))));
  return { receipt, hash };
}
