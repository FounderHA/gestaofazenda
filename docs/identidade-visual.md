# Identidade visual — direção (Etapa 5.1)

> Rascunho a partir das referências enviadas pelo dono em 2026-11-27.
> As capturas não são versionadas (contêm marcas de terceiros); abaixo está o
> que se aproveita de cada uma.

## Referências

### A — Mapa interativo de jogo (tema escuro, celular)

- Fundo quase preto com **cartões em cinza-azulado** e borda sutil.
- **Um acento de cor** (azul/roxo) só para o que importa: aba ativa, item
  selecionado, valores em destaque.
- **Contadores em "pílula"** ao lado de cada categoria (ex.: `Áreas 25`).
- **Seções recolhíveis** com título em CAIXA ALTA pequena e o total ao lado.
- **Busca em destaque** no topo da lista, com botão de ação claro.
- Abas com **ícone + rótulo** e sublinhado na ativa.
- Botões em grade (2–3 por linha), grandes e fáceis de tocar.

### B — Área do cliente de plataforma de cursos (tema claro, PC)

- **Muito espaço em branco**, poucas cores, tipografia forte.
- Menu lateral com **ícone + texto grande** e espaçamento generoso; item
  ativo com fundo cinza claro.
- **Botão principal preto**, secundário com contorno — hierarquia óbvia.
- **Cartões com imagem no topo**, título em negrito, legenda pequena acima e
  duas ações lado a lado.
- Link "Mostrar todas →" no canto do título de cada seção.

### C — App de gestão de rebanho leiteiro (celular)

Aproveitada só a **estrutura** do painel (as cores azuis não, já que o
visual é monocromático):

- **Números grandes no topo** (animais ativos, animais em lactação).
- **Faixa de contadores por estado reprodutivo**, cada um com **borda
  colorida** e número grande (Prenhas, Vazias, Inseminadas…).
- **Indicadores reprodutivos** (intervalo entre partos, serviços por
  concepção, taxas de serviço, concepção e prenhez em gráfico de rosca).
  → Ideias para uma evolução futura do Dashboard, ainda fora da v1.

## Síntese para o GestãoFazenda

| Aspecto         | Direção                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base            | **Decidido:** tema claro com fundo **branco**; tema escuro com fundo **grafite #18181B** (preto puro foi descartado). Cartões e bordas em tons de cinza sobre essa base.         |
| Cor de acento   | **Decidido: monocromático.** Destaques em preto no tema claro e em branco no tema escuro (aba ativa, botão principal). Cor só nos estados.                                       |
| Cores de estado | Fixas e consistentes: verde = ok/prenha, âmbar = atenção/inseminada, vermelho = alerta/estoque baixo, cinza = inativo. Sempre com texto ou ícone junto (não depender só da cor). |
| Botões          | Principal sólido de alto contraste (preto no claro, branco no escuro); secundário com contorno. Altura mínima 44 px.                                                             |
| Cartões         | Borda sutil, cantos arredondados, sem sombra pesada.                                                                                                                             |
| Tipografia      | Sem serifa moderna, títulos em negrito, rótulos de seção em CAIXA ALTA pequena. Fonte embutida no app (funciona offline).                                                        |
| Números         | Contadores grandes no Dashboard; contadores em pílula nas listas e categorias.                                                                                                   |
| Listas          | Busca sempre visível no topo, filtros em botões, seções recolhíveis com total.                                                                                                   |
| Ícones          | Linha fina (lucide), sempre acompanhados de rótulo na navegação.                                                                                                                 |

## Aplicação nas telas (exemplos)

- **Dashboard:** grade de cartões com número grande (Ativos, Prenhas, Vazias,
  Inseminadas), seção "Atividades pendentes" e "Estoque baixo" com
  "Mostrar todas →".
- **Rebanho:** busca no topo; cartões-resumo clicáveis com pílulas de
  contagem; ficha do animal com foto no topo (como o cartão do estilo B),
  código e situação em destaque.
- **Atividades:** lista de cartões com prioridade (cor de estado + texto),
  responsável e prazo.
- **Estoque:** lista com saldo e pílula "abaixo do mínimo".

## Pontos a confirmar

1. ~~Cor de acento~~ → monocromático (branco/preto), decidido em 2026-11-27.
2. Abrir o app no tema claro ou escuro por padrão (hoje: automático)?
3. ~~Logo definitivo~~ → boi com gráfico de crescimento em quadrado preto
   (public/logo.png), escolhido pelo dono em 2026-11-28. Gera os ícones do PWA.
