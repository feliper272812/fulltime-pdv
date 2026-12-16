# FullTime PDV (`fulltime-pdv`)

Módulo dedicado de **Frente de Caixa (PDV)**, leitor de código de barras e emissão de cupom térmico do ecossistema **FullTime Technology**.

## Arquitetura Núcleo e Satélites (Hub-and-Spoke)
* **O que é e o que significa:** Modelo topológico onde um módulo central (*Hub* / Núcleo) concentra regras compartilhadas, segurança e infraestrutura, enquanto módulos periféricos (*Spokes* / Satélites) operam de forma independente conectados apenas ao centro, sem comunicação direta entre si.
* **Como implementamos no FullTime:** O diretório `ffulltime-core` é o **Hub** e atua como núcleo obrigatório via dependência local (`"ffulltime-core": "file:../ffulltime-core"`), enquanto `fulltime-pdv` atua como um **Spoke** (satélite isolado).

## Documentação Centralizada no Hub (fulltime-core)

Os documentos de arquitetura, segurança, operação e manuais compartilhados estão centralizados no repositório núcleo (**Hub**):

- [01 — Arquitetura Core OOP e Hub-and-Spoke](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/01-ARQUITETURA-CORE-OOP.md)
- [02 — Barramento Central de Eventos DOM (FTDomBus)](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/02-BARRAMENTO-DOM-FRONTEND.md)
- [03 — Segurança, Controle de Acesso (RBAC) e Retaguarda](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/03-SEGURANCA-E-PERMISSOES.md)
- [04 — Orquestração de Ambiente e Isolamento de PIDs](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/04-ORQUESTRACAO-E-PARAMETRIZACAO.md)
- [06 — Reanálise Arquitetural e Modelo OSI](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/06-REANALISE-ARQUITETURAL-E-ENGENHARIA.md)
- [07 — API GraphQL Centralizada](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/07-API-GRAPHQL-MYSQL.md)
- [12 — Catálogo de Scripts Autômatos](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/12-CATALOGO-SCRIPTS-AUTOMATOS.md)
- [13 — Manual Completo de Instalação](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/13-MANUAL-INSTALACAO.md)
- [14 — Manual de Implementação e Desenvolvimento](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/14-MANUAL-IMPLEMENTACAO-E-DESENVOLVIMENTO.md)
- [15 — Desempenho, Eficiência e Otimização](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/15-DESEMPENHO-E-OTIMIZACAO.md)
- [Guia Node.js e Android Termux](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/guia-nodejs-android-termux.md) | [DNS](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/DNS.md) | [Hosts Remotos](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/MANUAL-HOSTS-REMOTOS.md) | [Skills e MCPs](https://github.com/feliper272812/ffulltime-core/blob/main/Docs/MANUAL-SKILLS-MCPS.md)