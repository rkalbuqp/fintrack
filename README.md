# Fintrack — Finanças pessoais e do casal

App de finanças pessoais **e conjuntas**, com **backend real**: API REST em Node.js + banco **SQLite**. Dois clientes
usam a mesma API e as mesmas regras (`shared/`):

- **Web:** React 19 + TypeScript + Tailwind CSS v4 + Recharts + Lucide.
- **Android nativo:** Kotlin + Jetpack Compose (Material 3), tema pastel, com o mascote **Oliver** (pasta `android/`).
  O app conversa com a mesma API, então você e sua esposa veem os mesmos dados, cada uma no seu celular.

- **Visões:** uma para cada pessoa, uma conjunta do casal e uma de **Configurações** (nomes, divisão, conexão com a API, banco e backup).
- **Receitas:** **CLT**, **PJ / NF** (número da NF, data de emissão e de recebimento) e outras entradas. Cada receita tem um titular: você, sua esposa ou as duas (conjunta).
- **VA e VR:** são **carteiras** separadas por pessoa. O crédito mensal entra sozinho, e você lança os gastos e os créditos avulsos. O saldo de VA/VR nunca se mistura com o da conta.
- **Acerto via Pix no fim do mês:** ninguém precisa transferir nada antes. O sistema calcula quem envia Pix para quem e o valor exato.
- **Contas fixas:** status pago/pendente com um clique e alertas de vencimento. Cada conta indica quem paga e se é conjunta.
- **Cartões:** um ou mais por pessoa, com compras parceladas. O limite disponível é calculado.
- **Folha de pagamento:** holerite item a item (layout da Globo: salário, INSS, IRRF, coparticipações, odonto), com
  totais, líquido e bases (FGTS, IRRF). Dá para colar o texto do PDF: o app monta as rubricas e ignora CPF, matrícula e
  conta bancária. O líquido vira receita no mês do pagamento e, se marcado, é repetido como “Folha prevista” nos meses
  seguintes até chegar o próximo holerite.
- **Parcelas automáticas:** uma compra de R$ 600 em 2x feita em novembro gera 1/2 de R$ 300 na fatura de dezembro e 2/2
  de R$ 300 na de janeiro (pelo fechamento do cartão, ou no mês que você escolher). Cada parcela pode ser editada ou
  excluída, ou a série inteira.
- **Oliver:** o humor sai do histórico de todos os meses (alegre, tranquilo, curioso, preocupado, bravo, comemorando), a
  roupa muda com a época (Natal, Ano Novo, Carnaval, Páscoa, Dia dos Namorados, São João, Halloween) e ele comemora o
  mesversário de namoro (dia 16), o de casamento (dia 29; 28 em fevereiro sem 29) e o aniversário de casamento (29/07).
- **Começa vazio.** Para ver o app com dados fictícios, use `npm run seed` ou o botão em Configurações.

## Requisitos

- **Node.js 22.18+** (ou 24 LTS). O backend usa recursos nativos do Node: `node:sqlite` para o banco e execução direta de
  TypeScript. O backend **não tem dependências npm nem módulos nativos para compilar**, o que facilita o deploy.

## Rodando

```bash
npm install
npm run dev        # API em http://127.0.0.1:3333 + site em http://localhost:5173
npm run seed       # (opcional) dados de exemplo do casal — só em banco vazio; use -- --force para sobrescrever
npm test           # testes de integração da API
```

Produção (um único processo serve a API e o site):

```bash
npm run build && npm start      # http://127.0.0.1:3333
```

### Nuvem (Docker, com volume persistente)

```bash
docker build -t fintrack .
docker run -p 3333:3333 -v fintrack-data:/data -e API_TOKEN=um-token-longo fintrack
```

O banco fica em `/data/fintrack.db`, que precisa estar no volume. Funciona em Fly.io, Railway, Render e similares, desde que
você monte um volume em `/data`. Defina as contas do app (`USER_EMAIL`/`USER_PASSWORD` e `SPOUSE_EMAIL`/`SPOUSE_PASSWORD`):
o servidor grava no banco só o hash da senha, e o app entra com e-mail e senha. `API_TOKEN` continua valendo para o site.
`GET /api/health` fica aberto para a checagem de saúde do provedor.

### Variáveis (`.env`, veja `.env.example`)

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `3333` | Porta da API |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` em nuvem/rede **com** `API_TOKEN` |
| `DATABASE_FILE` | `data/fintrack.db` | Caminho do banco SQLite |
| `API_TOKEN` | — | Token fixo do site: exige `Authorization: Bearer <token>` em `/api` |
| `USER_EMAIL` / `USER_PASSWORD` | — | Conta 1 do app (login por e-mail e senha); `USER_NAME` é opcional |
| `SPOUSE_EMAIL` / `SPOUSE_PASSWORD` | — | Conta 2 do app; `SPOUSE_NAME` é opcional |
| `CORS_ORIGIN` | — | Origens liberadas (separadas por vírgula) quando o site fica em outro domínio |
| `VITE_API_URL` / `VITE_API_TOKEN` | — | Endereço/token embutidos no build do site (também configuráveis na tela) |

## Regra do acerto via Pix

1. **Entradas combinadas:** soma das receitas das duas pessoas no mês, incluindo as conjuntas.
2. **Despesas conjuntas:** contas fixas, parcelas de cartão e gastos avulsos marcados como "do casal", pagos ou ainda pendentes.
3. **Sobra líquida** = entradas − despesas conjuntas.
4. **Parte de cada um** = sobra × proporção. O padrão é 50/50, ajustável em Configurações.
5. **Ficou com** = entradas da pessoa − despesas conjuntas que ela pagou.
6. **Pix:** quem ficou com mais do que a própria parte envia a diferença para a outra pessoa.

Despesas **pessoais** e **VA/VR** ficam fora do acerto. O botão "Marcar Pix como feito" registra o acerto do mês. Se um lançamento
mudar depois disso, o app avisa que o registro ficou desatualizado.

## App Android nativo (`android/`)

Kotlin 2.0 + Jetpack Compose + Material 3, OkHttp e kotlinx.serialization. `minSdk 26` (Android 8.0+).

**Instalar no celular (sem Android Studio)**

O GitHub gera o APK sozinho (`.github/workflows/android.yml`):

1. A cada mudança na pasta `android/` enviada ao GitHub — ou em **Actions → App Android (APK) → Run workflow** —
   o GitHub compila o app (leva uns 5–8 minutos).
2. Quando terminar, abra **Releases** no repositório (pelo celular, logado no GitHub) e toque em `fintrack.apk`.
3. O Android pede para permitir "instalar apps desta fonte" — permita para o navegador e toque em **Instalar**.
4. As próximas versões instalam por cima, sem perder a conexão, porque todas são assinadas com a mesma chave
   (`android/app/fintrack.keystore`, guardada no repositório privado).

Com Android Studio: abra a pasta `android/` e use ▶︎ ou **Build → Build APK(s)**; pelo terminal,
`cd android && ./gradlew assembleRelease`.

Visual: tema pastel "algodão-doce" (creme, rosa, menta, lavanda) com a fonte Poppins (licença OFL, em `res/font`).

**Os dois celulares com os mesmos dados**

Os dados ficam no SQLite do servidor, não no celular. Para os dois aparelhos verem tudo igual:

- Publique a API na nuvem (Docker, veja abaixo) com HTTPS e com as duas contas (`USER_EMAIL`/`USER_PASSWORD` e
  `SPOUSE_EMAIL`/`SPOUSE_PASSWORD`).
- Na primeira abertura, cada celular entra com o seu e-mail e a sua senha (o endereço do servidor já vem preenchido em
  `DEFAULT_API_URL`, em `data/Api.kt`).
- A conta define a pessoa daquele aparelho, que é quem paga por padrão nos lançamentos feitos nele.
- Em **Ajustes → Conta** dá para ver o e-mail que entrou e **Sair** (troca de conta sem desinstalar).

Para testar antes do deploy:

- Emulador com a API no seu computador: `http://10.0.2.2:3333`.
- Celular na mesma rede Wi-Fi: `http://IP-DO-COMPUTADOR:3333`. Inicie a API com `HOST=0.0.0.0` e um `API_TOKEN`.

**O que tem no app**

- **Início:** Oliver, KPIs do mês, rosca por categoria, fluxo diário e extrato. Tocar num item do extrato abre as
  parcelas ou o holerite, ou exclui o lançamento.
- **Folha & Rendas:** holerites rubrica por rubrica (com “Colar do PDF”), receitas PJ/NF e outras, e carteiras VA/VR.
- **Cartões & Fixas:** cartões com limite usado, faturas do mês, série de parcelas (editar ou excluir uma ou todas) e
  contas fixas com marcar como paga.
- **Casal & Pix:** acerto do mês, “Marcar Pix como feito”, copiar o resumo e histórico de acertos.
- Em todas as abas: puxar para atualizar, seletor de mês e de visão (casal / você / ela) e botão **+**.

Os cálculos (resumo, faturas, acerto, humor do Oliver) vêm prontos do servidor em `GET /api/dashboard`, os mesmos do
site. A arte do Oliver em Kotlin é gerada de `shared/oliverArt.ts` com `node scripts/gen-oliver-kotlin.ts`.

## Estrutura

```
shared/            Regras de negócio usadas pelo backend e pelo frontend
  types.ts         Receitas (CLT/PJ_NF/OTHER, titular), despesas, cartões, carteiras VA/VR, acertos
  finance.ts       Visões (scopeState), recorrência, parcelas, faturas, KPIs, VA/VR, acerto via Pix, extrato
  validation.ts    Validação dos payloads + conversão de backups antigos
  seed.ts          Dados de exemplo do casal
  categories.ts    Categorias (Mercado, Refeições, Moradia, …) e cores
  format.ts        BRL (Intl pt-BR), datas e meses
  payslipParser.ts Leitura do texto do holerite (PDF copiado)
  oliver.ts        Humor do Oliver pelo histórico, épocas do ano e datas do casal
  oliverArt.ts     Acessórios vetoriais das épocas, posicionados sobre os adesivos
  dashboard.ts     Painel do mês já calculado (usado pelo app Android)
assets/oliver/     Adesivos do Oliver (emoções e festividades)
server/
  src/db.ts        SQLite, schema e migrações (PRAGMA user_version; v2 converte bancos antigos)
  src/seed.ts      npm run seed
  src/repository.ts  Acesso a dados (centavos inteiros no banco)
  src/app.ts       Rotas REST, erros, arquivos estáticos
  src/index.ts     Inicialização
  test/api.test.ts Testes de integração (node:test)
web/
  src/api/         Cliente HTTP (interface FinanceBackend)
  src/hooks/       Store (carrega/salva via API), atalhos, data de hoje
  src/components/  KPIs, acerto, gráficos, contas fixas, cartões, VA/VR, extrato, folha, Oliver, configurações
android/           App Android nativo (Kotlin + Jetpack Compose)
  app/src/main/java/com/fintrack/casal/
    data/          Modelos, cliente REST (OkHttp), formatação pt-BR, endereço/token (DataStore)
    AppViewModel.kt  Estado do app: mês, visão, painel do mês, gravações
    ui/screens/    Início, Folha & Rendas, Cartões & Fixas, Casal & Pix, Ajustes, conexão
    ui/sheets/     Bottom sheets: lançamento (+), holerite, parcelas, cartão, VA/VR
    ui/components/ Gráficos pastel (rosca e barras), cartão, KPIs, campos
    ui/oliver/     Oliver em Canvas (adesivo + acessórios da época; OliverArt.kt é gerado)
  app/src/main/res/drawable-nodpi/  Adesivos do Oliver
```

## API

| Método | Rota | |
|---|---|---|
| GET | `/api/health`, `/api/info` | Saúde · informações do servidor/banco |
| GET | `/api/state` | Todos os dados |
| GET | `/api/summary?month=AAAA-MM&scope=USER\|SPOUSE\|COUPLE` | KPIs do mês na visão escolhida |
| GET | `/api/settlement?month=AAAA-MM` | Cálculo do acerto do casal (demonstrativo + Pix) |
| POST / DELETE | `/api/settlements`, `/api/settlements/:month` | Registrar / desfazer o Pix do mês |
| GET / PUT | `/api/settings` | Nomes do casal e divisão da sobra |
| POST / PUT / DELETE | `/api/incomes[/:id]` | Receitas (`kind`, `owner`, `nfNumber`, `issueDate`). `DELETE ?fromMonth=` encerra recorrentes |
| POST / PUT / DELETE | `/api/transactions[/:id]` | Gastos avulsos (Pix, débito, dinheiro; `paidBy`, `shared`) |
| POST / PUT / DELETE | `/api/fixed-expenses[/:id]` | Contas fixas (`paidBy`, `shared`) |
| PUT | `/api/fixed-expenses/:id/payments/:month` | `{ "paid": true }` |
| POST / PUT / DELETE | `/api/cards[/:id]`, `/api/card-expenses[/:id]` | Cartões (`owner`) e compras parceladas (`shared`) |
| POST / PUT / DELETE | `/api/benefit-wallets[/:id]`, `/api/benefit-transactions[/:id]` | Carteiras VA/VR e seus lançamentos |
| GET | `/api/dashboard?month=AAAA-MM&scope=` | O mês inteiro calculado: resumo, extrato, faturas, fixas, rendas, VA/VR, acerto, Oliver |
| GET | `/api/history?scope=` | Entradas, saídas e sobra de todos os meses |
| GET | `/api/oliver?date=AAAA-MM-DD` | Humor, roupa da época e data especial do Oliver |
| POST / PUT / DELETE | `/api/payslips[/:id]` | Holerites com rubricas (`items`) |
| POST | `/api/payslips/parse` | `{ "text": "…" }` → rascunho do holerite + avisos |
| GET | `/api/card-expenses/:id/installments` | Série de parcelas de uma compra |
| PUT / DELETE | `/api/card-installments/:id` | Editar o valor (`{ "amount": 310 }`) ou excluir uma parcela |
| GET / POST / DELETE | `/api/export`, `/api/import`, `/api/data` | Backup (aceita backups antigos), restauração, apagar tudo |

Os valores trafegam em reais (`1234.56`) e são guardados em centavos. Erros de validação voltam como `422 { error, fields }`.

## Regras de negócio

- **Visão individual:** mostra as receitas da pessoa (mais a parte dela nas receitas conjuntas), o que ela pagou, os cartões
  dela e as carteiras VA/VR dela.
- **VA/VR:** o saldo é a soma dos créditos mensais e avulsos menos os gastos, até hoje. Os gastos aparecem nas categorias
  (ex.: Mercado), mas não no saldo da conta.
- **Saldo livre real** = receitas da conta já recebidas − (contas fixas pagas + gastos avulsos da
  conta + parcelas de cartão do mês).
- **Comprometimento** = (fixas + cartões + gastos avulsos da conta) ÷ receita prevista.
- **Contas fixas**: o status pago/pendente é guardado por mês. Remover uma conta recorrente encerra
  a partir do mês atual.
- **Cartões**: uma compra feita antes do dia de fechamento entra na fatura do mês; no dia do fechamento
  ou depois, entra na fatura seguinte. A fatura conta no mês do vencimento. A diferença do
  arredondamento das parcelas vai para a 1ª parcela. O limite disponível é calculado:
  limite − parcelas ainda não vencidas.
