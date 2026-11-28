# 0001 — PWA (React) + Supabase Free

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Fazenda pequena (até ~10 aparelhos), uso no PC e no celular (Android e iOS),
custo-alvo R$ 0/mês e pouca manutenção.

## Decisão

- **Front-end:** PWA com React + Vite + TypeScript, Tailwind CSS + shadcn/ui,
  TanStack Query, React Hook Form + Zod, `vite-plugin-pwa`. Layout
  responsivo: menu lateral no PC, abas inferiores no celular.
- **Back-end:** Supabase (plano Free, região São Paulo): PostgreSQL, Auth
  (e-mail/senha), Storage (fotos), RLS. Edge Functions só quando necessário
  (ex.: gestão de usuários, que exige `service_role`).
- **Hospedagem do front:** Cloudflare Pages (prévia por PR).
- **Desenvolvimento:** Supabase CLI local (Docker), migrações SQL
  versionadas, tipos TypeScript gerados do banco, CI no GitHub Actions.
- **Ambientes:** local → `staging` → `prod` (dois projetos Supabase Free).

## Alternativas consideradas

- App nativo (React Native/Expo): custo de lojas e publicação; desnecessário
  sem Bluetooth/RFID. Fica como evolução.
- Backend próprio (API + servidor): mais manutenção e custo.

## Consequências

- Um só código para PC e celular, sem lojas.
- No iOS, o PWA precisa ser adicionado à tela inicial pelo Safari.
- Plano Free pausa após ~7 dias sem uso e não tem backup → ver ADR 0007.
- Redimensionamento de imagens do Supabase é pago → miniaturas geradas no
  celular.
- A chave `service_role` nunca vai para o app.
