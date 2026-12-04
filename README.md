# SmartPark Web

![HTML](https://img.shields.io/badge/HTML-18181B?style=flat-square&logo=html5&logoColor=E34F26)
![CSS](https://img.shields.io/badge/CSS-18181B?style=flat-square&logo=css&logoColor=663399)
![JavaScript](https://img.shields.io/badge/JavaScript-18181B?style=flat-square&logo=javascript&logoColor=F7DF1E)
![Leaflet](https://img.shields.io/badge/Leaflet-18181B?style=flat-square&logo=leaflet&logoColor=199900)
![Firebase Auth](https://img.shields.io/badge/Firebase_Auth-18181B?style=flat-square&logo=firebase&logoColor=DD2C00)

> Interface do estacionamento inteligente.  
> **Projeto acadêmico** desenvolvido em equipe no SENAI. Não é um produto comercial.

## Visão geral

Motoristas encontram estacionamentos no mapa, consultam disponibilidade e tarifa para um período, reservam uma vaga, pagam pelo Mercado Pago e recebem o código de entrada que será digitado na cancela (ESP32 no Wokwi). O operador acompanha ocupação, dispositivos e alertas no painel admin.

## Projetos relacionados

- **[SmartPark API](https://github.com/kauanpinto/smartpark-api)** - API do SmartPark.
- **[SmartPark IoT](https://github.com/kauanpinto/smartpark-iot)** - Firmware do SmartPark.

## Deploy

Interface web publicada em https://smartpark-web.netlify.app

## Funcionalidades

- Mapa em preto e branco com marcadores e vagas livres.
- Lista de locais, horário de funcionamento, tarifa e consulta de disponibilidade por período.
- Pré-agendamento com estimativa de preço calculada pela API.
- Checkout no Mercado Pago e tela de retorno que confirma o pagamento pelo status da reserva.
- Histórico de reservas, cancelamento e vínculo com o Telegram.
- Painel admin com ocupação, dispositivos, alertas e cadastro de estacionamentos.
- Acessível: foco visível, modais com foco preso e `Esc`, `prefers-reduced-motion`.

## Tecnologias

- **HTML** - Estrutura.
- **CSS** - Estilização.
- **JavaScript** - DOM.
- **Leaflet** (1.9.4) - Mapa.
- **Firebase Auth** (12.11.0) - Autenticação.
- **Prettier** (3.10.1) - Formatação.

## Estrutura

```text
smartpark-web/
|- assets/             # Icone do app
|- css/                # Estilização
|- js/                 # DOM
|- scripts/            # Script para verficar a segurança do app
|- admin.html          # Tela do administrador
|- index.html          # Tela incial com mapa
|- login.html          # Tela de autenticação
|- reservations.html   # Tela de reservas
|- payment.html        # Tela de pagamento
```

## Como executar

> **Pré-requisitos:** API ([SmartPark API](../smartpark-api)) rodando, projeto no Firebase e Node.js 22.x (Para Prettier e script).

1. Clone o repositório e instale a dependência:

```bash
git clone https://github.com/kauanpinto/smartpark-web.git
cd smartpark-web
npm install
```

2. Edite as variáveis em `js/config.js`, veja como no tópico `Configuração`.

3. Abra o `index.html` no navegador na porta 5500.

A interface web vai estar em http://127.0.0.1:5500 ou http://localhost:5500

## Configuração

Em `js/config.js`:

```js
export const API_BASE_URL = '';
export const firebaseConfig = { apiKey: '', authDomain: '', projectId: '', appId: '' };
```

| Item | Como obter |
|---|---|
| `API_BASE_URL` | URL da API |
| `firebaseConfig` | Firebase Console -> Configurações do projeto -> Seus apps -> app Web |

## Scripts

| Comando | Descrição |
|---|---|
| `npm run format` | Formata o código |
| `npm run format:check` | Verifica a formatação |
| `npm run check:security` | Procura `innerHTML`, `eval` e segredos em `js/` |

## Autores

- [Everson Miranda](https://github.com/eversonMI)
- [Kauan Fernando](https://github.com/kauanpinto)
- [Simon Henrique](https://github.com/SimHen90)
