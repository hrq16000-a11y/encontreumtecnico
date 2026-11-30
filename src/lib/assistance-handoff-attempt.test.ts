import { createHash, webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createAssistanceHandoffReceipt } from "./assistance-handoff-receipt";
import { recordAssistanceHandoffAttempt } from "./assistance-handoff-attempt.server";

const id = "00000000-0000-4000-8000-000000000021";
const receipt = "a".repeat(64);

describe("staged canonical WhatsApp attempt receipt", () => {
  it("generates a random 256-bit receipt and compatible ASCII SHA-256 hash", async () => {
    const a = await createAssistanceHandoffReceipt(webcrypto as unknown as Crypto);
    const b = await createAssistanceHandoffReceipt(webcrypto as unknown as Crypto);
    expect(a.receipt).toMatch(/^[a-f0-9]{64}$/);
    expect(a.hash).toBe(createHash("sha256").update(a.receipt, "utf8").digest("hex"));
    expect(b.receipt).not.toBe(a.receipt);
    expect(a.hash).not.toBe(a.receipt);
  });
  it("does not invoke the backend without explicit enablement or valid receipt and protocol", async () => {
    const rpc = vi.fn();
    expect(await recordAssistanceHandoffAttempt(false, id, receipt, rpc)).toBe("disabled");
    for (const [badId, badReceipt] of [[id,""], ["invalid",receipt], [id,receipt+"\n"], [id,null]]) {
      expect(await recordAssistanceHandoffAttempt(true,badId,badReceipt,rpc)).toBe("not_recorded");
    }
    expect(rpc).not.toHaveBeenCalled();
  });
  it("accepts only a boolean acknowledgement on the exact protocol and receipt", async () => {
    const rpc = vi.fn().mockResolvedValue({data:true,error:null});
    expect(await recordAssistanceHandoffAttempt(true,id,receipt,rpc)).toBe("recorded");
    expect(rpc).toHaveBeenCalledExactlyOnceWith({_request_id:id,_receipt:receipt});
    rpc.mockResolvedValueOnce({data:false,error:null});
    expect(await recordAssistanceHandoffAttempt(true,id,receipt,rpc)).toBe("not_recorded");
    rpc.mockResolvedValueOnce({data:{recorded:true},error:null});
    expect(await recordAssistanceHandoffAttempt(true,id,receipt,rpc)).toBe("unavailable");
  });
  it("does not retry or propagate backend details on uncertain acknowledgement", async () => {
    const rpc=vi.fn().mockRejectedValue(new Error("sensitive backend details"));
    expect(await recordAssistanceHandoffAttempt(true,id,receipt,rpc)).toBe("unavailable");
    expect(rpc).toHaveBeenCalledTimes(1);
    rpc.mockResolvedValueOnce({data:true,error:{code:"error"}});
    expect(await recordAssistanceHandoffAttempt(true,id,receipt,rpc)).toBe("unavailable");
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
