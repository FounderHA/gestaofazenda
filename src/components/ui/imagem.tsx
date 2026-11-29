import type { ComponentProps } from 'react'

type Fonte = readonly [url: string, largura: number]

const conjunto = (fontes: readonly Fonte[]) => fontes.map(([url, largura]) => `${url} ${largura}w`).join(', ')

/**
 * Imagem em dois formatos: WebP (leve) para quem entende e JPEG/PNG para os
 * demais — iPhones com iOS antigo ou com o Modo de Isolamento não exibem WebP.
 */
export function ImagemResponsiva({
  webp,
  reserva,
  sizes,
  ...props
}: {
  webp: readonly Fonte[]
  reserva: readonly Fonte[]
  sizes: string
} & Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'sizes'>) {
  return (
    <picture>
      <source type="image/webp" srcSet={conjunto(webp)} sizes={sizes} />
      <img src={reserva[0][0]} srcSet={conjunto(reserva)} sizes={sizes} {...props} />
    </picture>
  )
}
