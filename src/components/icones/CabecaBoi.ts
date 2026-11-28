import { createLucideIcon } from 'lucide-react'

/**
 * Cabeça de boi de perfil, no mesmo traço dos ícones lucide (24×24, linha 2).
 * Usado na aba Rebanho.
 */
export const CabecaBoi = createLucideIcon('cabeca-boi', [
  ['path', { d: 'M10 6.2C10.4 4.4 10 3 8.6 2', key: 'chifre' }],
  [
    'path',
    {
      d: 'M10 6.2C7.6 8.2 5.4 10.6 3.9 13.1c-.6 1-.3 2.2.7 2.8l1.2.7c.8.5 1.8.4 2.5-.1 1-.8 2-1.2 3.1-1.3',
      key: 'rosto',
    },
  ],
  ['path', { d: 'M11.4 15.2c1 1.9 1.7 4 2 6.3', key: 'pescoco' }],
  ['path', { d: 'M12.4 6.9c2.4-1.3 5.4-1.5 8-.4-1.4 1.8-3.6 2.6-6 2.4', key: 'orelha' }],
  ['path', { d: 'M14.4 8.9c1.9 3.8 3.4 7.8 4.2 12.6', key: 'nuca' }],
  ['path', { d: 'M9.6 10.3h.01', key: 'olho' }],
  ['path', { d: 'M5.6 14.2h.01', key: 'narina' }],
])
