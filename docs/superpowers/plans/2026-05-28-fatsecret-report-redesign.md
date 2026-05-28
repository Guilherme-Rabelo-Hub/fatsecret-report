# FatSecret Report Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir geração de PDF por HTML interativo publicado via GitHub Actions no GitHub Pages, acessível no celular durante consultas médicas.

**Architecture:** GitHub Actions recebe inputs de data via `workflow_dispatch`, roda `node index.js`, gera `dist/index.html` autocontido com design Apple/minimalista e expand/collapse por refeição, e publica no GitHub Pages via `peaceiris/actions-gh-pages`.

**Tech Stack:** Node.js 20, axios, oauth-1.0a, date-fns, GitHub Actions, GitHub Pages

---

## File Map

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `fatsecret-report/transform.js` | Modificar | Remover carbNet de todos os cálculos |
| `fatsecret-report/report.js` | Reescrever | Novo design Apple com details/summary |
| `fatsecret-report/index.js` | Modificar | Saída HTML para dist/, sem PDF/puppeteer |
| `fatsecret-report/package.json` | Modificar | Remover puppeteer |
| `fatsecret-report/.gitignore` | Criar | Ignorar node_modules, .env, dist/ |
| `fatsecret-report/.github/workflows/gerar-relatorio.yml` | Criar | Workflow de geração e deploy |

---

## Task 1: Remover carbNet de transform.js

**Files:**
- Modify: `fatsecret-report/transform.js`

- [ ] **Substituir o arquivo completo:**

```js
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const MEAL_LABELS = {
  breakfast: 'Café da Manhã',
  lunch:     'Almoço',
  dinner:    'Jantar',
  other:     'Outros / Lanches',
};

const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'other'];

function num(val) { return parseFloat(val) || 0; }

function calcNutrients(entry) {
  return {
    name:    entry.food_entry_name,
    serving: entry.serving_description ?? '',
    cal:     num(entry.calories),
    carb:    num(entry.carbohydrate),
    fiber:   num(entry.fiber),
    prot:    num(entry.protein),
    fat:     num(entry.fat),
    sodium:  num(entry.sodium),
  };
}

function sumNutrients(items) {
  return items.reduce(
    (acc, i) => ({
      cal:    acc.cal    + i.cal,
      carb:   acc.carb   + i.carb,
      fiber:  acc.fiber  + i.fiber,
      prot:   acc.prot   + i.prot,
      fat:    acc.fat    + i.fat,
      sodium: acc.sodium + i.sodium,
    }),
    { cal: 0, carb: 0, fiber: 0, prot: 0, fat: 0, sodium: 0 }
  );
}

function round1(n) { return Math.round(n * 10) / 10; }

function formatNutrients(n) {
  return {
    cal:    Math.round(n.cal),
    carb:   `${round1(n.carb)}g`,
    fiber:  `${round1(n.fiber)}g`,
    prot:   `${round1(n.prot)}g`,
    fat:    `${round1(n.fat)}g`,
    sodium: `${Math.round(n.sodium)}mg`,
  };
}

export function transform(rawDays) {
  const days = rawDays.map(({ date, entries }) => {
    const byMeal = {};
    for (const key of MEAL_ORDER) byMeal[key] = [];

    for (const entry of entries) {
      const mealKey = (entry.meal ?? entry.eating ?? '').toLowerCase();
      const key = mealKey in byMeal ? mealKey : 'other';
      byMeal[key].push(calcNutrients(entry));
    }

    const meals = MEAL_ORDER
      .filter(key => byMeal[key].length > 0)
      .map(key => ({
        key,
        label:    MEAL_LABELS[key],
        subtotal: formatNutrients(sumNutrients(byMeal[key])),
        subtotalRaw: sumNutrients(byMeal[key]),
        items:    byMeal[key].map(i => ({
          name:      i.name,
          serving:   i.serving,
          cal:       Math.round(i.cal),
          carb:      `${round1(i.carb)}g`,
          fiber:     `${round1(i.fiber)}g`,
          prot:      `${round1(i.prot)}g`,
          fat:       `${round1(i.fat)}g`,
          sodium:    `${Math.round(i.sodium)}mg`,
        })),
      }));

    const totalRaw = sumNutrients(Object.values(byMeal).flat());

    return {
      date,
      dateLabel: format(date, "EEEE, dd/MM/yyyy", { locale: ptBR })
        .replace(/^\w/, c => c.toUpperCase()),
      isEmpty: entries.length === 0,
      meals,
      total: formatNutrients(totalRaw),
      totalRaw,
    };
  });

  const filledDays = days.filter(d => !d.isEmpty);
  const avg = filledDays.length > 0
    ? formatNutrients(
        Object.fromEntries(
          Object.entries(sumNutrients(filledDays.map(d => d.totalRaw)))
            .map(([k, v]) => [k, v / filledDays.length])
        )
      )
    : null;

  return { days, avg, filledCount: filledDays.length };
}
```

- [ ] **Commit:**
```bash
git add fatsecret-report/transform.js
git commit -m "refactor: remove carbNet from transform"
```

---

## Task 2: Reescrever report.js com novo design

**Files:**
- Modify: `fatsecret-report/report.js`

- [ ] **Substituir o arquivo completo:**

```js
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const MEAL_ICONS = {
  breakfast: '☀️',
  lunch:     '🍽️',
  dinner:    '🌙',
  other:     '🫙',
};

const CSS = `
:root {
  --bg:      #f5f5f7;
  --surface: #ffffff;
  --border:  #e5e5ea;
  --text:    #1d1d1f;
  --text-2:  #6e6e73;
  --text-3:  #aeaeb2;
  --accent:  #007aff;
  --radius:  12px;
  --shadow:  0 1px 3px rgba(0,0,0,.06), 0 4px 16px rgba(0,0,0,.04);
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
  font-size: 13px; color: var(--text); background: var(--bg);
  -webkit-font-smoothing: antialiased;
}
.page { max-width: 780px; margin: 0 auto; padding: 32px 20px 80px; }
.report-header { margin-bottom: 24px; }
.report-header h1 { font-size: 22px; font-weight: 600; letter-spacing: -.3px; }
.report-header .meta { font-size: 12px; color: var(--text-2); margin-top: 4px; }
.controls { display: flex; gap: 8px; margin-bottom: 16px; }
.ctrl-btn {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 8px; padding: 5px 12px; font-size: 11px;
  font-weight: 500; font-family: inherit; color: var(--text-2); cursor: pointer;
}
.ctrl-btn:hover { color: var(--text); border-color: #bbb; }
.day-card {
  background: var(--surface); border-radius: var(--radius);
  box-shadow: var(--shadow); margin-bottom: 16px; overflow: hidden;
}
.day-header {
  padding: 12px 20px; border-bottom: 1px solid var(--border);
  display: flex; align-items: baseline; gap: 8px;
}
.day-name { font-size: 13px; font-weight: 600; text-transform: capitalize; }
.day-date { font-size: 12px; color: var(--text-2); }
details.meal { border-bottom: 1px solid var(--border); }
details.meal:last-of-type { border-bottom: none; }
summary.meal-row {
  display: grid; grid-template-columns: 16px 22px 130px 1fr;
  align-items: center; gap: 8px; padding: 10px 20px;
  cursor: pointer; list-style: none; user-select: none;
}
summary.meal-row::-webkit-details-marker { display: none; }
summary.meal-row:hover { background: var(--bg); }
.chevron { font-size: 9px; color: var(--text-3); transition: transform .15s; justify-self: center; }
details[open] > summary .chevron { transform: rotate(90deg); }
.meal-icon { font-size: 14px; }
.meal-name { font-size: 13px; font-weight: 700; color: var(--text); letter-spacing: -.1px; }
.meal-nums { display: grid; grid-template-columns: repeat(6, 1fr); }
.meal-num { text-align: right; padding: 0 4px; }
.meal-num .v { font-size: 12px; font-weight: 500; color: var(--text); }
.meal-num .u { font-size: 10px; color: var(--text-3); display: block; margin-top: 1px; }
.meal-items { padding: 0 20px 12px; }
table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
thead tr { border-bottom: 1px solid var(--border); }
th {
  font-size: 10px; font-weight: 500; color: var(--text-3);
  text-align: right; padding: 6px 6px 4px;
  letter-spacing: .3px; text-transform: uppercase;
}
th.col-food { text-align: left; }
td { text-align: right; padding: 5px 6px; border-bottom: 1px solid var(--bg); }
td.col-food { text-align: left; }
.serving { color: var(--text-3); font-size: 10px; }
tbody tr:last-child td { border-bottom: none; }
.day-total {
  display: grid; grid-template-columns: 16px 22px 130px 1fr;
  align-items: center; gap: 8px; padding: 10px 20px;
  background: var(--bg); border-top: 1px solid var(--border);
}
.total-label { font-size: 11px; font-weight: 600; color: var(--text-2); text-transform: uppercase; letter-spacing: .5px; }
.summary-section { margin-top: 32px; }
.section-title { font-size: 15px; font-weight: 600; margin-bottom: 12px; letter-spacing: -.2px; }
.summary-card {
  background: var(--surface); border-radius: var(--radius);
  box-shadow: var(--shadow); overflow: hidden;
}
.summary-card table { font-size: 12px; }
.summary-card thead tr { background: var(--bg); }
.summary-card tbody tr:hover { background: #fafafa; }
.summary-card tfoot tr td { font-weight: 700; background: var(--bg); border-top: 2px solid var(--border); }
@media print {
  body { background: #fff; }
  .controls { display: none; }
  .day-card { box-shadow: none; border: 1px solid #eee; page-break-inside: avoid; }
  details.meal { display: block; }
  .meal-items { display: block !important; }
  summary { pointer-events: none; }
  .chevron { display: none; }
}
`;

function mealRow(meal) {
  const s = meal.subtotal;
  const rows = meal.items.map(i => `
    <tr>
      <td class="col-food">${i.name}${i.serving ? ` <span class="serving">${i.serving}</span>` : ''}</td>
      <td>${i.cal}</td><td>${i.carb}</td><td>${i.fiber}</td>
      <td>${i.prot}</td><td>${i.fat}</td><td>${i.sodium}</td>
    </tr>`).join('');

  return `
  <details class="meal">
    <summary class="meal-row">
      <span class="chevron">▶</span>
      <span class="meal-icon">${MEAL_ICONS[meal.key] ?? '🍴'}</span>
      <span class="meal-name">${meal.label}</span>
      <div class="meal-nums">
        <div class="meal-num"><span class="v">${s.cal}</span><span class="u">kcal</span></div>
        <div class="meal-num"><span class="v">${s.carb}</span><span class="u">Carb</span></div>
        <div class="meal-num"><span class="v">${s.fiber}</span><span class="u">Fibra</span></div>
        <div class="meal-num"><span class="v">${s.prot}</span><span class="u">Prot.</span></div>
        <div class="meal-num"><span class="v">${s.fat}</span><span class="u">Gord.</span></div>
        <div class="meal-num"><span class="v">${s.sodium}</span><span class="u">Sódio</span></div>
      </div>
    </summary>
    <div class="meal-items">
      <table>
        <thead><tr>
          <th class="col-food">Alimento</th>
          <th>kcal</th><th>Carb</th><th>Fibra</th>
          <th>Prot.</th><th>Gord.</th><th>Sódio</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </details>`;
}

function dayCard(day) {
  if (day.isEmpty) return `
  <div class="day-card">
    <div class="day-header">
      <span class="day-name">${day.dateLabel.split(',')[0]}</span>
      <span class="day-date">${day.dateLabel.split(', ')[1] ?? ''}</span>
    </div>
    <div style="padding:12px 20px;color:var(--text-3);font-size:12px;">Sem registros.</div>
  </div>`;

  const [dayName, dayDate] = day.dateLabel.split(', ');
  const t = day.total;
  return `
  <div class="day-card">
    <div class="day-header">
      <span class="day-name">${dayName}</span>
      <span class="day-date">${dayDate ?? ''}</span>
    </div>
    ${day.meals.map(mealRow).join('')}
    <div class="day-total">
      <span></span><span></span>
      <span class="total-label">Total</span>
      <div class="meal-nums">
        <div class="meal-num"><span class="v">${t.cal}</span><span class="u">kcal</span></div>
        <div class="meal-num"><span class="v">${t.carb}</span><span class="u">Carb</span></div>
        <div class="meal-num"><span class="v">${t.fiber}</span><span class="u">Fibra</span></div>
        <div class="meal-num"><span class="v">${t.prot}</span><span class="u">Prot.</span></div>
        <div class="meal-num"><span class="v">${t.fat}</span><span class="u">Gord.</span></div>
        <div class="meal-num"><span class="v">${t.sodium}</span><span class="u">Sódio</span></div>
      </div>
    </div>
  </div>`;
}

function summarySection(days, avg) {
  const filled = days.filter(d => !d.isEmpty);
  const rows = filled.map(d => {
    const t = d.total;
    const [, dayDate] = d.dateLabel.split(', ');
    return `<tr>
      <td class="col-food">${dayDate ?? d.dateLabel}</td>
      <td>${t.cal}</td><td>${t.carb}</td><td>${t.fiber}</td>
      <td>${t.prot}</td><td>${t.fat}</td><td>${t.sodium}</td>
    </tr>`;
  }).join('');

  const avgRow = avg ? `<tr>
    <td class="col-food">Média diária</td>
    <td>${avg.cal}</td><td>${avg.carb}</td><td>${avg.fiber}</td>
    <td>${avg.prot}</td><td>${avg.fat}</td><td>${avg.sodium}</td>
  </tr>` : '';

  return `
  <div class="summary-section">
    <div class="section-title">Resumo do período</div>
    <div class="summary-card">
      <table>
        <thead><tr>
          <th class="col-food">Data</th>
          <th>kcal</th><th>Carb</th><th>Fibra</th>
          <th>Prot.</th><th>Gord.</th><th>Sódio</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot>${avgRow}</tfoot>
      </table>
    </div>
  </div>`;
}

export function renderHTML({ days, avg }, fromISO, toISO, patientName) {
  const today   = format(new Date(), "dd/MM/yyyy", { locale: ptBR });
  const fromFmt = fromISO.split('-').reverse().join('/');
  const toFmt   = toISO.split('-').reverse().join('/');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Relatório Alimentar — ${patientName}</title>
  <style>${CSS}</style>
</head>
<body>
<div class="page">
  <div class="report-header">
    <h1>Relatório Alimentar</h1>
    <p class="meta">${patientName} &nbsp;·&nbsp; ${fromFmt} a ${toFmt} &nbsp;·&nbsp; Gerado em ${today}</p>
  </div>
  <div class="controls">
    <button class="ctrl-btn" onclick="document.querySelectorAll('details.meal').forEach(d=>d.open=true)">Expandir tudo</button>
    <button class="ctrl-btn" onclick="document.querySelectorAll('details.meal').forEach(d=>d.open=false)">Retrair tudo</button>
  </div>
  ${days.map(dayCard).join('\n')}
  ${summarySection(days, avg)}
</div>
</body>
</html>`;
}
```

- [ ] **Commit:**
```bash
git add fatsecret-report/report.js
git commit -m "refactor: rewrite report with Apple design and expandable meals"
```

---

## Task 3: Atualizar index.js — saída HTML para dist/

**Files:**
- Modify: `fatsecret-report/index.js`

- [ ] **Substituir o arquivo completo:**

```js
import 'dotenv/config';
import { fetchRange } from './fetch.js';
import { transform } from './transform.js';
import { renderHTML } from './report.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs() {
  const args = process.argv.slice(2);
  const get = flag => { const i = args.indexOf(flag); return i !== -1 ? args[i + 1] : null; };
  const from = get('--from');
  const to   = get('--to') ?? from;

  if (!from) {
    console.error('Uso: node index.js --from AAAA-MM-DD [--to AAAA-MM-DD]');
    process.exit(1);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    console.error('Formato de data inválido. Use AAAA-MM-DD');
    process.exit(1);
  }
  return { from, to };
}

async function main() {
  const { from, to } = parseArgs();
  const patientName  = process.env.PATIENT_NAME || 'Paciente';

  console.log(`\n📊 Relatório Alimentar — ${patientName}`);
  console.log(`   Período: ${from} a ${to}\n`);
  console.log('🔄 Buscando dados no FatSecret...');

  const rawDays = await fetchRange(from, to);
  const data    = transform(rawDays);

  console.log(`\n✅ ${data.filledCount} dia(s) com registros encontrados.`);
  console.log('📄 Gerando relatório...');

  const html    = renderHTML(data, from, to, patientName);
  const distDir = path.join(__dirname, 'dist');

  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');

  console.log(`\n✅ Relatório gerado em dist/index.html`);
}

main().catch(err => {
  console.error('\n❌ Erro:', err.message);
  process.exit(1);
});
```

- [ ] **Verificar localmente:**
```bash
cd fatsecret-report
node index.js --from 2026-05-01 --to 2026-05-07
```
Esperado: `✅ Relatório gerado em dist/index.html`

- [ ] **Abrir dist/index.html no browser e confirmar design Apple com expand/collapse**

- [ ] **Commit:**
```bash
git add fatsecret-report/index.js
git commit -m "refactor: output HTML to dist/index.html, remove PDF/puppeteer"
```

---

## Task 4: Remover puppeteer e criar .gitignore

**Files:**
- Modify: `fatsecret-report/package.json`
- Create: `fatsecret-report/.gitignore`

- [ ] **Atualizar package.json** — remover puppeteer das dependências:

```json
{
  "name": "fatsecret-report",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "auth": "node auth.js",
    "report": "node index.js"
  },
  "dependencies": {
    "axios": "^1.7.2",
    "date-fns": "^3.6.0",
    "dotenv": "^16.4.5",
    "oauth-1.0a": "^2.2.6",
    "open": "^10.1.0"
  }
}
```

- [ ] **Criar .gitignore:**

```
node_modules/
.env
dist/
*.pdf
*.html
!prototipo-expandir.html
```

- [ ] **Desinstalar puppeteer localmente:**
```bash
cd fatsecret-report
npm uninstall puppeteer
npm install
```

- [ ] **Commit:**
```bash
git add fatsecret-report/package.json fatsecret-report/.gitignore
git commit -m "chore: remove puppeteer, add .gitignore"
```

---

## Task 5: Criar workflow GitHub Actions

**Files:**
- Create: `fatsecret-report/.github/workflows/gerar-relatorio.yml`

- [ ] **Criar diretório e arquivo:**
```bash
mkdir -p fatsecret-report/.github/workflows
```

- [ ] **Criar `fatsecret-report/.github/workflows/gerar-relatorio.yml`:**

```yaml
name: Gerar Relatório Alimentar

on:
  workflow_dispatch:
    inputs:
      date_from:
        description: 'Data inicial (AAAA-MM-DD)'
        required: true
        default: ''
      date_to:
        description: 'Data final (AAAA-MM-DD)'
        required: true
        default: ''

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: fatsecret-report/package-lock.json

      - name: Instalar dependências
        run: cd fatsecret-report && npm ci

      - name: Gerar relatório
        run: cd fatsecret-report && node index.js --from "${{ inputs.date_from }}" --to "${{ inputs.date_to }}"
        env:
          FATSECRET_CONSUMER_KEY:    ${{ secrets.FATSECRET_CONSUMER_KEY }}
          FATSECRET_CONSUMER_SECRET: ${{ secrets.FATSECRET_CONSUMER_SECRET }}
          OAUTH_TOKEN:               ${{ secrets.OAUTH_TOKEN }}
          OAUTH_TOKEN_SECRET:        ${{ secrets.OAUTH_TOKEN_SECRET }}
          PATIENT_NAME:              ${{ secrets.PATIENT_NAME }}

      - name: Publicar no GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./fatsecret-report/dist
          commit_message: "relatorio: ${{ inputs.date_from }} a ${{ inputs.date_to }}"
```

- [ ] **Commit:**
```bash
git add fatsecret-report/.github/
git commit -m "ci: add GitHub Actions workflow for report generation"
```

---

## Task 6: Criar package-lock.json e push inicial

O workflow usa `npm ci` que exige `package-lock.json`.

- [ ] **Gerar o lockfile:**
```bash
cd fatsecret-report && npm install
```

- [ ] **Commit do lockfile:**
```bash
git add fatsecret-report/package-lock.json
git commit -m "chore: add package-lock.json for CI"
```

- [ ] **Criar repo no GitHub** (manual):
  - Acesse github.com → New repository
  - Nome: `fatsecret-report`
  - Visibilidade: **Public**
  - Sem README, sem .gitignore (já temos)

- [ ] **Fazer push:**
```bash
cd fatsecret-report
git remote add origin https://github.com/SEU_USUARIO/fatsecret-report.git
git push -u origin main
```

---

## Task 7: Configurar GitHub Secrets e Pages (manual)

- [ ] **Adicionar Secrets** em `github.com/SEU_USUARIO/fatsecret-report/settings/secrets/actions`:

| Secret | Valor (do .env local) |
|---|---|
| `FATSECRET_CONSUMER_KEY` | `751e58d5a59a495bb7185634889f8e50` |
| `FATSECRET_CONSUMER_SECRET` | `0f7b7ad2b6b1431f9053dfb5d8723709` |
| `OAUTH_TOKEN` | valor do .env |
| `OAUTH_TOKEN_SECRET` | valor do .env |
| `PATIENT_NAME` | `Guilherme Abrabelo` |

- [ ] **Habilitar GitHub Pages** em `github.com/SEU_USUARIO/fatsecret-report/settings/pages`:
  - Source: **Deploy from a branch**
  - Branch: `gh-pages` / `/ (root)`
  - Salvar

---

## Task 8: Testar o workflow end-to-end

- [ ] **Disparar o workflow** em `github.com/SEU_USUARIO/fatsecret-report/actions`:
  - Clicar em "Gerar Relatório Alimentar" → "Run workflow"
  - `date_from`: `2026-05-01`
  - `date_to`: `2026-05-07`
  - Clicar "Run workflow"

- [ ] **Aguardar ~2 minutos** e confirmar que a Action passou (ícone verde)

- [ ] **Abrir no browser:** `https://SEU_USUARIO.github.io/fatsecret-report/`
  - Confirmar: header com nome e período
  - Confirmar: cards por dia, refeições retraídas por padrão
  - Confirmar: expand/collapse funcionando
  - Confirmar: totais sempre visíveis
  - Confirmar: tabela de resumo no final

- [ ] **Testar no celular:** abrir a mesma URL no browser do celular e confirmar usabilidade
