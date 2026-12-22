// Porta de entrada do site: /api vai para o Worker da API (service binding), o resto são arquivos.
interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

export default {
  fetch(request: Request, env: { API: Fetcher; ASSETS: Fetcher }): Promise<Response> {
    const { pathname } = new URL(request.url);
    return pathname.startsWith('/api/') ? env.API.fetch(request) : env.ASSETS.fetch(request);
  },
};
