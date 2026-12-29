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

  it("does not accept another municipality in the same UF",async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({
      apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",
      municipality:{id:4113700,city:"Londrina",state:"PR"},
    }));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
  });

  it("canonicalizes the exact municipality after accent, case and whitespace normalization",async()=>{
    const canonical={id:4125506,city:"São José dos Pinhais",state:"PR"};
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({
      apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",municipality:canonical,
    }));
    expect(await resolveCoreRegionalMunicipality("  SAO JOSE   DOS PINHAIS ","pr",fetcher,env)).toEqual(canonical);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("city=SAO+JOSE+DOS+PINHAIS&uf=PR");
  });

  it.each([{...municipality,id:"4106902"},{...municipality,id:4106902.5},{...municipality,id:0},
    {...municipality,state:"pr"},{...municipality,city:"Curitiba\nRua Exemplo"}])("rejects malformed canonical records",async(record)=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({
      apiVersion:"v1",schemaVersion:1,portal:"encontre-um-tecnico",source:"IBGE",municipality:record,
    }));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
  });

  it.each([["Curitiba","ZZ"],["Curitiba&cep=80000000","PR"],["Rua 123","PR"],["Curitiba\nRua Exemplo","PR"],["a".repeat(81),"PR"]])(
    "rejects invalid input without transmitting it",async(city,uf)=>{
      const fetcher=vi.fn<typeof fetch>();
      expect(await resolveCoreRegionalMunicipality(city,uf,fetcher,env)).toBeNull();
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it.each([401,403,404,429,503])("retains local fallback on HTTP %s",async(status)=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({},status));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
  });

  it("never follows redirects or caches a visitor locality response",async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(reply({},302));
    expect(await resolveCoreRegionalMunicipality("Curitiba","PR",fetcher,env)).toBeNull();
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({redirect:"error",cache:"no-store"});
  });
});
