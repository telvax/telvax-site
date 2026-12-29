# Telvax site

Site oficial unificado da Telvax: páginas do brand book **e** documentação, publicado em
<https://telvax.github.io/> por [`telvax/telvax.github.io`](https://github.com/telvax/telvax.github.io).

Antes havia três sites: `telvax.github.io/telvax/` (documentação Astro/Starlight), `telvax.github.io/website`
(landing estática em inglês) e este `telvax-site` (site dinâmico). Agora tudo vive aqui:

- **Páginas do brand book** em `pages/*.dc.html`: `/`, `/linguagem`, `/benchmarks`, `/docs` (catálogo
  pesquisável), `/projeto`, `/baixar`, `/celular`.
- **Documentação** gerada em build a partir do Markdown de `telvax/telvax/docs/` (e de
  `docs-pt-br`, `docs-es`, `docs-zh-cn`), servida sob `/docs/`, `/docs/pt-br/`, `/docs/es/` e `/docs/zh-cn/`.
- **Dados dinâmicos viraram snapshot de build**: `/api/status.json`, `/api/benchmarks.json` e
  `/api/docs-index.json` são gerados pelo workflow; os cards de releases em `/baixar` leem `/api/status.json`.
- `telvax.github.io/telvax/` e `telvax.github.io/website/` redirecionam para `https://telvax.github.io/`.

## Build estático

```sh
npm ci
GITHUB_TOKEN="$(gh auth token)" npm run build   # gera _site/
npm test                                        # valida páginas e links internos
python3 -m http.server 8000 --directory _site   # http://localhost:8000/
```

`scripts/build.mjs` busca o Markdown dos quatro repositórios na branch `main`, renderiza com `marked`
e aplica o layout do brand book (cabeçalho/rodapé de `public/`, sidebar, seletor de idioma, links
reescritos para as rotas do site unificado). O workflow de `telvax/telvax.github.io` roda esse build
diariamente e publica `_site/` no GitHub Pages.

## Modo dinâmico (local / servidor)

`server.mjs` continua disponível para rodar o site com APIs ao vivo (`/api/status`, `/api/benchmarks`,
`/api/docs`, `/api/stream`, `/api/webhook`) em `127.0.0.1:3100`:

```bash
cp .env.example .env
npm start
# ou docker compose up -d --build
```

Não é a hospedagem pública: o site público é estático no GitHub Pages.

## Identidade

O Visual segue o brand book: Carbono `#0E0F11`, Osso `#EDEBE4` e Volt `#D7FF3F` como único acento;
Space Grotesk para títulos e texto, JetBrains Mono para código e labels; cantos retos.

| Arquivo | Uso |
|---|---|
| `assets/brand/*` (em `telvax/telvax-site` / brand book) | símbolo, avatar e preview social |
| `public/icon.svg` | favicon do site |
| `public/_runtime/` | runtime das páginas `.dc.html` |

## License

Dual-licensed under MIT (`LICENSE-MIT`) or Apache 2.0 (`LICENSE-APACHE`), at your option.
