# Conector de localização central — Encontre um Técnico

Protocolo: `ECOSSISTEMA-CORE-PLUGIN-20261215-R1`.

O portal mantém sua detecção IP pela Vercel, sessão de seis horas, seleção manual, GPS consentido e catálogo local `eut_ibge_municipalities` (incluindo coordenadas para ranking). O conector central valida apenas o par cidade/UF e devolve município/UF/ID IBGE canônico.

Variáveis exclusivamente server-side:
- `CORE_LOCATION_ENABLED` — permanece `false` até homologação.
- `CORE_API_ORIGIN` — `https://ecosistema-servicos-core.vercel.app`.
- `CORE_PORTAL_TOKEN` — credencial individual do portal `encontre-um-tecnico`.
- `CORE_API_BYPASS` — bypass Vercel server-to-server, separado do token do portal.

Não enviar IP, coordenadas GPS, CEP, endereço, dados de atendimento ou dados de clientes. Se o núcleo falhar, a função devolve o hint original e a validação local existente continua responsável pela confirmação no catálogo IBGE do portal.

## R1.1 — validação estrita do contrato (29/12/2026)

Conforme [alinhamento universal](https://github.com/hrq16000-a11y/encontreum-platform/pull/27) e [GEO v1](https://github.com/hrq16000-a11y/ecosistema-servicos-core/blob/main/docs/GEO-LOCATION-CAPABILITY-V1.md), o conector deve rejeitar município diferente mesmo na mesma UF, ID não numérico, UF não canônica, entrada fora do conjunto oficial de UFs ou cidade malformada. Normalização de acentos, caixa e espaços permite equivalência exata, nunca seleção aproximada. Falhas HTTP, rede, autenticação ou dados incompatíveis retornam null e preservam o catálogo local como autoridade de fallback. Sem tráfego externo nos testes, somente respostas sintéticas; escopo de catálogo #668 preservado. Não habilitar flag nem publicar por inferência. Full journey, credencial real e smoke autenticado ainda exigem homologação isolada.
