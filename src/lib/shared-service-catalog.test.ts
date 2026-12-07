// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readSharedServiceCatalog } from "./shared-service-catalog.server";
const config = { enabled: "true", origin: "https://example.invalid", credential: "a".repeat(43) };
const payload = { mode: "synthetic-pilot", portal: { slug: "encontre-um-tecnico" },
  services: [{ slug: "cabeamento-rede", title: "Cabeamento", version: 1 }] };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
describe("catálogo compartilhado, piloto desativado", () => {
  it("não consulta por padrão ou com configuração insegura", async () => {
    const request = vi.fn<typeof fetch>();
    expect(await readSharedServiceCatalog({}, request)).toEqual({ status: "local", reason: "disabled" });
    expect(await readSharedServiceCatalog({ ...config, origin: "http://example.invalid" }, request)).toEqual({ status: "local", reason: "configuration" });
    expect(request).not.toHaveBeenCalled();
  });
  it("consulta apenas o catálogo, sem dados de atendimento", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(reply(payload));
    expect(await readSharedServiceCatalog(config, request)).toEqual({ status: "shared", services: payload.services });
    const [url, options] = request.mock.calls[0];
    expect(String(url)).toBe("https://example.invalid/api/portal");
    expect(options?.method).toBe("GET");
    expect(options?.body).toBeUndefined();
    expect(options?.redirect).toBe("error");
  });
  it("rejeita perfil incorreto e duplicatas", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(reply({ ...payload, portal: { slug: "outro" } }))
      .mockResolvedValueOnce(reply({ ...payload, services: [...payload.services, ...payload.services] }));
    expect((await readSharedServiceCatalog(config, request)).status).toBe("local");
    expect((await readSharedServiceCatalog(config, request)).status).toBe("local");
  });
  it("preserva fallback em falha de rede ou de autenticação", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(reply({}, 401));
    expect(await readSharedServiceCatalog(config, request)).toEqual({ status: "local", reason: "unavailable" });
    expect(await readSharedServiceCatalog(config, request)).toEqual({ status: "local", reason: "unavailable" });
  });
});
