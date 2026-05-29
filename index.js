import 'dotenv/config';
import { fetchRange } from './fetch.js';
import { transform }  from './transform.js';
import { renderHTML } from './report.js';
import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function toISO(date) {
  return date.toISOString().slice(0, 10);
}

function parseArgs() {
  const args  = process.argv.slice(2);
  const get   = flag => { const i = args.indexOf(flag); return i !== -1 ? args[i + 1] : null; };
  const today = new Date();
  const minus15 = new Date(today);
  minus15.setDate(today.getDate() - 15);

  const from = get('--from') || toISO(minus15);
  const to   = get('--to')   || toISO(today);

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

  console.log(`\n✅ Relatório gerado: dist/index.html`);
}

main().catch(err => {
  console.error('\n❌ Erro:', err.message);
  process.exit(1);
});
