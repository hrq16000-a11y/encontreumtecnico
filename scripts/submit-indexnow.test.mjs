// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  MAX_URLS_PER_RUN,
  SITE,
  parseSubmittedUrls,
  submitIndexNow,
} from "./submit-indexnow.mjs";

const keyLocation = SITE + "/" + INDEXNOW_KEY + ".txt";
const sitemapIndexUrl = SITE + "/sitemap.xml";
const childSitemapUrl = SITE + "/sitemaps/base.xml";
const pageOne = SITE + "/";
const pageTwo = SITE + "/servicos/computadores";

function response(status, body = "") {
  return {
    status,
    ok: status >= 200 && status < 300,
    text: async () => body,
  };
}

function successfulFetch({ apiStatus = 202, listedUrls = [pageOne, pageTwo], hostedKey = INDEXNOW_KEY } = {}) {
  return vi.fn(async (input, options = {}) => {
    const url = String(input);
    if (url === keyLocation) return response(200, hostedKey);
    if (url === sitemapIndexUrl) {
      return response(200, '<sitemapindex><sitemap><loc>' + childSitemapUrl + '</loc></sitemap></sitemapindex>');
    }
    if (url === childSitemapUrl) {
      return response(200, '<urlset>' + listedUrls.map((item) => '<url><loc>' + item + '</loc></url>').join("") + '</urlset>');
    }
    if (url === INDEXNOW_ENDPOINT) return response(apiStatus);
    throw new Error("Unexpected request: " + url);
  });
}

describe("IndexNow com submissão controlada", () => {
  it("normaliza e deduplica URLs canônicas do domínio", () => {
    expect(parseSubmittedUrls(pageOne + "\n" + pageOne + "\n" + pageTwo))
      .toEqual([pageOne, pageTwo]);
  });

  it("bloqueia hosts externos, parâmetros, fragmentos e rotas privadas", () => {
    expect(() => parseSubmittedUrls("https://example.com/page")).toThrow(/domínio canônico/);
    expect(() => parseSubmittedUrls(pageTwo + "?utm_source=x")).toThrow(/parâmetros/);
    expect(() => parseSubmittedUrls(pageTwo + "#faq")).toThrow(/parâmetros/);
    expect(() => parseSubmittedUrls(SITE + "/admin")).toThrow(/bloqueada/);
    expect(() => parseSubmittedUrls(SITE + "/area-cliente")).toThrow(/bloqueada/);
  });

  it("limita cada execução a 100 URLs únicas", () => {
    const urls = Array.from({ length: MAX_URLS_PER_RUN + 1 }, (_, i) =>
      SITE + "/tecnicos/profissional-" + i,
    );
    expect(() => parseSubmittedUrls(urls.join("\n"))).toThrow(/Limite operacional/);
  });

  it("confere chave pública e presença no sitemap antes de enviar um único POST", async () => {
    const fetchImpl = successfulFetch();
    const result = await submitIndexNow(pageOne + "\n" + pageTwo, { fetchImpl });

    expect(result.status).toBe(202);
    expect(result.submittedCount).toBe(2);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    const [endpoint, options] = fetchImpl.mock.calls[3];
    expect(endpoint).toBe(INDEXNOW_ENDPOINT);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      host: "www.encontreumtecnico.com.br",
      key: INDEXNOW_KEY,
      keyLocation,
      urlList: [pageOne, pageTwo],
    });
  });

  it("não envia URLs ausentes do sitemap público", async () => {
    const fetchImpl = successfulFetch({ listedUrls: [pageOne] });
    await expect(submitIndexNow(pageTwo, { fetchImpl })).rejects.toThrow(/não constam nos sitemaps/);
    expect(fetchImpl).not.toHaveBeenCalledWith(INDEXNOW_ENDPOINT, expect.anything());
  });

  it("bloqueia chave pública divergente e respostas recusadas pelo endpoint", async () => {
    const wrongKeyFetch = successfulFetch({ hostedKey: "outra-chave" });
    await expect(submitIndexNow(pageOne, { fetchImpl: wrongKeyFetch })).rejects.toThrow(/não corresponde/);
    expect(wrongKeyFetch).toHaveBeenCalledTimes(1);

    const rejectedFetch = successfulFetch({ apiStatus: 429 });
    await expect(submitIndexNow(pageOne, { fetchImpl: rejectedFetch })).rejects.toThrow(/HTTP 429/);
  });
});
