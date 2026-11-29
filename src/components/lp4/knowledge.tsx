import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpenText, ClipboardList } from "lucide-react";
import { FAQ } from "@/lib/faq";
import { getGuideArtwork } from "@/lib/guide-artwork";
import { getEnrichedServiceCategory } from "@/lib/service-catalog";

/** Editorial priority, not a demand ranking or a second catalogue. */
const FEATURED = ["computadores", "redes", "cftv", "impressoras"] as const;
const QUESTIONS = new Set<string>([
  "O que é o Encontre um Técnico?",
  "Os profissionais são verificados ou avaliados pelo portal?",
  "A plataforma intermedeia a negociação ou garante atendimento?",
  "O número do técnico fica público?",
]);

export function lp4GuideFor(category: string) {
  const entry = getEnrichedServiceCategory(category);
  return entry ? { category: entry.category, guide: entry.guide } : null;
}

const guides = FEATURED.flatMap(category => {
  const entry = lp4GuideFor(category);
  return entry ? [entry] : [];
});
const questions = FAQ.filter(item => QUESTIONS.has(item.q));
const contactPolicy = FAQ.find(item => item.q === "Qual é o valor de acesso ao contato?");

const budgetItems = [
  { label: "Serviço técnico", detail: "Diagnóstico, mão de obra e tempo necessário para resolver o problema." },
  { label: "Deslocamento e logística", detail: "Visita no endereço do cliente ou coleta e entrega, quando aplicáveis." },
  { label: "Peças e materiais", detail: "Itens, quantidades, compatibilidade e condições de substituição." },
] as const;

/** All editorial destinations already exist. Educational content is independent
 * of the availability of a technician or a live catalogue response. */
export function Lp4Knowledge() {
  const [featured, ...more] = guides;
  return <section className="lp4-container lp4-knowledge" aria-labelledby="lp4-knowledge-title">
    <div className="lp4-section-heading">
      <div><p className="lp4-kicker"><span aria-hidden="true">04 / </span>Conhecimento e transparência</p>
        <h2 id="lp4-knowledge-title">Antes de contratar, entenda.</h2></div>
      <p>Prepare seu pedido, compare o mesmo escopo e combine as condições diretamente com o profissional.</p>
    </div>
    <div className="lp4-knowledge-layout">
      <div className="lp4-guide-digest" aria-labelledby="lp4-guide-title">
        <div className="lp4-discovery-subhead"><h3 id="lp4-guide-title"><BookOpenText size={20} aria-hidden="true" /> Guias para decidir melhor</h3>
          <Link to="/guias" className="lp4-discovery-link">Todos os guias <ArrowRight size={16} aria-hidden="true" /></Link></div>
        {featured && <article className="lp4-guide-feature">
          <img src={getGuideArtwork(featured.category.slug).src} alt={getGuideArtwork(featured.category.slug).alt}
            width={1200} height={630} loading="lazy" decoding="async" />
          <div>
            <p className="lp4-kicker">{featured.category.name}</p>
            <h4><Link to="/servicos/$categoria" params={{categoria: featured.category.slug}}>{featured.guide.title}</Link></h4>
            <p>{featured.guide.description}</p>
          </div>
        </article>}
        <ul className="lp4-guide-list">
          {more.map(({category, guide}) => <li key={category.slug}>
            <Link to="/servicos/$categoria" params={{categoria: category.slug}}>
              <span><small>{category.name}</small><strong>{guide.title}</strong></span><ArrowRight size={18} aria-hidden="true" />
            </Link>
          </li>)}
        </ul>
        <p className="lp4-guide-context">Conteúdo editorial do portal, não diagnóstico ou disponibilidade de atendimento. Se houver risco ou necessidade de desmontagem, procure avaliação profissional. Consulte também a <Link to="/cobertura">cobertura por município</Link>.</p>
      </div>
      <article id="lp4-custos" className="lp4-budget-panel" tabIndex={-1} aria-labelledby="lp4-cost-title">
        <p className="lp4-kicker"><ClipboardList size={18} aria-hidden="true" /> Do pedido ao orçamento</p>
        <h3 id="lp4-cost-title">O que compõe o preço?</h3>
        <p>O valor do serviço é definido pelo profissional. Ainda não há faixas de reparo verificadas para estimar seu caso.</p>
        <dl>{budgetItems.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.detail}</dd></div>)}</dl>
        <div className="lp4-contact-policy">
          <h4>Acesso ao contato não é o valor do serviço</h4>
          <p>A cobrança e a liberação automática estão pausadas. A orientação da equipe não exige antecipação.</p>
          {contactPolicy && <details>
            <summary>Política de acesso quando estiver disponível</summary>
            <p>{contactPolicy.a}</p>
          </details>}
          <Link to="/como-funciona" className="lp4-knowledge-link">Entenda as condições do portal <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </article>
    </div>
    <section className="lp4-faq" aria-labelledby="lp4-faq-title">
      <div><p className="lp4-kicker">Respostas diretas</p><h3 id="lp4-faq-title">Antes de começar</h3>
        <p>Informação clara, sem prometer o que depende de avaliação e negociação.</p>
        <Link to="/faq" className="lp4-knowledge-link">Todas as perguntas frequentes <ArrowRight size={16} aria-hidden="true" /></Link></div>
      <div className="lp4-faq-list">
        {questions.map(item => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}
      </div>
    </section>
  </section>;
}
