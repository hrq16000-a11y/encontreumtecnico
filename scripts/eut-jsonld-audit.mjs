// EUT contract validator: no network, writes, private values or third-party code.
// The caller supplies a parsed HTML document (scripting disabled).
const SCHEMA = new Set(["https://schema.org", "https://schema.org/", "http://schema.org", "http://schema.org/"]);
const targeted = new Set(["Article", "FAQPage", "BreadcrumbList", "CollectionPage", "Organization", "WebSite"]);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const types = value => Array.isArray(value?.["@type"]) ? value["@type"] : [value?.["@type"]];
const normalized = value => String(value ?? "").replace(/\s+/gu, " ").trim();
function httpsUrl(value) {
  if (!nonempty(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch { return null; }
}
function isoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Local SEO contract, not a complete Schema.org vocabulary/reasoner. */
export function auditJsonLdDocument(document, { canonical, requiredTypes = [], forbiddenTypes = [], checkVisibleFaq = false } = {}) {
  const errors = [];
  const counts = new Map();
  const seenTypedIds = new Set();
  const canonicalUrl = httpsUrl(canonical);
  if (!canonicalUrl) return { errors: ["canonical inválido na configuração"], counts: {}, scripts: 0 };
  const sameOrigin = value => httpsUrl(value)?.origin === canonicalUrl.origin;
  const check = (condition, path, rule) => { if (!condition) errors.push(path + ": " + rule); };
  const scripts = Array.from(document.querySelectorAll("script")).filter(script =>
    script.getAttribute("type")?.trim().toLowerCase() === "application/ld+json",
  );
  const validateContext = (node, path, inherited = false) => {
    const valid = node["@context"] === undefined ? inherited : SCHEMA.has(node["@context"]);
    check(valid, path, "@context Schema.org ausente/incorreto");
    return valid;
  };
  function validateNode(node, path, context, graphMember = false) {
    if (Array.isArray(node)) {
      node.forEach((child, index) => validateNode(child, path + "[" + index + "]", context, graphMember));
      return;
    }
    if (typeof node === "string") {
      check(!/\b(?:wa\.me\/|api\.whatsapp\.com\/|tel:|mailto:)/i.test(node), path, "link de contato privado");
      return;
    }
    if (!object(node)) return;
    const localContext = node["@context"] === undefined ? context : validateContext(node, path, context);
    const nodeTypes = types(node).filter(nonempty);
    if (node["@type"] !== undefined) check(nodeTypes.length > 0 && nodeTypes.length === types(node).length, path, "@type inválido");
    if (graphMember) check(nodeTypes.length > 0 || Array.isArray(node["@graph"]), path, "nó de grafo sem tipo");
    if (node["@graph"] !== undefined) check(Array.isArray(node["@graph"]) && node["@graph"].length > 0 && node["@graph"].every(object), path, "@graph inválido");
    if (nodeTypes.length) {
      check(localContext, path, "@context Schema.org ausente/incorreto");
      for (const type of nodeTypes) counts.set(type, (counts.get(type) ?? 0) + 1);
      if (node["@id"] !== undefined) {
        check(sameOrigin(node["@id"]), path, "@id não é HTTPS canônico do portal");
        check(!seenTypedIds.has(node["@id"]), path, "@id tipado duplicado");
        seenTypedIds.add(node["@id"]);
      }
    }
    const has = type => nodeTypes.includes(type);
    if (has("Article")) {
      check(nonempty(node.headline), path, "Article.headline ausente");
      check(nonempty(node.description), path, "Article.description ausente");
      check(isoDate(node.datePublished) && isoDate(node.dateModified) && node.dateModified >= node.datePublished, path, "Article datas inválidas");
      check(sameOrigin(node.image), path, "Article.image inválida");
      check(node["@id"] === canonical + "#orientacoes-da-especialidade" && node.isPartOf?.["@id"] === canonical, path, "Article identidade/canonical divergente");
      check(types(node.publisher).includes("Organization") && nonempty(node.publisher?.name), path, "Article.publisher ausente");
    }
    if (has("FAQPage")) {
      check(node["@id"] === canonical + "#perguntas-frequentes" && node.isPartOf?.["@id"] === canonical, path, "FAQPage identidade/canonical divergente");
      check(Array.isArray(node.mainEntity) && node.mainEntity.length > 0, path, "FAQPage.mainEntity ausente");
      const questions = new Set();
      const pairs = [];
      for (const [i, question] of (Array.isArray(node.mainEntity) ? node.mainEntity : []).entries()) {
        const at = path + ".mainEntity[" + i + "]";
        const correct = types(question).includes("Question") && nonempty(question?.name)
          && types(question?.acceptedAnswer).includes("Answer") && nonempty(question?.acceptedAnswer?.text);
        check(correct, at, "Question/acceptedAnswer obrigatórios");
        if (!correct) continue;
        const name = normalized(question.name);
        const key = name.toLocaleLowerCase("pt-BR");
        check(!questions.has(key), at, "pergunta duplicada");
        questions.add(key);
        pairs.push([name, normalized(question.acceptedAnswer.text)]);
      }
      if (checkVisibleFaq) {
        const section = document.getElementById("perguntas-frequentes")?.closest("section");
        const visible = Array.from(section?.querySelectorAll("details") ?? []).map(detail => [
          normalized(detail.querySelector("summary span")?.textContent),
          normalized(detail.querySelector("p")?.textContent),
        ]);
        check(Boolean(section) && JSON.stringify(visible) === JSON.stringify(pairs), path, "FAQPage diverge do conteúdo visível");
      }
    }
    if (has("BreadcrumbList")) {
      const items = Array.isArray(node.itemListElement) ? node.itemListElement : [];
      check(items.length >= 2, path, "BreadcrumbList requer pelo menos dois itens");
      items.forEach((item, i) => {
        check(types(item).includes("ListItem") && item.position === i + 1 && nonempty(item.name) && sameOrigin(item.item),
          path + ".itemListElement[" + i + "]", "ListItem: posição, nome e URL canônica obrigatórios");
      });
      check(items.at(-1)?.item === canonical, path, "BreadcrumbList item final divergente");
    }
    if (has("CollectionPage")) {
      check(node["@id"] === canonical && node.url === canonical && nonempty(node.name) && nonempty(node.description), path, "CollectionPage identidade/canonical ou conteúdo inválido");
    }
    if (has("WebSite") || has("Organization")) {
      check(nonempty(node.name), path, "name ausente");
      if (node.url !== undefined || graphMember) check(sameOrigin(node.url), path, "url do portal ausente/incorreta");
    }
    // Never log payload content or arbitrary key names from a page. Reject
    // unexpected private contact fields in the public graph.
    for (const [i, [key, value]] of Object.entries(node).entries()) {
      check(!/^(telephone|contactPhone|contact_phone|email|address)$/i.test(key), path, "campo de contato/endereço não autorizado");
      if (typeof value === "string") {
        check(!/\b(?:wa\.me\/|api\.whatsapp\.com\/|tel:|mailto:)/i.test(value), path, "link de contato privado");
      } else if (object(value) || Array.isArray(value)) {
        validateNode(value, path + ".campo[" + i + "]", localContext, key === "@graph");
      }
    }
  }
  scripts.forEach((script, index) => {
    const path = "JSON-LD[" + index + "]";
    let value;
    try { value = JSON.parse(script.textContent ?? ""); }
    catch { errors.push(path + ": JSON inválido"); return; }
    const roots = Array.isArray(value) ? value : [value];
    check(roots.length > 0, path, "documento JSON-LD vazio");
    roots.forEach((root, i) => {
      const at = path + "[" + i + "]";
      if (!object(root)) { errors.push(at + ": objeto JSON-LD obrigatório"); return; }
      check(types(root).some(nonempty) || (Array.isArray(root["@graph"]) && root["@graph"].length > 0), at, "tipo/grafo ausente");
      validateContext(root, at);
      validateNode(root, at, SCHEMA.has(root["@context"]));
    });
  });
  for (const type of requiredTypes) check(counts.has(type), "página", type + " ausente");
  for (const type of forbiddenTypes) check(!counts.has(type), "página", type + " indevido");
  for (const type of targeted) {
    // Organization/WebSite can legitimately occur as publisher/isPartOf within
    // the Article/CollectionPage; only page entities are unique.
    if (type !== "Organization" && type !== "WebSite") check((counts.get(type) ?? 0) <= 1, "página", type + " duplicado");
  }
  return { errors, counts: Object.fromEntries(counts), scripts: scripts.length };
}
