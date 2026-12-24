# Telvax — estado do projeto e proposta (handoff para agentes)

Atualizado em 2026-12-24. Este arquivo existe no Mac (`~/TELVAX-STATE.md`), no Servidor
(`~/TELVAX-STATE.md`) e no repo `telvax/telvax-site` (`STATE.md`).

## 1. O que é a Telvax (proposta)

**"Se compila, serve." / "If it compiles, it fits."**

Telvax é uma linguagem tipada e compilada **para dados, ML e IA**. Lê como Python (indentação, sem
chaves nem ponto e vírgula), mas o **shape do tensor, a coluna da tabela e o corpo JSON da
requisição fazem parte dos tipos**: o compilador confere o programa antes do primeiro lote rodar,
e `@endpoint` gera rotas HTTP validadas a partir da assinatura da função.

Frases de apoio (voz do brand book): *Erro é valor. Shape é tipo. Sem glue code. Tipado até o tensor.*
Tom: frases curtas com ponto final, afirma sem prometer, vocabulário da linguagem primeiro
(shape, tipo, Result, endpoint), humor seco de quem debugou em produção.

Pilares de produto divulgados no site:
- Tabelas Arrow tipadas (`Table[Sale]`), `read_csv`, Parquet, SQL, `telvax schema dados.csv`.
- Tensores com dimensões no tipo (`Tensor[f32, 2, 3]`), dimensões simbólicas `[N]`.
- `std.ml` (features, métricas, floresta, logistic SGD), `std.onnx` (inferência em lote, handoff zero-copy),
  `std.text`, `std.image`, `std.time`.
- `@endpoint` → validação de JSON, 400 antes da função, binário único com `telvax build --serve`.
- `Result` / `?` / `match` / `Option` / `T?` para erros explícitos em pipelines.
- `x |> f(a)` para pipelines na ordem em que acontecem.
- `test_` embutido na linguagem, fixtures, tabela de casos, mocks e cobertura (`--fail-under`).

### Identidade visual (brand book obrigatório)
Fonte: zip `~/Downloads/Telvax — Branding Visual Completo-project.zip` no Mac.
- Paleta: **Volt `#D7FF3F`** (acento único), **Carbono `#0E0F11`** (fundo), **Osso `#EDEBE4`**
  (texto), Grafite `#1B1D21` (superfícies), Aço `#3A3D43` (bordas), Névoa `#9A9C96` (legendas).
- Tipografia: **Space Grotesk** Bold (títulos, tracking -0.03 a -0.055em) + **JetBrains Mono**
  (código, labels caixa-alta, `.tvx`, palavras-chave em Volt). Cantos retos, sem rounded.
- Símbolo: **tensor 2×3 com 4 células acesas formando o "T" entre colchetes**
  (`Tensor[f32, 2, 3]`). Nome sempre minúsculo `telvax`; assinatura `.tvx` sobre Volt em Carbono.
- SVG do símbolo e arquivos originais em `~/telvax-site-src/src/components/Logo.tsx` (versão antiga,
  não usada) e `~/telvax-site-src/pages/*.dc.html` + `public/SiteHeader.dc.html` (versão vigente).

## 2. Sites e repositórios

### Site público (VPS / Tailscale Funnel)
- **URL pública:** https://instance-20260824-0846.tail8cdf27.ts.net/
- **Repo:** `telvax/telvax-site` (commit atual `341637ab`, branch `main`)
- **Código em execução no Servidor:** `~/telvax-site-src`
- **Processo:** `node server.mjs` em `127.0.0.1:3100` (porta 3000 está ocupada pelo container `homepage`);
  logs em `~/telvax-site.log`. `Tailscale Funnel --bg 3100` expõe HTTPS público.
- **Stack:** Node 18+ puro, sem dependências npm. Páginas `.dc.html` do brand book em `pages/`,
  componentes `SiteHeader.dc.html` / `SiteFooter.dc.html` e `_runtime/` em `public/`.
- **Rotas:** `/` (Site-Home), `/linguagem`, `/benchmarks`, `/docs`, `/projeto`, `/baixar`, `/celular`.
- **Endpoints dinâmicos:** `/health`, `/api/status` (branches `main`/`pre-release`/`develop`, releases,
  issues, RFCs, docsIndex), `/api/benchmarks`, `/api/docs`, `/api/refresh`, `/api/webhook`, `/api/stream`.
- **Auto-atualização:** cache em memória + `data/cache.json` com TTL 60s; fontes: GitHub API + checkout
  local `~/telvax-benchmarks/results/aggregated/summary.json` (montado read-only no Docker Compose).
- **O site Next.js anterior foi EXCLUÍDO** (processo, diretório e histórico do repo substituídos).

### Repos relacionados
| Repo | Estado / papel |
| --- | --- |
| `telvax/telvax` | `origin/develop` ≈ `6f1f92c` (distribuição, docs/traduções e automação já mergeadas; ver §6). O worktree `~/telvax-perf`, branch `perf/beat-baselines`, **PR #695** é de outra sessão ativa — não mexer. |
| `telvax-site` | site estático+dinâmico descrito acima. |
| `telvax/telvax-benchmarks` | `main` `c585777`; resultados reais em `~/telvax-benchmarks/results/aggregated/summary.json` (pipeline de fraude, 5 linguagens, commit Telvax `9657cf4`). |
| `telvax/rfcs`, `docs-pt-br`, `docs-es`, `docs-zh-cn` | RFCs e traduções separadas. |

## 3. Estado das issues de performance (#681–#684) e PR #695

Todos os números abaixo foram **medidos de verdade** em 2026-12-24 na VM Oracle Ampere arm64,
2 núcleos, 11 GB (mediana de 5 após 1 descartada, processo completo incluído), no worktree
`~/telvax-perf` com `CARGO_TARGET_DIR=/home/ubuntu/telvax-src/target`.

| Issue | Antes | Melhor medido | Baseline | Status honesto |
| --- | ---: | ---: | ---: | --- |
| **#683 floresta** | 0,206 s (7,9% pior que sklearn 0,191 s, README dizia "even") | **0,046 s** | sklearn 0,175 s | ✅ **fechada** — 3,8× mais rápido; README `benchmarks/ports/README.md` corrigido |
| **#681 média 1M** | 222,5 ms | **72,3 ms** | pandas 78,5 ms | ✅ meta batida (1,09×) |
| **#681 média 100k** | 41,9 ms | **26,5 ms** | pandas 19,0 ms | ⚠️ issue aberta: piso de ~14,3 ms de startup do binário (`telvax run` trivial) + ~12 ms decode impedem superar o parser C do pandas sem reformular o startup do CLI |
| **#682 describe 1M** | 1747,3 ms (1,5× pior) | **1127,2 ms** | pandas 1177,8 ms (nativo AOT 1027,8 ms) | ⚠️ aberta: saiu de derrota para empate técnico / vitória estreita (2–7% conforme rodada, carga de fundo `llama-server`), margem ≥5% instável |
| **#684 inferência ONNX** | 0,453 s (3,5% pior) | **0,446 s** | Python 0,439 s (faixa 0,439–0,496 s) | ⚠️ aberta: empate técnico na régua de 5%; total 0,696 s × 1,919 s (2,76×), 25/25 previsões idênticas |

Corretude verificada: meios idênticos a 4 casas decimais no `kaggle` (`84825.9841`,
`84941.9542`); `CHECK describe: all four agree ((4, 'ea8ad9bacbb1'))` (JSON byte-idêntico nos 4
lados); 25/25 previsões e 4 métricas idênticas no `fruit`.

### Mudanças no PR #695 (`perf/beat-baselines`)
- `runtime/src/value.rs` + `runtime/src/table.rs`: `TableVal` lazy para CSV (`csv_source` +
  `OnceLock<Result<RecordBatch, String>>` + cache por coluna); `field_column` resolve metadados
  dos campos declarados sem materializar o batch; `read_csv_column` usa `mmap` (`CsvMap`),
  `memchr3` SIMD e 2 threads para colunas `f64` grandes, com fallback integral ao leitor Arrow
  para aspas, tipos não suportados ou linhas irregulares.
- `runtime/src/native_table.rs` + `runtime/src/std_impl.rs`: `frame_summary` e
  `std.frame.to_json` passam a usar `summarize`/`frame_to_json` streaming com typed hash sets.
- `runtime/src/table.rs` (`reduce_scalar`) e `runtime/src/tensor.rs` (`reduce_sum_mean`):
  reduções sem `cast`/`Vec` desnecessários, preservando `pairwise_sum` (RFC 0050).
- `runtime/src/onnx.rs`: `with_intra_threads(available_parallelism())` (testar 1 thread piorou).
- `runtime/Cargo.toml`: `memchr = "2"`, `libc = "0.2"`.
- READMEs de `benchmarks/kaggle`, `benchmarks/tables`, `benchmarks/ports` e
  `benchmarks/fruit-classification/BENCHMARK.md` atualizados com números reais e derrotas.

### Arquivos úteis no Servidor
- `~/perf`*: `perf-all.sh` (bateria completa), `perf-final2.txt` (última bateria consistente),
  `perf-forest.py` (harness isolado floresta × sklearn), `perf-results*.txt`, `perf-build*.log`.
- Scripts de patch aplicados: `patch_perf.py`, `patch_fastcsv*.py`, `patch_csvcol*.py`,
  `patch_lazy.py`, `patch_readcol.py`, `patch_memchr.py`, `patch_mmap_par.py`,
  `patch_describe.py` (revertido), `fix_lazy*.py`, `fix_fieldcol.py`, `patch_onnx.py`,
  `update_docs*.py`, `update_site.py`, `rewrite_copy.py`, `comment-68*.md`, `perf-pr-body.md`.
- **Atenção de disco:** `/` tinha 100% cheio durante o trabalho; `target/debug` (41 GB) e `~/k-bench`
  (13 GB) pertencem a trabalho anterior/outro agente — não apagar sem checar. Liberamos espaço
  removendo apenas `target/tmp` e staticlib antiga. Verificar `df -h /` antes de builds grandes.
- **Atenção de CPU:** `llama-server` de outra sessão consome ~38% de CPU; isso adiciona ruído às
  medições de margens pequenas (<5%). Sempre medir mediana de 5 e repetir em regime limpo.

## 4. Copy das páginas (última rodada)

Todas as páginas e o rodapé foram reescritos para **promover dados, ML e IA** e convidar a testar,
sem alterar layout, bindings `{{ }}`, código, comandos nem números medidos:
- `/`: lead "dados, ML e IA… antes do primeiro lote rodar"; tensor interativo, playground
  `@endpoint` ("um serviço de ML sem camada de cola"), painel de benchmarks com derrotas e
  comandos em termos de ingestão/features/treino/inferência/ONNX.
- `/linguagem`: "Lê como Python. Confere dados, shapes e rotas antes de rodar", temas reescritos.
- `/benchmarks`: "Dados, modelos e serviços: números com o método junto", "não acredite na nossa
  máquina: rode na sua", rótulo 1M corrigido para mesma VM arm64 com leitura lazy, `1.177,8 ms`.
- `/docs`: "O que você quer construir com dados, modelos ou IA?", busca guiada e 17 descrições
  do catálogo reescritas.
- `/projeto`: "O erro certo, antes do lote errado", placeholders `[E-MAIL...]`, `[DOWNLOADS...]`,
  `[COMO...]`, `[MARCO...]` removidos por texto honesto apontando GitHub/Discussions/RFCs.
- `/baixar`: "Baixe e rode seu primeiro pipeline de dados em um minuto", convite a trocar `print`
  por `read_csv` + SQL.
- Rodapé: "Instale com um comando. Rode um pipeline de dados em um minuto."

Validação: zero erros de console no navegador nas 6 páginas; mesmos controles interativos.

## 5. Regras e próximos passos

**Regras do usuário (importante):**
1. **Todo trabalho pesado roda no Servidor** (`ssh Servidor`); o Mac é máquina de usuário final.
2. **Nunca inventar números de benchmark** — só métricas medidas, com máquina/método/derrotas.
3. **Sem atribuição de IA** em commits, PRs, issues ou arquivos do repo (sem `Co-Authored-By`,
   sem "generated with"). Ver ~/.claude/projects/-Users-ntsation/memory/no-ai-attribution.md.
4. Não tocar em mudanças não commitadas/branch de outra sessão ativa em `~/telvax-src`; usar
   worktree isolado (`~/telvax-perf` ou novo) e `CARGO_TARGET_DIR` compartilhado.
5. Site novo em VPS, não GitHub Pages; hospedagem atual via Tailscale Funnel até o usuário
   fornecer domínio/VPS definitivo (aí trocar por Caddy/nginx + TLS e webhooks do GitHub).

**Próximos passos recomendados:**
- Revisar/mergear PR #695 em `telvax/telvax` (`develop`); rodar suíte completa de testes do
  workspace (`cargo test --workspace`) antes do merge (feito só `cargo check --workspace`).
- #681 100k: reduzir startup do CLI (~14 ms) ou aceitar a limitação documentada; #682 e #684:
  repetir medições em regime sem `llama-server` para confirmar margem ≥5% ou ajustar critério.
- Quando o usuário der domínio/VPS final: configurar Caddy + TLS, webhook HMAC em
  `/api/webhook` e cron chamando `scripts/refresh.sh` após rodadas de benchmark.

## 6. Distribuição, documentação e automação (fechado em 24/12)

### 6.1 Quatro camadas de distribuição — PR #680 (`3f4ad01`), PR #685 (`94d3c4f`)
- **Camada 1 — instalador universal:** `scripts/install.sh` / `install.ps1` continuam a porta de entrada; `TELVAX_METHOD=apt|dnf|pacman|brew|scoop|winget` delega ao gerenciador nativo; instalam `telvaxup` quando presente no archive. `scripts/release-paths.sh` inclui os scripts novos.
- **Camada 2 — gerenciadores nativos:** Homebrew/WinGet/Scoop já gerados por `scripts/package-manifests.py`. Novo `scripts/package-linux.py` gera `.deb`, `.rpm`, `.pkg.tar.zst`, `PKGBUILD` e metadados APT/DNF/Arch (GPG opcional via `PACKAGES_GPG_KEY`), com `scripts/apt-setup.sh`, `scripts/dnf-setup.sh`, `scripts/test-package-linux.py`. Repo `telvax/packages` criado com Pages em `gh-pages` (`https://telvax.github.io/packages/`); `release.yml` publica nele quando `PACKAGES_TOKEN` estiver definido. Alpine `.apk` não gerado.
- **Camada 3 — `telvaxup`:** novo crate `tools/telvaxup` (`install`, `use`, `list`, `uninstall`, `active`, `current`, `shims`, `self`), instala em `~/.telvaxup/versions/<version>/bin` com shims em `~/.telvaxup/shims`, verifica SHA-256 e suporta pré-releases (`1.1.0-rc.2`). One-liners `scripts/install-telvaxup.sh` / `.ps1`; `release.yml` publica `telvaxup-<target>` e inclui o binário nos archives. 33 testes.
- **Camada 4 — CLI:** `telvax new/init/add/publish` delegam ao `tvpm`; `telvax upgrade` usa `telvaxup` (fallback `self update`); `telvax env` expõe `list|use|install|uninstall|active`; `telvax doctor` abre com `Telvax Environment Diagnostics` (`[OK]`/`[WARN]`, `Environment is ready.`) e mantém `Details`.
- Correções colaterais no mesmo PR: `docs/guide/tour.md` (3 exemplos lazy com anotação, exigidos por `cli/tests/docs.rs`), `docs/reference/cli.md` (sinopse + seções `infer`, `chat`, `finetune`, `eval`), `runtime/` (lints `dead_code`/`private_interfaces` do nightly), `scripts/test-package-linux.py` (compatibility com `rpm -Kv` sem linha MD5).

### 6.2 Docs e traduções completas em todos os repos
- `telvax/telvax` (`develop`): `README.md`, `packaging/README.md`, `docs/guide/install.md`, `docs/reference/cli.md`, `docs/guide/tour.md`, `site/README.md`, `tools/telvaxup/README.md`.
- `telvax/website`: `index.html` (PR #4, `fcea235`) — `telvaxup`, `TELVAX_METHOD`, canais nativos, `telvax doctor`.
- `telvax/docs-pt-br` PR #25 (`8d4e380`), `telvax/docs-es` PR #25 (`990835c`), `telvax/docs-zh-cn` PR #27 (`dc7a5c3`): `docs/guide/install.md` novo + `cli.md`, `tour.md`, `site/index.mdx`, `README.md` e guias sincronizados com `94d3c4f`; `docs/guide/compatibility.md` e `deploy.md` criados onde faltavam.
- `site/scripts/convert.mjs` inclui `docs/guide/install.md` em `localePages`; `site/scripts/locales.mjs` tem textos `pending` e `autoTranslated`. Build no Servidor com as 3 traduções: **69 páginas, `check-links.mjs` ok**.
- `CHANGELOG.md` fica para o rascunho automático da release.

### 6.3 Automação (mergeada em `develop`, HEAD `6f1f92c`)
- **PR #686 (`9060fc0`)**: `.github/workflows/docs-auto-sync.yml` + `site/scripts/doc-sync.mjs` (segmentos por nota de origem, preserva tradução unchanged, english fallback com aviso localizado) e `.github/workflows/org-docs-auto-sync.yml` + `scripts/sync-org-docs.py` + `scripts/org-docs.json` (blocos `<!-- telvax:install:start/end -->` em `packages`, `registry`, `aws`, `learn`, `mlflow`, `ner`, `marian`).
- **PR #692 (`cc3a520`)**: tradução local integrada via `scripts/local-translate.py`; `docs-auto-sync.yml` roda no runner self-hosted do Servidor.
- **PR #693 (`6f1f92c`)**: workflows usam somente `PACKAGES_TOKEN` (sem fallback para `GITHUB_TOKEN`, que dava 403 `github-actions[bot]`); sem o secret rodam em `dryRun` limpo.
- Dispatch de validação `51658893153`: **sucesso em 14 s** (`Sync translations` ✓, `dryRun: true`).

### 6.4 Tradução local no Servidor (sem custo, sem login, sem serviço externo)
- Ambiente: `/home/ubuntu/translate-env` (`ctranslate2 4.9.4`, `sentencepiece 0.2.3`); Node do site exige **>=22.23.4**, instalado em `~/.local/node22` (`v22.24.0`).
- Modelos persistentes: `/home/ubuntu/.local/telvax-translate/nllb-600m` (NLLB-200 distilled 600M int8, 602 MB, CC-BY-NC-4.0) para `pt-br`/`es`; Ollama em `127.0.0.1:11435` com `qwen3:1.7b` Q4 (1,4 GB, Apache-2.0) para `zh-cn`, modelos em `/home/ubuntu/.ollama`. Cache por SHA-256 em `/home/ubuntu/.local/telvax-translate/cache/`.
- Qualidade medida em 9–10 frases reais da doc: pt-BR/es ~90% com NLLB (~3,3 s/frase, ~1,05 GB RAM), preservando `~/.telvax/bin`, `[OK]`/`[WARN]`, `set`/`not set`, `tarballs`, `@endpoint`; zh-CN ~95% com Qwen3 1.7B (~40 s/frase) e termos corretos (`张量`, `校验码`, `管道操作符`). OPUS-MT int8 é rápido (~1 s/frase) mas **inutilizável em zh-CN** (`Tensor`→`电锯`, `arm64`→`臂甲64`).
- `local-translate.py` protege code spans, flags, paths, extensões e identificadores com placeholders `ZTVXnZ`, aplica glossário, verifica equilíbrio de backticks e cai para inglês em caso de erro. Variáveis: `TELVAX_TRANSLATE_HOME`, `OLLAMA_HOST`, `LOCAL_TRANSLATE_PYTHON`.

### 6.5 Runners self-hosted e benchmarks automáticos
- `telvax-bench-arm64` (repo `telvax/telvax-benchmarks`, `/home/ubuntu/actions-runner`, v2.339.1, labels `self-hosted,linux,arm64,telvax-bench`, systemd `actions.runner.telvax-telvax-benchmarks.telvax-bench-arm64.service`): workflow `.github/workflows/benchmark.yml` (release/semanal/`workflow_dispatch`) roda 2 warm-up + 7 medidas e grava **somente** `results/aggregated/summary-arm64.json`, `summary-arm64.csv` e `arm64-meta.json` (não sobrescreve o `summary.json` x86-64). Dispatch `51653223410` **sucesso**, paridade exata nas 5 linguagens; commit `6859648`.
- `telvax-server-translate` (repo `telvax/telvax`, `/home/ubuntu/actions-runner-docs`, v2.339.1, labels `self-hosted,linux,arm64,telvax-translate`, systemd `actions.runner.telvax-telvax.telvax-server-translate.service`): roda `docs-auto-sync.yml`. **Registrado no nível do repo, não da org** — registro de org ficou `queued` e não recebeu jobs.
- Ollama: serviço `~/.config/systemd/user/ollama.service` instalado, mas o processo ativo é o `nohup` em `127.0.0.1:11435` (`systemctl --user is-active ollama.service` reporta `failed`; checar com `curl -fsS http://127.0.0.1:11435/api/version`).

### 6.6 Números de referência (paridade exata verificada)
- **x86-64 / RTX 5090 (`small`, Telvax `9657cf4`, mediana de 7)**: Rust `0,139 s / 42,1 MB`; Telvax `0,152 s / 66,0 MB / 54,6M linhas/s` (**1,12x Python**, RAM −74%, throughput 2,10x); Python `0,170 s / 253,8 MB`; Mojo `0,411 s / 347,3 MB`; Julia `8,232 s / 682,2 MB`. SHA features `6538b82d…`, predições `54081006…`; AUC `0,8304990945653332`, F1 `0,008733624454148471`, log loss `0,2612140617676764`.
- **ARM64 (M4, commit `8e4cec4`)**: Rust `0,0369 s`, Python `0,0446 s`, Telvax `0,0469 s / 61,1 MB`, Mojo `0,297 s`, Julia `3,004 s` — nunca misturar com a tabela x86-64.
- **ARM64 (Servidor, `9657cf4`, dispatch `51653223410`, sob carga concorrente)**: Python `0,245 s / 253,1 MB`, Telvax `0,170 s / 66,1 MB`, Rust `0,152 s / 42,0 MB`, Mojo `0,663 s`, Julia `9,784 s`; paridade `1e-06`.

### 6.7 Pendências externas (não são código)
1. **`PACKAGES_TOKEN`** em `telvax/telvax` (PAT com escrita nos repos da org). Sem ele: `docs-auto-sync`/`org-docs-auto-sync` ficam em `dryRun`, e `release.yml` não publica `gh-pages` em `telvax/packages` nem o tap Homebrew.
2. **Opcional `PACKAGES_GPG_KEY`** (+ `PACKAGES_GPG_PASSPHRASE`) para assinar APT/DNF/Arch; sem ele canais são `trusted=yes` / `gpgcheck=0`.
3. Próxima release publica `telvaxup-<target>` e pacotes `.deb`/`.rpm`/`.pkg.tar.zst`; promoção `develop → pre-release → main` segue o fluxo semanal (`promote.yml`, `release.yml`).
4. Validação GPU real (RTX 5090 via Dockerfile) e `medium`/`large` ficam para hardware externo.
