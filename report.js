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
  const parts    = day.dateLabel.split(', ');
  const dayName  = parts[0];
  const dayDate  = parts[1] ?? '';

  if (day.isEmpty) return `
  <div class="day-card">
    <div class="day-header">
      <span class="day-name">${dayName}</span>
      <span class="day-date">${dayDate}</span>
    </div>
    <div style="padding:12px 20px;color:var(--text-3);font-size:12px;">Sem registros.</div>
  </div>`;

  const t = day.total;
  return `
  <div class="day-card">
    <div class="day-header">
      <span class="day-name">${dayName}</span>
      <span class="day-date">${dayDate}</span>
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
    const t     = d.total;
    const parts = d.dateLabel.split(', ');
    const label = parts[1] ?? d.dateLabel;
    return `<tr>
      <td class="col-food">${label}</td>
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
