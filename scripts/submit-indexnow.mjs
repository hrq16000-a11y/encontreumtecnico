import { pathToFileURL } from "node:url";

export const SITE = "https://www.encontreumtecnico.com.br";
export const INDEXNOW_KEY = "6e08c430d13f64db42ca7f4869674b1d";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const MAX_URLS_PER_RUN = 100;

const PRIVATE_PREFIXES = [
  "/admin",
  "/entrar",
  "/login",
  "/redefinir-senha",
  "/area-cliente",
  "/area-tecnico",
  "/reivindicar-cadastro",
  "/acesso-contato",
  "/solicitacao",
  "/solicitacoes",
  "/api",
  "/auth",
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((prefix) =>
    pathname === prefix || pathname.startsWith(prefix + "/"),
  );
}

export function parseSubmittedUrls(raw, { site = SITE, maxUrls = MAX_URLS_PER_RUN } = {}) {
  const entries = String(raw ?? "")
    .split(/[\r\n,]+/)
    .map((value) => value.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    throw new Error("Informe ao menos uma URL pública para notificação.");
  }

  const urls = new Set();
  for (const entry of entries) {
    let url;
    try {
      url = new URL(entry);
    } catch {
      throw new Error("URL inválida: " + entry);
    }

    if (url.protocol !== "https:" || url.origin !== site || url.username || url.password) {
      throw new Error("Somente URLs HTTPS do domínio canônico são permitidas: " + entry);
    }
    if (url.search || url.hash) {
      throw new Error("URLs com parâmetros ou fragmentos não são aceitas: " + entry);
    }
    if (isPrivatePath(url.pathname)) {
      throw new Error("Rota privada ou operacional bloqueada: " + url.pathname);
    }

    urls.add(url.href);
    if (urls.size > maxUrls) {
      throw new Error("Limite operacional de " + maxUrls + " URLs por envio excedido.");
    }
  }

  return [...urls];
}

function extractLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)]
    .map((match) => match[1].trim());
}

async function fetchText(fetchImpl, url, label) {
  const response = await fetchImpl(url, {
    headers: { accept: "application/xml, text/plain;q=0.9, */*;q=0.1" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(label + " indisponível (HTTP " + response.status + ").");
  }
  return response.text();
}

export async function getLiveSitemapUrls(fetchImpl = fetch, site = SITE) {
  const indexXml = await fetchText(fetchImpl, site + "/sitemap.xml", "Índice de sitemap");
  const sitemapLocations = extractLocs(indexXml);
  if (sitemapLocations.length === 0) {
    throw new Error("O índice de sitemap não contém sitemaps filhos.");
  }

  const childUrls = sitemapLocations.map((location) => {
    const url = new URL(location);
    if (url.origin !== site || url.protocol !== "https:" ||
        !url.pathname.startsWith("/sitemaps/") || !url.pathname.endsWith(".xml") ||
        url.search || url.hash) {
      throw new Error("O índice contém um sitemap fora do host/caminho esperado.");
    }
    return url.href;
  });

  const sitemapXmls = await Promise.all(
    [...new Set(childUrls)].map((url) => fetchText(fetchImpl, url, "Sitemap filho")),
  );
  const liveUrls = new Set();

  for (const xml of sitemapXmls) {
    for (const location of extractLocs(xml)) {
      let url;
      try {
        url = new URL(location);
      } catch {
        throw new Error("O sitemap contém uma URL inválida.");
      }
      if (url.origin !== site || url.protocol !== "https:" || url.search || url.hash) {
        throw new Error("O sitemap contém URL fora do domínio canônico ou não canônica.");
      }
      liveUrls.add(url.href);
    }
  }

  return liveUrls;
}

export async function submitIndexNow(rawUrls, {
  fetchImpl = fetch,
  site = SITE,
  key = INDEXNOW_KEY,
  endpoint = INDEXNOW_ENDPOINT,
} = {}) {
  const urls = parseSubmittedUrls(rawUrls, { site });
  const keyLocation = site + "/" + key + ".txt";

  const hostedKey = (await fetchText(fetchImpl, keyLocation, "Arquivo de verificação IndexNow")).trim();
  if (hostedKey !== key) {
    throw new Error("O arquivo público de verificação IndexNow não corresponde à chave configurada.");
  }

  const liveSitemapUrls = await getLiveSitemapUrls(fetchImpl, site);
  const missing = urls.filter((url) => !liveSitemapUrls.has(url));
  if (missing.length) {
    throw new Error(
      "Envio bloqueado: " + missing.length +
      " URL(s) não constam nos sitemaps públicos atuais. Revise a URL antes de tentar novamente.",
    );
  }

  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(site).hostname,
      key,
      keyLocation,
      urlList: urls,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (response.status !== 200 && response.status !== 202) {
    throw new Error("IndexNow recusou o envio (HTTP " + response.status + ").");
  }

  return {
    status: response.status,
    submittedCount: urls.length,
    sitemapCount: liveSitemapUrls.size,
    keyLocation,
  };
}

const isMain = process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const rawUrls = process.env.INDEXNOW_URLS || process.argv.slice(2).join("\n");
  try {
    const result = await submitIndexNow(rawUrls);
    console.log(
      "IndexNow recebeu " + result.submittedCount + " URL(s) (HTTP " +
      result.status + "). URLs públicas conferidas no sitemap: " + result.sitemapCount + ".",
    );
    console.log("Recebimento confirmado; indexação ou posicionamento não são garantidos.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Falha no envio IndexNow.");
    process.exitCode = 1;
  }
}
