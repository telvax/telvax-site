# telvax-site

Site oficial da Telvax: landing pages do brand book visual + endpoints dinâmicos de auto-atualização.

## Páginas (do brand book)

| Rota | Artefato |
| --- | --- |
| `/` | Início (`Site-Home.dc.html`) |
| `/linguagem` | Linguagem (`Site-Linguagem.dc.html`) |
| `/benchmarks` | Benchmarks (`Site-Benchmarks.dc.html`) |
| `/docs` | Docs (`Site-Docs.dc.html`) |
| `/projeto` | Projeto e investidores (`Site-Projeto.dc.html`) |
| `/baixar` | Baixar (`Site-Baixar.dc.html`) |
| `/celular` | Início no celular (`Site-Celular.dc.html`) |

Cabeçalho e rodapé são componentes reutilizados (`public/SiteHeader.dc.html`, `public/SiteFooter.dc.html`) e toda a interatividade original (seletor de dimensões do tensor, playground de `@endpoint`, abas de benchmarks, busca de docs, seletor de idioma, botões de copiar comando) roda via `public/_runtime/`.

## Endpoints dinâmicos

- `GET /health`
- `GET /api/status` — branches `main` / `pre-release` / `develop`, releases, issues, RFCs, benchmarks e índice de docs, com cache de 60s e snapshot em `data/cache.json`.
- `GET /api/benchmarks?scale=...` — resultados reais de `results/aggregated/summary.json` + metodologia e paridade.
- `GET /api/docs?branch=...&file=...` — Markdown ao vivo de `telvax/telvax`.
- `POST /api/refresh` — força atualização (`x-refresh-secret`).
- `POST /api/webhook` — webhook GitHub com HMAC-SHA256 (`GITHUB_WEBHOOK_SECRET`).
- `GET /api/stream` — SSE de mudanças de branches.

## Rodar

```bash
cp .env.example .env
npm start            # porta 3100 em 127.0.0.1
# ou
docker compose up -d --build
```

`BENCH_REPO_DIR_HOST` aponta para o checkout local de `telvax/telvax-benchmarks` (montado somente leitura), de onde vêm os números reais de benchmark.
