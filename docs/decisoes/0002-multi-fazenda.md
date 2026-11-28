# 0002 — Multi-fazenda desde o início

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Hoje existe uma fazenda, mas há possibilidade de compra de outras (da mesma
família). Adaptar um banco de fazenda única depois é caro.

## Decisão

- Tabela `farms`; **toda tabela de dados tem `farm_id`**.
- `farm_members` liga usuário × fazenda × papel. Um login acessa várias
  fazendas, com papel por fazenda.
- O app guarda a fazenda ativa; com várias, o usuário escolhe ao entrar.
- Listas fixas (raças, tipos, unidades, categorias) são **globais**.
- O Código do Animal é único **globalmente**, para o animal manter a
  identidade se mudar de fazenda.

## Consequências

- Toda regra de RLS verifica o vínculo do usuário com a fazenda do registro.
- Índices compostos começando por `farm_id` nas tabelas principais.
- Custo de implementação baixo agora; nenhuma migração de dados no futuro.
