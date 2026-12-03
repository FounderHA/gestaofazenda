# Roteiro de desenvolvimento

Cada etapa termina com PR revisado e funcionando em `staging`.

| Etapa | Entrega                    | Pronto quando                                                                                                                        | Status |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 0     | Preparação do ambiente     | Node.js LTS e Docker Desktop instalados; contas Supabase e Cloudflare criadas; repositório no GitHub                                 | ✅     |
| 1     | Repositório e documentação | Especificação, ADRs e roteiro versionados                                                                                            | ✅     |
| 2     | Esqueleto do app           | React + Vite + TS, Tailwind/shadcn, PWA instalável, layout responsivo (abas no topo, celular e PC), tema claro/escuro, lint + testes | ✅     |
| 3     | Banco base (local)         | Migrações: fazendas, perfis, `farm_members`, `is_master()`, listas fixas, `audit_log`, `app_events`; testes pgTAP de RLS passando    | ✅     |
| 4     | Ambientes e CI             | Supabase `prod` (staging adiado); GitHub Actions (lint, tipos, testes, RLS, envio de migrações); Cloudflare Pages com prévia por PR  | ✅     |
| 5     | Login e acesso             | Login por e-mail, escolha de fazenda, menus por papel, preferências de tema/fonte                                                    | ✅     |
| 5B    | Painel do Master           | Criar fazendas e usuários, definir papéis, redefinir senhas                                                                          | ✅     |
| 5.1   | Identidade visual          | Novo visual bonito e de fácil leitura (cores, tipografia, componentes, ícones, logo), validado no celular e no PC antes dos módulos  | ✅     |
| 6     | Backup                     | Backup diário criptografado no B2, retenção, alerta, anti-pausa e restauração testada                                                | ✅     |
| 7     | Rebanho                    | Cadastro, código do animal, situação, reprodução, parto, pesagem, medicação, fotos, lista com busca/filtros                          | ✅     |
| 8     | Atividades                 | Criação, execuções com fotos, fluxo de confirmação, tela de concluídas                                                               | ✅     |
| 9     | Estoque                    | Itens, fornecedores, entradas, saídas, ajustes, alertas                                                                              | ✅     |
| 10    | Leite                      | Lançamento diário, montante, zerar (venda/perda), estimativa                                                                         | ✅     |
| 11    | Dashboard                  | Contadores, pendências, alertas, leite, partos previstos                                                                             | ✅     |
| 12    | Finanças                   | Despesas por categoria e competência                                                                                                 | ✅     |
| 13    | Histórico (log)            | Tela de log com filtros                                                                                                              | ✅     |
| 13B   | Revisão geral              | Revisão de todas as funcionalidades com o dono; mudanças pedidas por ele implementadas antes da importação                           | ⬜     |
| 13C   | Reprodução (IATF)          | Modelos de protocolo, lotes, agenda no Início, IATF e repasse com touro, diagnóstico e resultados (5 partes)                         | 🔄     |
| 14    | Importação inicial         | Planilha modelo e importação dos ~350 animais                                                                                        | ⬜     |
| 15    | Piloto                     | 1–2 semanas de uso real, ajustes                                                                                                     | ⬜     |
| —     | Offline                    | Fila local (IndexedDB) para registros e fotos                                                                                        | Futuro |
