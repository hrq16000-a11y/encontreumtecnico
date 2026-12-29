import type { RegionalSuggestion } from "./regional-suggestion";
import { BRAZIL_STATES } from "./service-taxonomy";

const TIMEOUT_MS=2500;
const CITY_PATTERN=/^[\p{L}\p{M} .'-]{2,80}$/u;
const normalizeCity=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");
type CoreConfig=Readonly<{
  enabled:string|undefined;
  origin:string|undefined;
  token:string|undefined;
  bypass:string|undefined;
}>;
type CoreResponse=Record<string,unknown>;
const record=(value:unknown):value is CoreResponse=>!!value&&typeof value==="object"&&!Array.isArray(value);

function configFromEnv(env:NodeJS.ProcessEnv):CoreConfig{
  return {
    enabled:env["CORE_LOCATION_ENABLED"],
    origin:env["CORE_API_ORIGIN"],
    token:env["CORE_PORTAL_TOKEN"],
    bypass:env["CORE_API_BYPASS"],
  };
}

function resolveOrigin(config:CoreConfig):URL|null{
  if(config.enabled!=="true"||!config.origin||!config.token)return null;
  try{
    const url=new URL(config.origin);
    if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash)return null;
    return url;
  }catch{return null;}
}

async function requestCore(
  city:string,
  uf:string,
  fetcher:typeof fetch,
  env:NodeJS.ProcessEnv,
):Promise<unknown|null>{
  const config=configFromEnv(env);
  const origin=resolveOrigin(config);
  if(!origin)return null;
  const params=new URLSearchParams({city,uf});
  const headers:Record<string,string>={
    Authorization:"Bearer "+config.token,
    Accept:"application/json",
  };
  if(config.bypass)headers["x-vercel-protection-bypass"]=config.bypass;
  try{
    const response=await fetcher(new URL("/api/v1/location?"+params.toString(),origin),{
      method:"GET",
      headers,
      redirect:"error",
      cache:"no-store",
      signal:AbortSignal.timeout(TIMEOUT_MS),
    });
    if(!response.ok)return null;
    return await response.json();
  }catch{return null;}
}

/** Returns canonical municipality metadata only; no IP, GPS coordinates or customer data. */
export async function resolveCoreRegionalMunicipality(
  city:string,
  uf:string,
  fetcher:typeof fetch=fetch,
  env:NodeJS.ProcessEnv=process.env,
):Promise<{id:number;city:string;state:string}|null>{
  const state=uf.trim().toUpperCase();
  if(/[\u0000-\u001f\u007f]/.test(city))return null;
  const requestedCity=city.trim().replace(/\s+/g," ");
  if(!BRAZIL_STATES.some(code=>code===state)||!CITY_PATTERN.test(requestedCity))return null;
  const data=await requestCore(requestedCity,state,fetcher,env);
  if(!record(data)||data["apiVersion"]!=="v1"||data["schemaVersion"]!==1||
    data["portal"]!=="encontre-um-tecnico"||data["source"]!=="IBGE")return null;
  const rawMunicipality=data["municipality"];
  if(!record(rawMunicipality))return null;
  const municipality=rawMunicipality;
  const id=municipality["id"];
  const canonicalCity=typeof municipality["city"]==="string"?municipality["city"].trim():"";
  const canonicalUF=municipality["state"];
  if(typeof id!=="number"||!Number.isSafeInteger(id)||id<1000000||id>9999999||
    !CITY_PATTERN.test(canonicalCity)||canonicalUF!==state||
    normalizeCity(canonicalCity)!==normalizeCity(requestedCity))return null;
  return {id,city:canonicalCity,state:canonicalUF};
}

/** Adapts the shared canonical result to the portal's existing locality contract. */
export async function resolveCoreRegionalSuggestion(
  hint:RegionalSuggestion,
  fetcher:typeof fetch=fetch,
  env:NodeJS.ProcessEnv=process.env,
):Promise<RegionalSuggestion|null>{
  const municipality=await resolveCoreRegionalMunicipality(hint.city,hint.uf,fetcher,env);
  return municipality?{...hint,city:municipality.city,uf:municipality.state,neighborhood:""}:null;
}
