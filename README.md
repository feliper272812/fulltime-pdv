# FullTime PDV (`fulltime-pdv`)

Módulo dedicado de **Frente de Caixa (PDV)**, leitor de código de barras e emissão de cupom térmico do ecossistema **FullTime Technology**.

## Arquitetura Núcleo e Satélites (Hub-and-Spoke)
* **O que é e o que significa:** Modelo topológico onde um módulo central (*Hub* / Núcleo) concentra regras compartilhadas, segurança e infraestrutura, enquanto módulos periféricos (*Spokes* / Satélites) operam de forma independente conectados apenas ao centro, sem comunicação direta entre si.
* **Como implementamos no FullTime:** O diretório `fulltime-core` é o **Hub** e atua como núcleo obrigatório via dependência local (`"fulltime-core": "file:../fulltime-core"`), enquanto `fulltime-pdv` atua como um **Spoke** (satélite isolado).