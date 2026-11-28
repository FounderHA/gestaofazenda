import banner800 from '@/assets/banner-fazenda-800.webp'
import banner1600 from '@/assets/banner-fazenda-1600.webp'

/**
 * Faixa com foto no topo do Dashboard.
 * A foto é a única cor fora dos estados; o texto fica sobre um degradê escuro
 * para manter a leitura nos dois temas.
 */
export function BannerFazenda({ subtitulo, titulo }: { subtitulo: string; titulo: string }) {
  return (
    <header className="relative isolate overflow-hidden rounded-2xl border">
      <img
        src={banner800}
        srcSet={`${banner800} 800w, ${banner1600} 1600w`}
        sizes="(min-width: 768px) 1100px, 100vw"
        alt=""
        width={1600}
        height={534}
        decoding="async"
        fetchPriority="high"
        className="h-40 w-full object-cover object-[30%_center] md:h-56"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
      />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white md:p-6">
        <p className="text-sm font-medium text-white/85">{subtitulo}</p>
        <h1 className="text-2xl font-bold tracking-tight drop-shadow-sm md:text-3xl">{titulo}</h1>
      </div>
    </header>
  )
}
