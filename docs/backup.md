# Backup e restauração

Decisão: [ADR 0007](decisoes/0007-backup.md). Workflow: [`.github/workflows/backup.yml`](../.github/workflows/backup.yml).

## O que é copiado

| Parte                  | Conteúdo                                                 |
| ---------------------- | -------------------------------------------------------- |
| `data.sql`             | Dados: contas de login (`auth`) e tudo do app (`public`) |
| `schema.sql`           | Estrutura do banco no momento da cópia                   |
| `roles.sql`            | Papéis (roles) do banco                                  |
| `versao-do-codigo.txt` | Commit do repositório usado na cópia                     |

**Fotos** (Storage `fotos-animais`): copiadas à parte, em `fotos/` no B2 — veja
"Fotos" abaixo.

## Como funciona

Todo dia às **03:30** (Brasília) o GitHub Actions:

1. acessa o projeto, evitando a **pausa por inatividade** do Supabase Free;
2. copia o banco;
3. **testa a cópia**: restaura num Supabase temporário e confere, tabela por
   tabela, se o número de linhas bate com o backup (`scripts/backup/restaurar.sh`);
4. criptografa com a **chave pública** (age) — só a chave privada do dono abre;
5. envia ao **Backblaze B2** com trava contra exclusão (Object Lock).

| Pasta no B2 | Quando   | Guardado por |
| ----------- | -------- | ------------ |
| `daily/`    | todo dia | 30 dias      |
| `weekly/`   | domingos | 90 dias      |
| `monthly/`  | dia 1º   | 365 dias     |

A trava (Object Lock, modo **compliance**) impede apagar os arquivos antes do
prazo — mesmo com a chave do GitHub, mesmo pelo dono da conta.
As regras de ciclo de vida do bucket apagam cada arquivo depois do prazo.

Se algum passo falhar, o GitHub envia **e-mail** ao dono do repositório.

## Fotos

- A cada backup, `scripts/backup/fotos.sh` lista os arquivos do Storage e
  envia ao B2 **só os que ainda não estão lá** (fotos nunca mudam).
- Cada arquivo vai criptografado (`fotos/<fazenda>/<animal>/<arquivo>.age`) e
  travado por **365 dias**. Não há regra de limpeza para `fotos/`: ficam guardadas.
- Usa uma chave S3 do Storage (`SUPABASE_S3_ACCESS_KEY_ID` e
  `SUPABASE_S3_SECRET_ACCESS_KEY` no ambiente `producao`). Sem ela, o passo é
  pulado com um aviso.
- **Recuperar:** baixe a pasta `fotos/` do B2, abra cada arquivo com
  `age -d -i <chave privada>` e envie ao Storage do projeto (mesmo caminho, sem
  o `.age`) — o registro das fotos (`animal_photos`) volta com o backup do banco.

## A chave privada (importante)

- Arquivo: `GestaoFazenda-chave-backup.txt` (gerado na pasta Documentos do dono).
- **Sem ela, nenhum backup pode ser aberto.** Guarde em dois lugares seguros
  (ex.: gerenciador de senhas e um pendrive guardado), nunca no GitHub.
- A chave pública correspondente está na variável `AGE_RECIPIENT` do ambiente
  `producao` do GitHub.

## Teste de restauração manual (fazer a cada 3 meses)

| Data       | Arquivo                                        | Resultado                |
| ---------- | ---------------------------------------------- | ------------------------ |
| 2026-11-28 | daily/gestaofazenda-2026-11-28-2052.tar.gz.age | ✅ 35 tabelas conferidas |

Próximo teste: **fevereiro de 2027**.

Prova que um arquivo do B2 abre com a chave privada e restaura inteiro.

1. Baixe o arquivo mais recente de `daily/` no site do Backblaze.
2. No PowerShell, na pasta do projeto (com o Docker Desktop aberto):

   ```powershell
   age -d -i "$HOME\Documents\GestaoFazenda-chave-backup.txt" -o backup.tar.gz "<arquivo baixado>.tar.gz.age"
   tar -xzf backup.tar.gz
   # O login local precisa ter a mesma versão do oficial (veja /auth/v1/health):
   Set-Content -NoNewline supabase/.temp/gotrue-version "v2.199.0"
   npx supabase stop; npm run db:iniciar
   ```

3. No Git Bash:

   ```bash
   PSQL="docker exec -i supabase_db_gestao-fazenda psql" MSYS_NO_PATHCONV=1 \
     bash scripts/backup/restaurar.sh backup "postgresql://postgres:postgres@localhost:5432/postgres"
   ```

4. Deve terminar com "Restauração conferida". Apague `backup/` e
   `backup.tar.gz` depois (contêm dados reais sem criptografia).

## Recuperação de desastre (projeto perdido)

1. Crie um projeto novo no Supabase (região São Paulo).
2. Atualize `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_URL` e o token no ambiente
   `producao` do GitHub, e `.env.production` com a URL e a chave publishable novas.
3. Rode o workflow **Deploy do Supabase** (aplica as migrações e a função).
4. Abra o backup (passo 2 do teste manual) e restaure os dados no projeto novo:
   `scripts/backup/restaurar.sh backup "<connection string do projeto novo>"`.
5. Desligue o cadastro público e ajuste a senha mínima (Authentication).
6. Faça um PR com o `.env.production` novo para a Cloudflare publicar o app.
