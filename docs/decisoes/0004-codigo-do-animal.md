# 0004 — Identificação do animal em três camadas

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Não existe identificação única nos animais. É preciso um identificador sem
duplicidade ("CPF do animal"), e a marcação a fogo exige algo curto, cujo
formato ainda não foi decidido.

## Decisão

1. **ID interno (UUID):** chave primária, invisível, imutável.
2. **Código do Animal:** 7 caracteres = 6 aleatórios + 1 dígito verificador,
   alfabeto Crockford Base32 (sem I, L, O, U) → ~1 bilhão de combinações.
   Exibido como `XXXXXX-D`. Gerado no cliente, `UNIQUE` global no banco,
   imutável (gatilho impede alteração). Em colisão, o app gera outro.
3. **Número de marcação:** opcional; `UNIQUE (farm_id, marking_number)`
   quando preenchido. **Formato em aberto** (decidir com os ferros de
   marcação).

## Alternativas consideradas

- Sequencial: exige o banco para saber o próximo número, inviável offline.
- Usar a marcação como identificador: formato indefinido e sujeito a erro
  humano.

## Consequências

- Cadastro funciona offline sem conflito.
- O dígito verificador detecta erros de digitação.
- A busca considera as três formas (código, marcação, nome).

## Implementação (Etapa 7A)

- Dígito verificador: **Luhn mod 32** sobre o alfabeto Crockford Base32. Pega
  qualquer erro de um caractere e trocas de vizinhos — exceto o par "0"/"Z",
  limitação conhecida do Luhn; por isso o gerador **descarta** códigos com
  "0Z" ou "Z0" lado a lado.
- A mesma conta existe em `src/lib/codigo-animal.ts` e em
  `private.animal_code_valid()` (check constraint do banco); testes cruzados
  conferem que as duas concordam.
- Na busca, o que a pessoa digita é normalizado (maiúsculas, sem hífen, O→0,
  I/L→1).
