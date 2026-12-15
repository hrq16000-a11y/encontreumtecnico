# Release — Núcleo de localização compartilhado R1

Data: 15/12/2026  
Protocolo: `ECOSSISTEMA-CORE-PLUGIN-20261215-R1`  
PR: #678  
Commit integrado: `652cc3fb793164b5bfcc514fe34766fbea2e5201`

## Conteúdo
- O hint GeoIP server-side pode validar município/UF pela API central.
- O núcleo recebe somente cidade e UF e devolve ID IBGE canônico.
- A tabela local `eut_ibge_municipalities` permanece responsável pelo fallback e pelos dados geográficos usados no ranking.
- GPS e seleção manual permanecem no fluxo atual.

## Segurança
- Credencial individual EUT e bypass Vercel são variáveis server-side.
- Nenhum IP, coordenada, endereço ou dado de atendimento é enviado ao núcleo.
- A feature flag `CORE_LOCATION_ENABLED` permanece `false` nesta publicação inicial.
- Ativação em produção ocorrerá somente após deployment READY e verificação do fallback.
