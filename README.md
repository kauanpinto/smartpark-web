# SmartPark Web

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?logo=leaflet&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth-FFCA28?logo=firebase&logoColor=black)

> Front-end do estacionamento inteligente SmartPark: mapa, reserva antecipada, pagamento digital e painel do operador.

> **Projeto acadêmico** desenvolvido em equipe para a disciplina de IoT no SENAI. Não é um produto comercial.

[Reportar bug](../../issues)

## Visão geral

Motoristas encontram estacionamentos no mapa, consultam disponibilidade e tarifa para um período, reservam uma vaga, pagam pelo Mercado Pago e recebem o código de entrada que será digitado na cancela (ESP32 no Wokwi). O operador acompanha ocupação, dispositivos e alertas no painel admin.

Feito em **HTML + CSS + JavaScript puro** (módulos ES), sem build e sem framework. O Firebase é usado **apenas para login**; todos os dados passam pela API.

Projetos relacionados: **[SmartPark API](https://github.com/kauanpinto/smartpark-web)** (backend) e **[SmartPark IoT](https://github.com/kauanpinto/smartpark-iot)** (ESP32 no Wokwi).

## Funcionalidades

- Mapa em preto e branco com marcadores e vagas livres
- Lista de locais, horário de funcionamento, tarifa e consulta de disponibilidade por período
- Pré-agendamento com estimativa de preço calculada pela API
- Checkout no Mercado Pago e tela de retorno que confirma o pagamento pelo status da reserva
- Histórico de reservas, cancelamento e vínculo com o Telegram
- Painel admin com ocupação, dispositivos, alertas e cadastro de estacionamentos
- Acessível: foco visível, modais com foco preso e `Esc`, `prefers-reduced-motion`

## Stack

- HTML5, CSS3 e JavaScript (módulos ES, sem bundler)
- [Leaflet](https://leafletjs.com/) 1.9.4 para o mapa
- [Firebase Auth](https://firebase.google.com/docs/auth) (SDK Web por CDN, só login)
- [Prettier](https://prettier.io/) para formatação
- [Mercado Pago Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/landing)

## Início rápido

**Pré-requisitos:** [SmartPark API](../smartpark-api) rodando, projeto Firebase com Auth por e-mail/senha e Node.js 22+ (só para o Prettier).

```bash
git clone https://github.com/kauanpinto/smartpark-web.git
cd smartpark-web
npm install
```

Edite `js/config.js` (veja [Configuração](#configuração)) e sirva a pasta com **Live Server** (porta 5500) ou:

```bash
npx serve .
```

Abra `http://127.0.0.1:5500`.

## Configuração

`js/config.js`:

```js
export const API_BASE_URL = 'http://localhost:3000';
export const firebaseConfig = { apiKey: '', authDomain: '', projectId: '', appId: '' };
```

| Item                  | Como obter                                                                        |
| --------------------- | --------------------------------------------------------------------------------- |
| `API_BASE_URL`        | URL da API. Em produção, `https` público                                          |
| `firebaseConfig`      | Firebase Console → Configurações do projeto → Seus apps → app Web                 |
| Login                 | Authentication → **E-mail/senha** ativado e domínio em **Domínios autorizados**   |
| `WEB_ORIGIN` (na API) | Deve ser **exatamente** a origem do front, ex.: `http://127.0.0.1:5500` (CORS)    |
| Admin                 | Claim `role: 'admin'` (`npm run set-admin` na API); depois, sair e entrar de novo |

A `firebaseConfig` é pública. Nunca coloque service account, tokens ou chaves privadas neste repositório.

## Páginas

| Página              | Função                                           |
| ------------------- | ------------------------------------------------ |
| `index.html`        | Mapa, lista de locais, disponibilidade e reserva |
| `login.html`        | Entrar / criar conta                             |
| `reservations.html` | Histórico, detalhe e vínculo com o Telegram      |
| `payment.html`      | Retorno do checkout (consulta o status na API)   |
| `admin.html`        | Painel do operador                               |

## Arquitetura

```text
smartpark-web/
├── index.html · login.html · reservations.html · payment.html · admin.html
├── css/
│   ├── tokens.css        # cores, tipografia, espaçamentos
│   ├── base.css          # reset, layout, foco
│   ├── components.css    # botão, input, card, badge, toast, modal, tabela
│   └── pages.css         # estilos de cada página
├── js/
│   ├── config.js         # API_BASE_URL e firebaseConfig
│   ├── auth.js           # Firebase Auth (login, token, claims)
│   ├── api.js            # fetch centralizado + ApiError
│   ├── guard.js          # redirecionamento ao login
│   ├── ui.js             # el(), toast, modal, formatadores, mensagens de erro
│   ├── map.js · reserve.js · reservation-modal.js · checkout.js
│   ├── payment.js · reservations.js · reservation-view.js · admin.js
│   ├── header.js · connection.js
│   └── pages/            # um entrypoint por página
├── assets/               # favicon
└── scripts/              # check-security.mjs
```

Cada HTML carrega só os CSS e **um** entrypoint `js/pages/<pagina>.js`, que importa os módulos de que precisa. HTML cuida da estrutura, CSS da aparência e JS apenas da lógica.

Fluxo da reserva: `PENDING_PAYMENT` → `CONFIRMED` → `CHECKED_IN` → `COMPLETED` (saídas laterais: `EXPIRED`, `CANCELLED`).

## Design

Preto e branco, sem cor de destaque. Estados nunca dependem só de cor: **Disponível** `●` (borda sólida), **Lotado** `○` (borda tracejada) e **Erro** `!` com mensagem. Contraste AA, alvos de toque ≥ 44 px e foco com `outline: 2px solid #fff`.

## Segurança

- O navegador nunca envia preço, `user_id` ou status; tudo que é exibido vem da API
- Nenhum dado da API entra por `innerHTML`: use `textContent`, `createElement` ou `el()`
- `?result=` na volta do pagamento é só dica de interface; quem confirma é o status da reserva
- O link do checkout só abre se for `https` de domínio do Mercado Pago
- O `next` do login só aceita páginas conhecidas da mesma origem (sem open redirect)
- 401 da API encerra a sessão local e leva ao login (sem loop de redirecionamento)
- Verificação automática de `innerHTML`/`eval` e segredos: `npm run check:security`

## Desenvolvimento

| Comando                  | Descrição                                       |
| ------------------------ | ----------------------------------------------- |
| `npm run format`         | Formata o código                                |
| `npm run format:check`   | Verifica a formatação                           |
| `npm run check:security` | Procura `innerHTML`, `eval` e segredos em `js/` |

## Deploy

> A interface web ainda não está publicada. Em desenvolvimento.

O Mercado Pago volta para `payment.html?result=success|pending|failure&reservation=<id>`; com `auto_return` ele exige URL https pública. Em desenvolvimento, publique o front ou use um segundo túnel.

## Autores

Projeto desenvolvido em equipe:

- [Everson Miranda](https://github.com/eversonMI)
- [Kauan Fernando](https://github.com/kauanpinto)
- [Simon Henrique](https://github.com/SimHen90)
