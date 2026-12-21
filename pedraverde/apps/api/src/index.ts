export default {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/health') return Response.json({ ok: true });
    return new Response('Não encontrado', { status: 404 });
  },
} satisfies ExportedHandler;
