import { supabase } from '@/lib/supabase'

/*
 * Fotos dos animais (Etapa 7C). Cada foto vira dois arquivos comprimidos no
 * aparelho — grande (~1600 px) e miniatura (~320 px) — na pasta privada
 * "fotos-animais", em <fazenda>/<animal>/<id>.jpg. Endereços temporários
 * (assinados) são gerados para exibir.
 */

const PASTA = 'fotos-animais'
const VALIDADE_URL = 60 * 60 // 1 hora

export interface Foto {
  id: string
  principal: boolean
  data: string
  /** Momento em que a foto foi adicionada ao app (ISO). */
  adicionadaEm: string
  url: string
  miniatura: string
}

/** Lê o arquivo como imagem; usa <img> quando o navegador não tem createImageBitmap (iOS antigo). */
async function carregarImagem(arquivo: Blob): Promise<{
  fonte: CanvasImageSource
  largura: number
  altura: number
  liberar: () => void
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(arquivo)
    return { fonte: bitmap, largura: bitmap.width, altura: bitmap.height, liberar: () => bitmap.close() }
  }
  const url = URL.createObjectURL(arquivo)
  const img = new Image()
  img.src = url
  await img.decode()
  return {
    fonte: img,
    largura: img.naturalWidth,
    altura: img.naturalHeight,
    liberar: () => URL.revokeObjectURL(url),
  }
}

/**
 * Reduz a imagem e converte para JPEG. (WebP seria menor, mas iPhones com iOS
 * antigo ou com o Modo de Isolamento não exibem WebP.)
 */
export async function comprimir(arquivo: Blob, ladoMaximo: number, qualidade: number): Promise<Blob> {
  const imagem = await carregarImagem(arquivo)
  const escala = Math.min(1, ladoMaximo / Math.max(imagem.largura, imagem.altura))
  const largura = Math.round(imagem.largura * escala)
  const altura = Math.round(imagem.altura * escala)
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  canvas.getContext('2d')!.drawImage(imagem.fonte, 0, 0, largura, altura)
  imagem.liberar()

  const gerar = (tipo: string) =>
    new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, tipo, qualidade))
  const jpeg = await gerar('image/jpeg')
  if (!jpeg) throw new Error('Não foi possível processar a imagem.')
  return jpeg
}

/**
 * Comprime e envia os dois arquivos (grande e miniatura) para
 * <pasta>/<fazenda>/<item>/<id>.jpg. Devolve o id e os caminhos.
 */
export async function enviarArquivos(
  pasta: string,
  fazendaId: string,
  itemId: string,
  arquivo: File,
): Promise<{ id: string; path: string; thumbPath: string }> {
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
  let grande: Blob
  let mini: Blob
  try {
    ;[grande, mini] = await Promise.all([comprimir(arquivo, 1600, 0.8), comprimir(arquivo, 320, 0.75)])
  } catch {
    throw new Error('Este arquivo não pôde ser lido como imagem.')
  }

  const id = crypto.randomUUID()
  const ext = grande.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${fazendaId}/${itemId}/${id}.${ext}`
  const thumbPath = `${fazendaId}/${itemId}/${id}-mini.${ext}`

  const destino = supabase.storage.from(pasta)
  for (const [caminho, blob] of [
    [path, grande],
    [thumbPath, mini],
  ] as const) {
    const { error } = await destino.upload(caminho, blob, { contentType: blob.type, upsert: false })
    if (error) throw new Error('Não foi possível enviar a foto. Confira a internet e tente de novo.')
  }
  return { id, path, thumbPath }
}

/** Comprime, envia os dois arquivos e registra a foto do animal. */
export async function enviarFoto(fazendaId: string, animalId: string, arquivo: File) {
  const { id, path, thumbPath } = await enviarArquivos(PASTA, fazendaId, animalId, arquivo)

  const { error } = await supabase
    .from('animal_photos')
    .insert({ id, farm_id: fazendaId, animal_id: animalId, path, thumb_path: thumbPath })
  if (error) throw new Error('A foto foi enviada, mas não pôde ser registrada. Tente de novo.')
}

/** Endereços temporários (1 hora) para exibir arquivos de uma pasta privada. */
export async function assinar(caminhos: string[], pasta = PASTA): Promise<Map<string, string>> {
  const mapa = new Map<string, string>()
  if (caminhos.length === 0) return mapa
  const { data, error } = await supabase.storage.from(pasta).createSignedUrls(caminhos, VALIDADE_URL)
  if (error) throw error
  data.forEach((d) => {
    if (d.path && d.signedUrl) mapa.set(d.path, d.signedUrl)
  })
  return mapa
}

export async function listarFotos(animalId: string): Promise<Foto[]> {
  const { data, error } = await supabase
    .from('animal_photos')
    .select('id, is_main, taken_on, created_at, path, thumb_path')
    .eq('animal_id', animalId)
    .is('deleted_at', null)
    .order('is_main', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  const urls = await assinar(data.flatMap((f) => [f.path, f.thumb_path]))
  return data.map((f) => ({
    id: f.id,
    principal: f.is_main,
    data: f.taken_on,
    adicionadaEm: f.created_at,
    url: urls.get(f.path) ?? '',
    miniatura: urls.get(f.thumb_path) ?? '',
  }))
}

/** Miniatura da foto principal de cada animal da fazenda (para as listas). */
export async function miniaturasPrincipais(fazendaId: string): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('animal_photos')
    .select('animal_id, thumb_path')
    .eq('farm_id', fazendaId)
    .eq('is_main', true)
    .is('deleted_at', null)
  if (error) throw error
  const urls = await assinar(data.map((f) => f.thumb_path))
  return new Map(data.map((f) => [f.animal_id, urls.get(f.thumb_path) ?? '']))
}

export async function definirPrincipal(fotoId: string) {
  const { error } = await supabase.from('animal_photos').update({ is_main: true }).eq('id', fotoId)
  if (error) throw new Error('Não foi possível trocar a foto principal.')
}

/** Remoção lógica: some do app, mas o arquivo continua guardado. */
export async function removerFoto(fotoId: string) {
  const { error } = await supabase
    .from('animal_photos')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', fotoId)
  if (error) throw new Error('Não foi possível remover a foto.')
}
