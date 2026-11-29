import { supabase } from '@/lib/supabase'

/*
 * Fotos dos animais (Etapa 7C). Cada foto vira dois arquivos comprimidos no
 * aparelho — grande (~1600 px) e miniatura (~320 px) — na pasta privada
 * "fotos-animais", em <fazenda>/<animal>/<id>.webp. Endereços temporários
 * (assinados) são gerados para exibir.
 */

const PASTA = 'fotos-animais'
const VALIDADE_URL = 60 * 60 // 1 hora

export interface Foto {
  id: string
  principal: boolean
  data: string
  url: string
  miniatura: string
}

/** Reduz a imagem e converte para WebP (ou JPEG, se o navegador não gerar WebP). */
export async function comprimir(arquivo: Blob, ladoMaximo: number, qualidade: number): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo)
  const escala = Math.min(1, ladoMaximo / Math.max(imagem.width, imagem.height))
  const largura = Math.round(imagem.width * escala)
  const altura = Math.round(imagem.height * escala)
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  canvas.getContext('2d')!.drawImage(imagem, 0, 0, largura, altura)
  imagem.close()

  const gerar = (tipo: string) =>
    new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, tipo, qualidade))
  const webp = await gerar('image/webp')
  if (webp && webp.type === 'image/webp') return webp
  const jpeg = await gerar('image/jpeg')
  if (!jpeg) throw new Error('Não foi possível processar a imagem.')
  return jpeg
}

/** Comprime, envia os dois arquivos e registra a foto. */
export async function enviarFoto(fazendaId: string, animalId: string, arquivo: File) {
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
  const path = `${fazendaId}/${animalId}/${id}.${ext}`
  const thumbPath = `${fazendaId}/${animalId}/${id}-mini.${ext}`

  const pasta = supabase.storage.from(PASTA)
  for (const [caminho, blob] of [
    [path, grande],
    [thumbPath, mini],
  ] as const) {
    const { error } = await pasta.upload(caminho, blob, { contentType: blob.type, upsert: false })
    if (error) throw new Error('Não foi possível enviar a foto. Confira a internet e tente de novo.')
  }

  const { error } = await supabase
    .from('animal_photos')
    .insert({ id, farm_id: fazendaId, animal_id: animalId, path, thumb_path: thumbPath })
  if (error) throw new Error('A foto foi enviada, mas não pôde ser registrada. Tente de novo.')
}

async function assinar(caminhos: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>()
  if (caminhos.length === 0) return mapa
  const { data, error } = await supabase.storage.from(PASTA).createSignedUrls(caminhos, VALIDADE_URL)
  if (error) throw error
  data.forEach((d) => {
    if (d.path && d.signedUrl) mapa.set(d.path, d.signedUrl)
  })
  return mapa
}

export async function listarFotos(animalId: string): Promise<Foto[]> {
  const { data, error } = await supabase
    .from('animal_photos')
    .select('id, is_main, taken_on, path, thumb_path')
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
