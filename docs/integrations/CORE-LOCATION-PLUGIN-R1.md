# Conector de localização central — Encontre um Técnico

Protocolo: `ECOSSISTEMA-CORE-PLUGIN-20261215-R1`.

O portal mantém sua detecção IP pela Vercel, sessão de seis horas, seleção manual, GPS consentido e catálogo local `eut_ibge_municipalities` (incluindo coordenadas para ranking). O conector central valida apenas o par cidade/UF e devolve município/UF/ID IBGE canônico.

Variáveis exclusivamente server-side:
- `CORE_LOCATION_ENABLED` — permanece `false` até homologação.
- `CORE_API_ORIGIN` — `https://ecosistema-servicos-core.vercel.app`.
- `CORE_PORTAL_TOKEN` — credencial individual do portal `encontre-um-tecnico`.
- `CORE_API_BYPASS` — bypass Vercel server-to-server, separado do token do portal.

Não enviar IP, coordenadas GPS, CEP, endereço, dados de atendimento ou dados de clientes. Se o núcleo falhar, a função devolve o hint original e a validação local existente continua responsável pela confirmação no catálogo IBGE do portal.
