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

### Unificação (29/12/2026)
- **URL pública canônica:** https://telvax.github.io/ (raiz da org, repo `telvax/telvax.github.io`),
  build estático gerado a partir deste `telvax/telvax-site` (`npm run build` → `_site/`).
- `telvax.github.io/telvax/` (Astro/Starlight) e `telvax.github.io/website/` viram redirect para a raiz;
  a documentação passa a viver em `/docs/`, `/docs/pt-br/`, `/docs/es/`, `/docs/zh-cn/`, renderizada do
  Markdown de `telvax/telvax` e dos repos de tradução. `/api/status.json` etc. são snapshots de build.
- O processo dinâmico em VPS/Tailscale Funnel descrito abaixo continua disponível para desenvolvimento
  local (`node server.mjs`), mas não é mais a hospedagem pública.

### Site público (VPS / Tailscale Funnel) — histórico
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
| `telvax/telvax` | `origin/develop` ≈ `e59ab81` (distribuição/docs/automação ver §6; stack LLM + CUDA real ver §7, PR #694 mergeado). O worktree `~/telvax-perf`, branch `perf/beat-baselines`, **PR #695** é de outra sessão ativa — não mexer. |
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
4. Validação GPU real (RTX 5090 via Dockerfile) e `medium`/`large` ficam para hardware externo. **Atualização em §7:** a slice (b) CUDA foi validada na RTX 1000 Ada (Globo, Windows, driver 581.60); 3B real e RTX 5090 seguem pendentes.

## 7. Capacidade LLM/3B, auditoria e correções (24/12, PR #694)

### 7.1 Inventário no Servidor e acesso
- `server login` (script `~/.local/bin/server`) **está quebrado** (HOST fixo `137.131.175.7`, instância OCI sem IP público). Usar **`ssh Servidor`** (`100.123.1.72`, Tailscale, `~/.oci/instance_ssh_key`) e **`ssh Globo`** (`100.72.48.114`, Windows 11 `wpa12pe0dhcx6n`, `~/.ssh/id_ed25519`, usuário `nathanma`).
- Checkouts: `~/repos/telvax` (`main` `f97e7a37`, antigo), `~/telvax-src` (`develop`), `~/telvax-work-all` (worktree `fix/llm-and-perf`, já mergeado via PR #694), `~/telvax-gpu` (`feat/device-kernels`), `~/telvax-ml` (`work-610b`), `~/telvax-benchmarks`, `~/.tvpm/pkgs/{learn,marian,ner,mlflow,aws}-0.1.0`, `/tmp/tvx-fresh/bin/telvax` (`1.0.1`).
- Servidor: ARM Neoverse-N1, 2 vCPU, 11 GiB, sem GPU física (`/dev/dri` virtio-pci + lavapipe). Globo: **RTX 1000 Ada Laptop, 6 GB GDDR6, `sm_89`, driver 581.60, CUDA 13.0**, PyTorch `2.14.1+cu130` em `~/telvax-work/.venv-gpu` (contém `cublasLt64_13.dll`).
- **Atenção de disco:** `/` chegou a 100% com builds concorrentes; `rust-lld` falha com bus error quando livre < ~500 MB. Antes de builds grandes, checar `df -h /home/ubuntu` e limpar somente artefatos próprios (`~/telvax-work-all/target/debug/incremental`, worktrees já mergeados, `/tmp/telvax-*` de testes).

### 7.2 Auditoria inicial (22/12) → estado atual
- Auditoria completa em `~/telvax-llm-roadmap/` (`publish.py`, `published.json`, `umbrella.md`, `issue-*.md`, `open_fix_issues.py`, `fix-*.md`, `tiny_lora_bench.py`, logs de validação). Relatório final entregue no chat com 12 seções.
- Abrimos **6 RFCs** em `telvax/rfcs` (#48, #49, #51, #52, #53, #54) e **12 issues** em `telvax/telvax` (#619–#630). Todos foram implementados e fechados em 22–23/12 (PRs #644–#662); issue guarda-chuva #630 fechada como "CPU tiny-model acceptance complete; real 3B validation deferred to GPU hardware".
- RFC status/Implementation links sincronizados no **PR `telvax/rfcs#57`** (mergeado em `main`).

### 7.3 Reauditoria (24/12) e issues #687–#690 — PR #694 (mergeado, `e59ab81`)
| Issue | Causa raiz real | Correção mergeada |
|---|---|---|
| **#687** CUDA real | Driver 581.60 rejeita `CU_JIT_TARGET` e corrompe heap do Windows com buffer de log de JIT; `ModuleCache::function` descarregava o `CUmodule` recém-carregado ao pedir um 2º kernel → `CUDA_ERROR_INVALID_HANDLE`; `transpose_2d_f32` em `ptx.rs`/`kernels.sm_80.ptx` tinha operandos `rows`/`cols` trocados (gradiente `-0.0545` vs `-0.07`) | `cuModuleLoadData` sem opções, PTX `CString` retido no `CachedModule`, reuso do módulo para todos os kernels, ordem de operandos do transpose corrigida; stand-ins e asserções de log ajustados |
| **#688** `Weak<Tape>` | `559e783` trocou `Scope::Tape(Arc<Tape>)` por `Weak<Tape>` sem quebrar o ciclo `Tape.state: Arc<AutogradState>` → tape morria antes do teste de checkpointing | `Tape.state` e `DeviceTape.state` passaram a `Weak<AutogradState>`; `Scope::Tape/Local` voltaram a `Arc<Tape>` |
| **#689** `OptV2` × checkpoint | `std_impl.rs:902` despacha `std::optim::*` para `optim_v2` (`Native::OptV2`), mas `checkpoint::want_opt` só aceitava `Native::Opt`; `loss_scale` dividia em v2 e multiplicava em `optim.rs` | `Optimizer::to_adamw()` + `Schedule::to_cosine()`, `loss_scale` unificado (divide), `--resume <checkpoint-dir>` no `telvax finetune` + `LoRAModel::load_adapter_tensors` + novo teste de resume |
| **#690** docs | synopsis do CLI, `caps.rs`, números obsoletos em `status.md`, RFCs sem status `implemented` | `docs/reference/cli.md` sincronizado, `caps.rs` mapeando `std::lora`/`std::data`/`std::checkpoint`, `status.md` com `0,152 s / 66,0 MB`, RFC PR #57 |

### 7.4 Validação final (todas as suítes passando)
- Runtime: **49 passed, 0 failed, 1 ignored** em 9 binários (`checkpoint_eval` 4/4, `autograd` 7/7, `optim` 6/6, `lora_qlora_sft` 6/6, `transformer` 5/5, `safetensors_hf` 4/4, `nn` 5/5, `half_dtypes` 5/5, `tensor_ops` 7/7); lib `checkpoint_reduces_retained_activations_with_bit_parity` ok (14→9 nós, 3688→2408 bytes).
- CLI: `cli_reference` 2/2, `llm_cpu` 2/2, `tools` 33/33. LLVM/PTX: `telvax_accel --features llvm` 7/7 (inclui `embedded_runtime_ptx_matches_emitted_kernels`).
- CUDA stand-ins (Linux): **9/9**. **GPU real na Globo (RTX 1000 Ada, driver 581.60, CUDA 13.0, cuBLASLt 13 via PyTorch): `cuda_device_autograd` 4/4** (5 repetições consecutivas do teste de autograd/AdamW); Paridade degradiente e AdamW vs CPU, DLPack pointer-equal, DtoD sem host round trip, zero corrupção/AV.
- `telvax doctor --features cuda` na Globo: driver `yes`, `cuBLASLt: yes (...cublasLt64_13.dll)`, `CUDA matmul mode: ptx`.

### 7.5 Performance medida vs Python (mesma máquina, 2 vCPU ARM)
| Carga | Python | Telvax | Resultado |
|---|---:|---:|---|
| Fraud pipeline small (mediana 7) | 0,1698 s | **0,1522 s** | **1,12× mais rápido**; inferência 54,6M vs 25,9M rows/s (2,10×), RSS 66,0 vs 253,8 MB |
| LoRA SFT tiny Qwen2 (20 passos, r=4, batch 2, CPU) | 1,2636 s (63,18 ms/passo, PyTorch CPU) | **0,2579 s (12,89 ms/passo)** | **4,90× mais rápido**, loss final equivalente (3,857 vs 3,852) |

Script da referência Python: `~/telvax-llm-roadmap/tiny_lora_bench.py` (safetensors lido via `struct`+`json`, tokenizer BPE mínimo, LoRA manual nos 7 projections, AdamW 20 passos). Comando Telvax: `telvax finetune --base ~/tvx-debug-bf16 --data ~/tvx-debug-bf16/train.jsonl --lora r=4,alpha=8,dropout=0.0 --batch-size 2 --grad-accum 1 --max-seq-len 16 --epochs 20 --lr 0.01 --out ...`.

### 7.6 O que ainda NÃO está feito (não inventar)
- **Nenhum modelo 3B real foi baixado nem treinado**: `benchmarks/llm-3b/results/` só tem `.gitkeep`; `manifest.json` = `specification-only-no-3b-results`; `run.sh` exige `nvidia-smi ≥ 24576 MiB`. Requer GPU ≥24 GB (RTX 3090/4090/A100/RTX 5090). A RTX 1000 Ada (6 GB) serve para validação funcional de kernels/PTX/autograd, não para 3B.
- Lowering nativo MLIR/LLVM de `std.autograd`, `std.optim`, `std.transformer` e de `f16`/`bf16` (interpreter-only); GEMM CPU sem NEON/AVX2; `generate` sem `KVCache` por padrão; `attention_mask` com semântica própria; `tiktoken` e chat templates ausentes; `tokenizer.model` protobuf não carrega no `generate`; `std.transformer.forward` não grava nós `std.autograd` (backward do LoRA é analítico separado, `f32`).
- #681 100k, #682 describe 1M e #684 ONNX seguem em aberto (ver §3; PR #695 de outra sessão).

### 7.7 Referências rápidas
- PRs: `telvax/telvax#694` (mergeado), `#691` (fechado/substituído), `#695` (outra sessão, perf); `telvax/rfcs#57` (mergeado).
- Issues abertas nesta frente: **nenhuma** (#619–#630 e #687–#690 todas `CLOSED COMPLETED`).
- Worktree usado: `~/telvax-work-all` (`fix/llm-and-perf`, HEAD limpo; branch já integrada em `develop`). Scripts/patches em `~/patch_688.py`, `~/patch_689*.py`, `~/patch_690.py`, `~/patch_status_final.py`, `~/patch_rfcs.py`.
- Na Globo: `~/globo_verify_e8b.ps1`, `~/globo_all4.ps1`, `~/globo_once.ps1`, `~/globo_stability.py`, `~/globo_kernel_probe*.py`, `~/globo_grad_probe.py`, logs em `~/telvax-work/*.log`.

