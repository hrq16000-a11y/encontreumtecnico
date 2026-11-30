import { afterEach, describe, expect, it, vi } from "vitest";
import { withDeadline } from "./with-deadline";

afterEach(() => vi.useRealTimers());

describe("withDeadline", () => {
  it("rejeita uma consulta que não resolve dentro do prazo", async () => {
    vi.useFakeTimers();
    const pending = new Promise<never>(() => {});
    const result = withDeadline(pending, 100, "consulta excedeu o prazo");
    const rejection = expect(result).rejects.toThrow("consulta excedeu o prazo");
    await vi.advanceTimersByTimeAsync(100);
    await rejection;
  });

  it("limpa o timer quando a consulta resolve antes do prazo", async () => {
    vi.useFakeTimers();
    await expect(withDeadline(Promise.resolve("ok"), 100, "timeout")).resolves.toBe("ok");
    expect(vi.getTimerCount()).toBe(0);
  });
});
