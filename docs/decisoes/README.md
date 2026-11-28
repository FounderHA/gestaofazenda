# Registro de Decisões de Arquitetura (ADR)

Cada decisão importante vira um arquivo numerado, com contexto, decisão e
consequências. Uma decisão não é apagada: se mudar, cria-se uma nova ADR que
a substitui e a antiga é marcada como "Substituída por 00XX".

| #                                    | Decisão                                 | Status |
| ------------------------------------ | --------------------------------------- | ------ |
| [0001](0001-stack-pwa-supabase.md)   | PWA (React) + Supabase Free             | Aceita |
| [0002](0002-multi-fazenda.md)        | Multi-fazenda desde o início            | Aceita |
| [0003](0003-papeis-e-rls.md)         | Papéis Master/Admin/Operador com RLS    | Aceita |
| [0004](0004-codigo-do-animal.md)     | Identificação do animal em três camadas | Aceita |
| [0005](0005-log-e-auditoria.md)      | Log em duas camadas, imutável           | Aceita |
| [0006](0006-historicos-imutaveis.md) | Históricos imutáveis e exclusão lógica  | Aceita |
| [0007](0007-backup.md)               | Backup próprio diário no Backblaze B2   | Aceita |

Modelo: [`_modelo.md`](_modelo.md)
