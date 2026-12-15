import {describe,expect,it,vi} from "vitest";
import {resolveCoreRegionalMunicipality,resolveCoreRegionalSuggestion} from "./core-location.server";

const env={
  CORE_LOCATION_ENABLED:"true",
  CORE_API_ORIGIN:"https://ecosistema-servicos-core.vercel.app",
  CORE_PORTAL_TOKEN:"d".repeat(48),
  CORE_API_BYPASS:"e".repeat(32),
};
const municipality={id:4106902,city:"Curitiba",state:"PR"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
  status,headers:{"content-type":"application/json"},
});

describe("Encontre um Técnico shared core location",()=>{
  it("keeps local resolution when disabled",async()=>{
    const fetcher=vi.fn<typeof fetch>();
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,{
      ...env,CORE_LOCATION_ENABLED:"false",
    })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("resolves only city/UF through the authenticated portal connector",async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({
      apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",municipality,
    }));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toEqual(municipality);
    const call=fetcher.mock.calls[0];
    expect(call).toBeDefined();
    const [url,options]=call!;
    expect(String(url)).toBe("https://ecosistema-servicos-core.vercel.app/api/v1/location?city=Curitiba&uf=PR");
    expect(options?.method).toBe("GET");
    expect(options?.headers).toMatchObject({
      Authorization:"Bearer "+env.CORE_PORTAL_TOKEN,
      "x-vercel-protection-bypass":env.CORE_API_BYPASS,
    });
    expect(options?.body).toBeUndefined();
  });

  it("rejects a response from another portal or a mismatched municipality",async()=>{
    const fetcher=vi.fn<typeof fetch>()
      .mockResolvedValueOnce(reply({apiVersion:"v1",schemaVersion:1,portal:"0web",source:"IBGE",municipality}))
      .mockResolvedValueOnce(reply({apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",municipality:{...municipality,state:"SP"}}));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
  });

  it("preserves the portal's existing suggestion contract",async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({
      apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",municipality,
    }));
    expect(await resolveCoreRegionalSuggestion({
      city:"Curitiba",uf:"PR",neighborhood:"Centro",source:"ip",
    },fetcher,env)).toEqual({city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"});
  });

  it("falls back locally when the central API is unavailable",async()=>{
    const fetcher=vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
  });
});
