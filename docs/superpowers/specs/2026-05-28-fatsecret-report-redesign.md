# FatSecret Report — Redesign Spec
**Data:** 2026-05-28

---

## Problema

O relatório alimentar atual gera um PDF via CLI (`node index.js --from ... --to ...`). Para uso em consultas médicas, o usuário precisa de acesso pelo celular sem depender do PC. O PDF também não é interativo — todas as informações ficam sempre visíveis, dificultando a leitura rápida durante uma consulta.

---

## Solução

Substituir a geração de PDF por um HTML autocontido publicado via GitHub Actions no GitHub Pages. O usuário dispara a geração pelo app GitHub no celular; o relatório fica disponível numa URL fixa acessível de qualquer dispositivo.

---

## Arquitetura

```
GitHub mobile app
  → workflow_dispatch (date_from, date_to)
  → GitHub Actions (ubuntu-latest)
      → node index.js → dist/index.html
      → push dist/ → gh-pages branch
  → GitHub Pages (usuario.github.io/fatsecret-report/)
  → Browser no celular
```

**Repositório:** público no GitHub (URL não contém dados pessoais; apenas o HTML publicado os contém)

**Secrets do GitHub** (criptografados):
- `FATSECRET_CONSUMER_KEY`
- `FATSECRET_CONSUMER_SECRET`
- `OAUTH_TOKEN`
- `OAUTH_TOKEN_SECRET`
- `PATIENT_NAME`

---

## Fluxo de uso

1. Antes da consulta: GitHub app → Actions → "Gerar Relatório Alimentar" → Run workflow → inserir `date_from` e `date_to` (AAAA-MM-DD)
2. Aguardar ~2 min a notificação de conclusão
3. Na consulta: abrir `usuario.github.io/fatsecret-report/` no celular
4. Interagir com o relatório: expandir/retrair refeições conforme necessário

---

## Design do relatório (HTML)

### Visual
- Estética Apple/minimalista: `system-ui`, fundo `#f5f5f7`, cards brancos com sombra sutil
- Sem bordas pesadas — separadores finos `#e5e5ea`
- Accent: `#007aff`

### Estrutura por dia
- Card por dia com header (dia da semana + data)
- Uma linha por refeição com `<details>/<summary>`:
  - **Sempre visível:** ícone + nome da refeição (negrito) + subtotais (kcal, Carb, Fibra, Prot., Gord., Sódio)
  - **Expansível:** tabela de itens detalhados
- Refeições retraídas por padrão (visão compacta inicial)
- Total do dia em faixa cinza no rodapé do card (sempre visível)

### Controles
- Botões "Expandir tudo / Retrair tudo" no topo

### Tabela de resumo
- Ao final: uma linha por dia com os totais + linha de média diária

### Colunas (Carb Líquidos removido)
`kcal · Carb · Fibra · Prot. · Gord. · Sódio`

---

## Mudanças no código

| Arquivo | Mudança |
|---|---|
| `transform.js` | Remover `carbNet` de todos os cálculos e objetos retornados |
| `report.js` | Reescrever com o novo design (Apple style, `<details>/<summary>`, sem date picker) |
| `index.js` | Remover puppeteer e geração de PDF; escrever `dist/index.html`; saída para gh-pages |
| `package.json` | Remover dependência `puppeteer` |
| `.github/workflows/gerar-relatorio.yml` | Novo — workflow com `workflow_dispatch`, inputs de data, deploy para gh-pages |

---

## Workflow GitHub Actions

```yaml
name: Gerar Relatório Alimentar
on:
  workflow_dispatch:
    inputs:
      date_from:
        description: 'Data inicial (AAAA-MM-DD)'
        required: true
      date_to:
        description: 'Data final (AAAA-MM-DD)'
        required: true
jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd fatsecret-report && npm install
      - run: cd fatsecret-report && node index.js --from ${{ inputs.date_from }} --to ${{ inputs.date_to }}
        env:
          FATSECRET_CONSUMER_KEY:    ${{ secrets.FATSECRET_CONSUMER_KEY }}
          FATSECRET_CONSUMER_SECRET: ${{ secrets.FATSECRET_CONSUMER_SECRET }}
          OAUTH_TOKEN:               ${{ secrets.OAUTH_TOKEN }}
          OAUTH_TOKEN_SECRET:        ${{ secrets.OAUTH_TOKEN_SECRET }}
          PATIENT_NAME:              ${{ secrets.PATIENT_NAME }}
      - uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./fatsecret-report/dist
```

---

## Fora do escopo

- Date picker interativo no HTML final (datas definidas na geração)
- Autenticação na URL (repo público, URL não-óbvia)
- Export PDF a partir do browser (pode ser feito via Ctrl+P do browser nativamente)
- Histórico de relatórios anteriores
