# FullTime PDV (`fulltime-pdv`)

Módulo dedicado de **Frente de Caixa (PDV)**, leitor de código de barras e emissão de cupom térmico do ecossistema **FullTime Technology**.

## Arquitetura Núcleo e Satélites (Hub-and-Spoke)
* **O que é e o que significa:** Modelo topológico onde um módulo central (*Hub* / Núcleo) concentra regras compartilhadas, segurança e infraestrutura, enquanto módulos periféricos (*Spokes* / Satélites) operam de forma independente conectados apenas ao centro, sem comunicação direta entre si.
* **Como implementamos no FullTime:** O diretório `fulltime-core` é o **Hub** e atua como núcleo obrigatório via dependência local (`"fulltime-core": "file:../fulltime-core"`), enquanto `fulltime-pdv` atua como um **Spoke** (satélite isolado).

## Documentação Centralizada no Hub (fulltime-core)

Os documentos de arquitetura, segurança, operação e manuais compartilhados estão centralizados no repositório núcleo (**Hub**):

 | [DNS](https://github.com/feliper272812/fulltime-core/blob/main/Docs/DNS.md) | [Hosts Remotos](https://github.com/feliper272812/fulltime-core/blob/main/Docs/MANUAL-HOSTS-REMOTOS.md) | [Skills e MCPs](https://github.com/feliper272812/fulltime-core/blob/main/Docs/MANUAL-SKILLS-MCPS.md)

## Documentação Técnica Centralizada (ulltime-core/Docs)

- [01 — Arquitetura Core OOP e Hub-and-Spoke](https://github.comfeliper272812/fulltime-core/blob/main/Docs/01-ARQUITETURA-CORE-OOP.md)
- [02 — Barramento Central de Eventos DOM (FTDomBus)](https://github.comfeliper272812/fulltime-core/blob/main/Docs/02-BARRAMENTO-DOM-FRONTEND.md)
- [03 — Segurança, Controle de Acesso (RBAC) e Menu Retaguarda](https://github.comfeliper272812/fulltime-core/blob/main/Docs/03-SEGURANCA-E-PERMISSOES.md)
- [04 — Orquestração de Ambiente, Parametrização e Isolamento de PIDs](https://github.comfeliper272812/fulltime-core/blob/main/Docs/04-ORQUESTRACAO-E-PARAMETRIZACAO.md)
- [05 — Stack Tecnológica e Ecossistema Multiplataforma](https://github.comfeliper272812/fulltime-core/blob/main/Docs/05-STACK-TECNOLOGICA-E-ECOSISTEMA.md)
- [06 — Reanálise Arquitetural, Modelo OSI e Engenharia de Software](https://github.comfeliper272812/fulltime-core/blob/main/Docs/06-REANALISE-ARQUITETURAL-E-ENGENHARIA.md)
- [07 — API GraphQL Centralizada (Node.js + MySQL)](https://github.comfeliper272812/fulltime-core/blob/main/Docs/07-API-GRAPHQL-MYSQL.md)
- [08 — Ambiente Portátil Multiplataforma](https://github.comfeliper272812/fulltime-core/blob/main/Docs/08-AMBIENTE-PORTAVEL-MULTIPLATAFORMA.md)
- [09 — Ambiente IDE (VS Code) e Ferramentas de IA](https://github.comfeliper272812/fulltime-core/blob/main/Docs/09-AMBIENTE-IDE-VSCODE-E-IA.md)
- [10 — Configuração de APIs Gratuitas](https://github.comfeliper272812/fulltime-core/blob/main/Docs/10-CONFIGURACAO-APIS-GRATUITAS.md)
- [11 — Prompts e Regras do Projeto](https://github.comfeliper272812/fulltime-core/blob/main/Docs/11-PROMPTS-E-REGRAS-PROJETO.md)
- [12 — Catálogo de Scripts Autômatos](https://github.comfeliper272812/fulltime-core/blob/main/Docs/12-CATALOGO-SCRIPTS-AUTOMATOS.md)
- [13 — Manual Completo de Instalação](https://github.comfeliper272812/fulltime-core/blob/main/Docs/13-MANUAL-INSTALACAO.md)
- [14 — Manual de Implementação e Desenvolvimento](https://github.comfeliper272812/fulltime-core/blob/main/Docs/14-MANUAL-IMPLEMENTACAO-E-DESENVOLVIMENTO.md)
- [15 — Desempenho, Eficiência e Otimização](https://github.comfeliper272812/fulltime-core/blob/main/Docs/15-DESEMPENHO-E-OTIMIZACAO.md)
- [Guia Node.js no Android (Termux)](https://github.comfeliper272812/fulltime-core/blob/main/Docs/guia-nodejs-android-termux.md)
- [Configuração de DNS](https://github.comfeliper272812/fulltime-core/blob/main/Docs/DNS.md)
- [Manual de Configuração de Hosts Remotos](https://github.comfeliper272812/fulltime-core/blob/main/Docs/MANUAL-HOSTS-REMOTOS.md)
- [Manual de Skills e MCPs](https://github.comfeliper272812/fulltime-core/blob/main/Docs/MANUAL-SKILLS-MCPS.md)
