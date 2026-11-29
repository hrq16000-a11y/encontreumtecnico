// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { resolvePublicHelpContext } from "./public-help-context";
import { saveTriageDraft } from "./triage-draft";

const cityPath = "/cidades/pr/curitiba";
const cityMatch = { routeId: "/cidades/$uf/$cidade", pathname: cityPath, status: "success",
  loaderData: { city: { name: "Curitiba", uf: "PR", slug: "curitiba" } } };
const categoryPath = "/categorias/redes";
const categoryMatch = { routeId: "/categorias/$categoria", pathname: categoryPath, status: "success",
  loaderData: { category: { slug: "redes", label: "Redes e conectividade" } } };
const profilePath = "/tecnicos/tecnico-sintetico";
const id = "b190db33-86e1-4cf4-b916-a1f4eac56720";
const profileMatch = { routeId: "/tecnicos/$tecnicoId", pathname: profilePath, status: "success",
  loaderData: { id, public_slug: "tecnico-sintetico", display_name: "Técnico sintético",
    city: "Curitiba", state_uf: "PR", specialties: ["redes"], contact_phone: "PRIVADO" } };
const editorialPath = "/servicos/computadores";
const editorialMatch = { routeId: "/servicos/$categoria", pathname: editorialPath, status: "success",
  params: { categoria: "computadores" } };
afterEach(() => sessionStorage.clear());

describe("H5D: contexto de CTAs públicos", () => {
  it("pré-preenche a cidade canônica carregada, sem aceitar query conflitante", () => {
    const ctx = resolvePublicHelpContext({mode:"managed"}, cityPath, "?cidade=Outra&uf=SC", cityMatch);
    expect(ctx).toMatchObject({city:"Curitiba",uf:"PR",mode:"managed",sourcePath:cityPath});
    expect(resolvePublicHelpContext({city:"Joinville",uf:"SC"}, cityPath, "", cityMatch))
      .toMatchObject({city:"Joinville",uf:"SC"});
    expect(resolvePublicHelpContext({uf:"SC"}, cityPath, "", cityMatch).city).toBeUndefined();
  });
  it("ignora carregamento pendente, erro, slug forjado e rota anterior", () => {
    for (const match of [undefined, {...cityMatch,status:"error"}, {...cityMatch,status:"pending"},
      {...cityMatch,pathname:"/cidades/pr/londrina"},
      {...cityMatch,loaderData:{city:{name:"Curitiba",uf:"XX",slug:"curitiba"}}}]) {
      expect(resolvePublicHelpContext({},cityPath,"?cidade=Curitiba&uf=PR",match).city).toBeUndefined();
    }
  });
  it("reusa as categorias canônicas das páginas de SEO e editorial, preserva CTA explícito", () => {
    expect(resolvePublicHelpContext({},categoryPath,"",categoryMatch).categorySlug).toBe("redes");
    expect(resolvePublicHelpContext({},editorialPath,"",editorialMatch).categorySlug).toBe("computadores");
    const guide = {mode:"managed" as const,service:"Computadores e notebooks",guideSlug:"guia-existente"};
    expect(resolvePublicHelpContext(guide,editorialPath,"",editorialMatch)).toMatchObject(guide);
    expect(resolvePublicHelpContext(guide,editorialPath,"",editorialMatch).categorySlug).toBeUndefined();
    expect(resolvePublicHelpContext({},editorialPath,"",{...editorialMatch,params:{categoria:"redes"}}).categorySlug).toBeUndefined();
  });
  it("preserva a preferência pelo perfil público, jamais cidade-base ou campo privado", () => {
    const ctx = resolvePublicHelpContext({},profilePath,"",profileMatch);
    expect(ctx).toMatchObject({technicianId:id,technicianName:"Técnico sintético",categorySlug:"redes"});
    expect(ctx.city).toBeUndefined();
    expect(ctx.uf).toBeUndefined();
    expect(ctx.mode).toBeUndefined();
    expect(JSON.stringify(ctx)).not.toContain("PRIVADO");
    expect(resolvePublicHelpContext({technicianId:"outro"},profilePath,"",profileMatch).categorySlug).toBeUndefined();
    expect(resolvePublicHelpContext({service:"Serviço escolhido"},profilePath,"",profileMatch).service).toBe("Serviço escolhido");
    expect(resolvePublicHelpContext({}, profilePath, "", {...profileMatch,loaderData:{...profileMatch.loaderData,specialties:["redes","software"]}}).categorySlug).toBeUndefined();
    expect(resolvePublicHelpContext({}, "/tecnico/tecnico-sintetico", "", {...profileMatch,routeId:"/tecnico/$slug",pathname:"/tecnico/tecnico-sintetico"}).technicianId).toBeUndefined();
  });
  it("preserva as LPs e os fluxos de suporte já escopados", () => {
    for (const path of ["/lp2","/lp3","/lp4","/admin","/contato"]) {
      const ctx=resolvePublicHelpContext({},path,"?cidade=Curitiba&uf=PR&especialidade=redes",cityMatch);
      expect(ctx.city).toBeUndefined();
      expect(ctx.categorySlug).toBeUndefined();
    }
    expect(resolvePublicHelpContext({draftScope:"portal-contato-privacidade",service:"Outro serviço"},cityPath,"",cityMatch).city).toBeUndefined();
  });
  it("recupera o handoff privado apenas no CTA genérico com todos os filtros iguais", () => {
    const directory = {especialidade:"computadores",servico:"manutencao-notebook",cidade:"Curitiba",uf:"PR",bairro:"",regiao:"",prioridade:"regiao" as const,modalidade:"remote"};
    expect(saveTriageDraft({description:"Notebook não liga após queda",category:"computadores",city:"Curitiba",region:"",directory})).toBe(true);
    const query = "?" + new URLSearchParams(directory);
    expect(resolvePublicHelpContext({placement:"floating-help"},"/tecnicos",query))
      .toMatchObject({initialProblem:"Notebook não liga após queda",mode:"managed",draftScope:"service-computadores",categorySlug:"computadores",serviceModality:"remote"});
    expect(resolvePublicHelpContext({},"/tecnicos/",query + "&pagina=2").initialProblem).toBe("Notebook não liga após queda");
    for (const changed of [query.replace("Curitiba","Londrina"),query.replace("modalidade=remote","modalidade=onsite"),query+"&cidade=Outra"])
      expect(resolvePublicHelpContext({},"/tecnicos",changed).initialProblem).toBeUndefined();
    expect(resolvePublicHelpContext({city:"Londrina"},"/tecnicos",query).initialProblem).toBeUndefined();
    expect(resolvePublicHelpContext({mode:"direct"},"/tecnicos",query).initialProblem).toBeUndefined();
    expect(resolvePublicHelpContext({},cityPath,query,cityMatch).initialProblem).toBeUndefined();
  });
});
