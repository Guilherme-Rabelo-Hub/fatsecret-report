import 'dotenv/config';
import { fetchRange } from './fetch.js';
import { transform }  from './transform.js';
import { renderHTML } from './report.js';
import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs() {
  const args = process.argv.slice(2);
  const get  = flag => { const i = args.indexOf(flag); return i !== -1 ? args[i + 1] : null; };
  const from = get('--from');
  const to   = get('--to') ?? from;

  if (!from) {
    console.error('Uso: node index.js --from AAAA-MM-DD [--to AAAA-MM-DD]');
    console.error('Exemplo: node index.js --from 2026-05-01 --to 2026-05-28');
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

  console.log(`\n✅ Relatório gerado: dist/index.html`);
}

main().catch(err => {
  console.error('\n❌ Erro:', err.message);
  process.exit(1);
});
