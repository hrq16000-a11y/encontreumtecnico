-- Disposable only: simulated canonical catalog shape; no production rows imported.
ALTER TABLE public.eut_service_categories ADD COLUMN active boolean NOT NULL DEFAULT true;
CREATE TABLE public.eut_service_types(slug text PRIMARY KEY,category_slug text NOT NULL REFERENCES public.eut_service_categories(slug),active boolean NOT NULL);
CREATE TABLE public.eut_ibge_municipalities(id integer PRIMARY KEY,name text NOT NULL,uf text NOT NULL);
INSERT INTO public.eut_service_types VALUES ('fixture-service','computadores',true),('fixture-inactive','computadores',false);
INSERT INTO public.eut_ibge_municipalities VALUES (9999999,'Município de fixture','PR');
