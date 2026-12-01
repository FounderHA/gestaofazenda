// Cloudflare Pages Function: só roda para /assets/*.
//
// Sem isto, um arquivo de /assets que não existe (por exemplo, pedido no
// instante de uma publicação) recebe a página do app (HTML) com status 200 e
// o cabeçalho "guarde por 1 ano". O navegador guarda esse HTML no lugar do
// JavaScript/CSS e o app abre em branco até alguém limpar os dados do site.
// Aqui, se a resposta for HTML, devolvemos 404 sem cache.
export async function onRequest(contexto) {
  const resposta = await contexto.next()
  const tipo = resposta.headers.get('content-type') || ''
  if (tipo.includes('text/html')) {
    return new Response('Arquivo não encontrado.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
  return resposta
}
