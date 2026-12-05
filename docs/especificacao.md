# GestãoFazenda — Especificação Funcional (v1)

> Documento vivo. Toda mudança de escopo é feita aqui, via PR, junto com o código.
> Decisões de arquitetura ficam em [`docs/decisoes/`](decisoes/).

## 1. Visão geral

Sistema de gestão para fazendas de pecuária (bovinos), com foco em:
rebanho, reprodução, produção de leite, atividades pendentes, estoque e
despesas.

- **Plataformas:** web (PC) e celular (Android/iOS) com o **mesmo código**,
  como PWA instalável (ícone na tela inicial, abre como app).
- **Custo-alvo:** R$ 0/mês (Supabase Free, Cloudflare Pages, GitHub Actions,
  Backblaze B2).
- **Idioma/formato:** português do Brasil, datas `dd/mm/aaaa`, moeda R$,
  fuso `America/Sao_Paulo`.
- **Conectividade:** a v1 exige internet. Modo offline (fila local) é uma
  fase posterior.

## 2. Usuários e perfis

- Login por **e-mail + senha** (Supabase Auth, sem confirmação de e-mail).
  Contas criadas pelo Master.
- **Um login por pessoa**, com acesso a **uma ou mais fazendas**. O papel é
  definido **por fazenda**. Com mais de uma fazenda, o usuário escolhe ao
  entrar (lembra a última).

| Papel        | Escopo                        | Quem                      |
| ------------ | ----------------------------- | ------------------------- |
| **Master**   | Todas as fazendas e o sistema | Somente o dono do sistema |
| **Admin**    | Uma fazenda                   | Gerente / dono da fazenda |
| **Operador** | Uma fazenda                   | Funcionários              |

O Master é uma marca no perfil, **não alterável pelo app** (só por migração
ou painel do Supabase).

### 2.1 Matriz de permissões

| Ação                                                                    |  Master  |     Admin     |  Operador   |
| ----------------------------------------------------------------------- | :------: | :-----------: | :---------: |
| Criar fazendas                                                          |    ✅    |      ❌       |     ❌      |
| Criar usuários, definir papéis, redefinir senhas                        |    ✅    |      ❌       |     ❌      |
| Listas fixas (raças, tipos de estoque, unidades, categorias de despesa) |    ✅    |      ❌       |     ❌      |
| Cadastro de produtos do estoque                                         |    ✅    |      ❌       |     ❌      |
| Cadastro de fornecedores, proprietários, sêmen e inseminadores          |    ✅    |      ❌       |     ❌      |
| Reprodução: modelos de protocolo de IATF                                |    ✅    |      ✅       | 👁️ consulta |
| Reprodução: criar/cancelar lote, incluir/tirar vaca, trocar sêmen       |    ✅    |      ✅       | 👁️ consulta |
| Reprodução: marcar passo do lote como feito (saída no estoque)          |    ✅    |      ✅       |     ✅      |
| Reprodução: lançar a IATF e o repasse do lote                           |    ✅    |      ✅       |     ✅      |
| Reprodução: lançar o diagnóstico do lote                                |    ✅    |      ✅       |     ✅      |
| Animais: cadastrar, editar, situação, reprodução, pesagem, medicação    |    ✅    |      ✅       | 👁️ consulta |
| Estoque: entrada e ajuste                                               |    ✅    |      ✅       |     ❌      |
| Estoque: saída                                                          |    ✅    |      ✅       |     ✅      |
| Leite: lançar produção e zerar montante                                 |    ✅    |      ✅       |     ✅      |
| Atividades: criar, registrar execução, sinalizar conclusão              |    ✅    |      ✅       |     ✅      |
| Atividades: confirmar, recusar, cancelar, excluir, ver concluídas       |    ✅    |      ✅       |     ❌      |
| Configurações da fazenda (dias de ordenha)                              |    ✅    |      ✅       |     ❌      |
| Finanças                                                                |    ✅    |      ✅       |     ❌      |
| Log / Histórico                                                         | ✅ todas | ✅ da fazenda |     ❌      |
| Preferências pessoais (tema, fonte)                                     |    ✅    |      ✅       |     ✅      |

Todas as regras valem apenas dentro das fazendas às quais o usuário tem
acesso (exceto Master). São aplicadas **no banco** via RLS.

## 3. Configurações

- **Pessoais** (cada usuário): tema claro / escuro / automático; tamanho da
  fonte. Salvas no aparelho e sincronizadas no perfil.
- **Da fazenda** (Admin/Master): dias da semana com ordenha.
- **Cadastro da fazenda** (Master, no painel): nome e **tem tanque de leite**
  (padrão: sim). Sem tanque, o app esconde só o **leite armazenado**: cartão
  "Leite no tanque" do Início, montante e "Zerar montante" na aba Leite. O
  leite estimado (médias e dias de ordenha) e os lançamentos continuam.

## 4. Navegação

Abas: **Dashboard · Rebanho · Reprodução · Atividades · Leite · Estoque · Finanças**
(Finanças só Admin/Master). Celular e PC usam o mesmo desenho: cabeçalho com
a foto da fazenda, o nome e a engrenagem (Configurações); logo abaixo, as
abas; depois, o conteúdo.

## 5. Dashboard (tela inicial)

- Animais **ativos** (situação "Na fazenda").
- Fêmeas ativas por estado reprodutivo: **Prenhas, Vazias, Inseminadas**.
- Atividades pendentes (e aguardando confirmação, para Admin).
- Itens de estoque **abaixo do mínimo** ou com **saldo negativo**.
- Leite: produção estimada do dia × montante atual (montante só com tanque de leite).
- Partos previstos nos próximos 30 dias.
- **Agenda**: calendário do mês com os passos dos lotes de IATF em andamento
  (§14.4).
- **Cara de dashboard:** no topo, uma fileira de números (leite hoje × estimado,
  tanque, rebanho, atividades abertas/atrasadas, estoque em alerta); embaixo,
  gráfico da produção de leite dos últimos 30 dias e a taxa de prenhez. No PC,
  duas colunas (larga: leite, agenda, atividades; estreita: reprodução,
  partos, estoque); no celular, um bloco embaixo do outro.

Evolui aos poucos.

## 6. Rebanho

### 6.1 Identificação (três camadas)

| Camada               | Uso                                                   | Regras                                                                                                                   |
| -------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ID interno (UUID)    | Ligações técnicas                                     | Invisível, imutável                                                                                                      |
| **Código do Animal** | Identificação em telas e relatórios ("CPF do animal") | 7 caracteres (6 + dígito verificador), alfabeto sem I/L/O/U, aleatório, gerado pelo sistema, **único global e imutável** |
| Número de marcação   | O que vai na pele                                     | **Formato em aberto.** Opcional; único por fazenda quando preenchido                                                     |

Busca por código, número de marcação ou nome/apelido.

### 6.2 Cadastro do animal

- Código do Animal (automático), número de marcação, nome/apelido (opcional)
- Proprietário (lista; ver 6.6)
- Espécie (v1: só Bovino), raça (lista), sexo, data de nascimento
- Mãe: animal da fazenda ou desconhecida
- Pai: animal da fazenda, **sêmen** cadastrado, ou desconhecido
- Foto principal + galeria
- Média de leite (L/dia), opcional
- Situação e estado reprodutivo (ver abaixo)
- Observações em linha do tempo (data, autor, texto)

### 6.3 Situação

`Na fazenda` · `Vendida` · `Abatida` · `Morta` · `Desaparecida`

| Mudança para | Dados pedidos                              |
| ------------ | ------------------------------------------ |
| Vendida      | Data, comprador (texto livre), peso, valor |
| Morta        | Data, causa                                |
| Desaparecida | Data (pode voltar para "Na fazenda")       |
| Abatida      | Nenhum dado extra                          |

Cada mudança gera um evento no histórico.

### 6.4 Reprodução (só fêmeas)

```
Vazia ──(inseminação)──► Inseminada ──(diagnóstico +)──► Prenha ──(parto)──► Vazia
                              └──────(diagnóstico −)──► Vazia
```

- **Inseminação:** data, sêmen, inseminador (lista da fazenda, §14.1); previsão de parto = data + 283 dias.
  Desconta 1 dose do saldo do sêmen.
- **Diagnóstico:** data, resultado. Vale para fêmea inseminada ou prenha
  (prenha: reconfirmação ou perda da prenhez). Diagnóstico e parto ficam
  ligados ao lote de IATF da última inseminação, quando houver (§14.6).
- **Parto:** ao cadastrar um bezerro informando a mãe, o parto entra no
  histórico dela e ela volta a "Vazia". O pai é sugerido pelo sêmen da
  última inseminação. O bezerro **herda o proprietário da mãe** (editável
  pelo Master).

### 6.5 Históricos do animal

- **Pesagens:** data, peso (última pesagem calculada).
- **Medicações:** medicamento (escolhido da lista de itens de estoque do tipo
  Medicação), dose, data. **Não** gera saída de estoque (saída é manual).
- **Doenças:** doença, início, tratamento, cura (a detalhar).
- **Fotos.**
- **Alterações** (vindas do log de auditoria).

### 6.6 Cadastros auxiliares (somente Master)

- **Proprietários:** iniciais Luciano, Denice, Rafael, Gabriel, Bruna.
- **Sêmen:** código único, touro (nome/registro), raça, fornecedor, data da
  compra, doses compradas; saldo de doses calculado.
- **Inseminadores** (por fazenda): nome; sem exclusão, desativa.
- **Raças** (iniciais): Girolando, Holandesa, Gir, Jersey, Nelore, Angus,
  Mestiça.

### 6.7 Tela do rebanho

- Botão **Cadastrar animal**.
- Resumo: ativos (todos), prenhas / vazias / inseminadas (só ativos), mortos,
  desaparecidos, vendidos.
- Clicar num resumo abre a lista com **busca e filtros**.

## 7. Atividades

- Campos: título, descrição, prioridade (baixa/média/alta/urgente), prazo,
  **responsável designado**, **quem criou**, animal (opcional), datas de
  criação e atualização.
- Qualquer papel pode criar. Fotos já na criação (primeiro registro).
- Cada execução parcial gera um **registro de histórico** (data, autor,
  descrição, fotos).
- Status:

```
Pendente ⇄ Em andamento ─► Aguardando confirmação ─(Admin confirma)─► Concluída
                                     └─────────(Admin recusa)─────► Pendente
Qualquer status aberto ─(Admin)─► Cancelada (com motivo)
```

- Operador vê **todas** as atividades abertas. **Concluídas e canceladas**
  ficam numa tela visível só a Admin/Master.

## 8. Leite

- **Média por animal** (L/dia) no cadastro + **dias de ordenha** da fazenda
  → produção estimada.
- **Aba Leite:** lançamento do **total retirado no dia** → soma no
  **montante**.
- **Zerar montante:** saída com motivo **Venda** ou **Perda** (só
  quantidade). Mantém o histórico.
- Operador lança e zera. **Ajuste** do montante (Admin) só aparece em
  fazenda com tanque.
- **Correção** de produção lançada errada (ex.: 1.000 em vez de 100): o
  Admin informa o valor certo; o sistema cria um lançamento de correção
  ligado à produção, no mesmo dia, com a diferença. O original continua no
  histórico (nada é apagado); a produção do dia e o montante ficam certos.
- **Histórico da produção:** gráfico de barras com **data inicial e final**
  (padrão: os últimos 30 dias, contando hoje; no máximo 6 meses; o fim é no máximo
  hoje), já com as correções, com a estimativa de cada dia, total e média.
- **Lançar produção** fica sempre aberto na aba: litros + dia (já em hoje) e
  salvar. Zerar e Ajuste ficam no cartão do montante (só com tanque).

## 9. Estoque

### 9.1 Item (cadastro só Master)

- Nome, tipo (**fixo**: Alimentação, Medicação, Utilitários, Peças
  Reservas), unidade (**Kg, Litro, Metro, Unidade**), estoque ideal,
  estoque mínimo.
- **Quantidade atual:** calculada pelas movimentações (não editável).
- **Custo unitário:** último preço pago (atualizado a cada entrada).

### 9.2 Movimentações (imutáveis)

| Tipo    | Quem         | Dados                                                                                                       |
| ------- | ------------ | ----------------------------------------------------------------------------------------------------------- |
| Inicial | Master/Admin | Item, quantidade, custo                                                                                     |
| Entrada | Master/Admin | Item, quantidade, custo unitário, data da compra, fornecedor (lista), nota fiscal (opcional, número e foto) |
| Saída   | Todos        | Item, quantidade                                                                                            |
| Ajuste  | Master/Admin | Item, quantidade (+/−), motivo                                                                              |

Data, hora e responsável são automáticos. Saldo negativo é permitido e gera
alerta. Erros são corrigidos por ajuste, nunca por edição.

### 9.3 Fornecedores (cadastro só Master)

Nome, CNPJ/CPF (opcional), telefone, cidade, observações. Lista inicial a
importar quando disponível.

## 10. Finanças (Admin/Master)

- **Somente despesas**, lançamento manual, isolado dos outros módulos.
- Campos: data, mês de competência, descrição, categoria, valor.
- Categorias fixas iniciais: Mão de obra, Energia, Combustível, Manutenção,
  Veterinário, Alimentação, Impostos, Outros.

## 11. Log

1. **Auditoria de dados:** gatilho no banco em todas as tabelas (quem,
   quando, tabela, registro, operação, valores antes/depois).
2. **Eventos do app:** login, logout, falha de login, sincronização,
   cancelamentos/exclusões com motivo.

Imutável (ninguém edita ou apaga). Tela **Histórico** com filtros, para
Admin (sua fazenda) e Master (todas).

## 12. Regras gerais

- Nada é apagado de verdade (exclusão lógica), inclusive pelo Master.
- Dinheiro em `numeric(12,2)`, quantidades em `numeric(12,3)`.
- IDs UUID gerados no cliente (preparação para o offline).
- Fotos no Supabase Storage (bucket privado), comprimidas no celular
  (~1600 px, ~300 KB) com miniatura gerada no celular.

## 13. Fora da v1 (planejado)

- Modo offline (fila local em IndexedDB).
- Lotes e pastos.
- Carência de medicamentos.
- Detalhamento de doenças.
- Formato do número de marcação.
- Notificações.

## 14. Reprodução (IATF)

Aba própria para os protocolos de IATF (Inseminação Artificial em Tempo
Fixo). Construída em 5 partes:

1. **Cadastros base** — inseminadores e modelos de protocolo. ✅
2. **Lotes** ✅ — escolher modelo, data do D0, vacas e sêmen (por vaca, com
   "preencher todas"); a agenda do lote é montada sozinha; marcar cada passo
   como feito dá **saída no estoque** (dose por vaca × vacas no lote).
3. **Calendário no Início** ✅ — dias com passos marcados; tocar no dia mostra o
   que fazer.
4. **IATF e repasse** ✅ — no dia da IATF, confirmar as vacas inseminadas e o
   inseminador (registra a inseminação de cada uma, desconta o sêmen); no
   repasse, escolher o touro (macho do Rebanho) e as vacas.
5. **Diagnóstico e resultados** ✅ — diagnóstico único no dia previsto (prenha /
   vazia) e taxa de prenhez por lote, sêmen/touro e inseminador. Alterações
   depois disso são lançadas na ficha do animal, ligadas ao protocolo.

### 14.1 Inseminadores (somente Master)

Lista por fazenda (nome). Usada na IATF e na inseminação avulsa (§6.4).

### 14.2 Modelo de protocolo (Admin/Master)

- Nome e observações. Sem exclusão: desativa.
- **Passos** contados a partir do **D0** (0 a 60): o que fazer e os
  **produtos do estoque** usados, com a **dose por vaca** (na unidade do
  item). Um dia por passo.
- **Um passo é a IATF** e precisa ser o último.
- **Repasse com touro** (opcional): quantos dias depois da IATF o touro entra
  junto das vacas inseminadas (padrão 7).
- **Diagnóstico** (e retirada do touro): quantos dias depois da IATF (padrão
  30; de 20 a 120).
- Sugestão para um novo modelo: D0 implante + benzoato · D9 retirada +
  prostaglandina, cipionato e eCG · D11 IATF · D18 repasse · D41 diagnóstico.
- Os lotes copiam o modelo ao serem criados: mudar o modelo não altera lotes
  já existentes.

### 14.3 Lote de IATF

- **Criar** (Admin/Master): modelo ativo, data do **D0**, nome (sugestão
  "IATF dd/mm/aaaa") e as vacas. Entram só **fêmeas na fazenda, não
  prenhas e fora de outro lote em andamento**. Sêmen **por vaca**, com
  "preencher todas com"; pode ficar para depois (até a IATF). Aviso quando
  o sêmen não tem doses para todas.
- O lote **copia o modelo**: agenda = D0 + dia de cada passo, mais repasse e
  diagnóstico contados da IATF.
- **Marcar passo como feito** (qualquer pessoa da fazenda): data, quem fez e
  **saída no estoque** de cada produto (dose por vaca × vacas no lote no
  momento). Não dá para desfazer; erro de estoque se corrige com ajuste.
- IATF, repasse e diagnóstico têm lançamento próprio (partes 4 e 5).
- **Vacas** (Admin/Master, até a IATF): trocar sêmen, incluir vaca, tirar do
  lote (data e motivo, ex.: perdeu o implante).
- **Cancelar** (Admin/Master): a agenda deixa de valer e as vacas ficam
  livres; o que saiu do estoque não volta.

### 14.4 Calendário no Início

- Calendário do mês (domingo a sábado) com bolinhas nos dias que têm passos
  de lotes em andamento: verde = IATF, amarelo = passo, azul = repasse e
  diagnóstico, vermelho = atrasado, cinza = feito.
- Abre no dia de hoje; tocar num dia mostra a lista (passo, lote, número de
  vacas) com link para o lote. Setas trocam o mês.
- Aviso no topo com os passos atrasados (não feitos e com data passada).
- Por enquanto só os passos dos protocolos (atividades e partos ficam para
  depois).

### 14.5 IATF e repasse

- **Lançar IATF** (qualquer pessoa da fazenda): data (padrão: a prevista,
  ou hoje se ainda não chegou), inseminador (lista §14.1) e, para cada vaca
  do lote, se foi inseminada e o sêmen ("preencher todas com" disponível).
  - Cada vaca marcada recebe a **inseminação no histórico** (ligada ao lote),
    fica **Inseminada**, previsão de parto = data + 283 dias e desconta 1
    dose do sêmen. Erro numa vaca mostra o código dela e nada é gravado.
  - Vaca desmarcada **sai do lote** ("Não inseminada na IATF").
  - Produtos do passo da IATF saem do estoque (dose × vacas inseminadas).
  - IATF em data diferente da prevista: **repasse e diagnóstico andam
    junto** (continuam contados da IATF real).
- **Lançar repasse** (depois da IATF): data, **touro** (macho na fazenda do
  Rebanho) e as vacas que ficam com ele. O diagnóstico (e retirada do touro)
  já está na agenda.
- Datas não podem ser no futuro (o histórico do animal não aceita).

### 14.6 Diagnóstico e resultados

- **Lançar diagnóstico** (qualquer pessoa da fazenda, depois da IATF): data
  (depois da IATF, não futura) e, para cada vaca do lote, **Prenha da
  IATF**, **Prenha do touro** (só quem ficou com o touro) ou **Vazia**
  ("marcar todas como" disponível).
  - Cada vaca recebe o **diagnóstico no histórico** (ligado ao lote, com o
    resultado na observação) e fica Prenha ou Vazia. Erro numa vaca mostra
    o código dela e nada é gravado.
  - O lote é **encerrado** e mostra o resultado (taxa de prenhez, quantas
    da IATF, do touro e vazias). As vacas ficam livres para outro lote.
  - A previsão de parto continua a da IATF (prenhez do touro: o parto pode
    vir alguns dias depois).
- **Depois do diagnóstico**, mudanças são lançadas na **ficha do animal**
  (novo diagnóstico, parto) e ficam ligadas ao lote da última inseminação.
- **Resultados** (aba Reprodução, lotes encerrados; contam o diagnóstico do
  lote):
  - geral e por lote: prenhas (IATF + touro) ÷ vacas diagnosticadas;
  - por sêmen e por inseminador: prenhas da IATF ÷ vacas inseminadas;
  - por touro: prenhas do touro ÷ vacas que ficaram com ele e não pegaram
    a IATF.
- **Ficha do animal**: painel "Protocolos de IATF" com cada lote (D0, data
  da IATF, sêmen, touro, resultado) e o que veio depois ligado a ele.
