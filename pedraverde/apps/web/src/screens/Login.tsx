export function Login() {
  const failed = new URLSearchParams(location.search).get('erro') === 'login';
  return (
    <main className="app login">
      <h1>Pedraverde</h1>
      <p>Cumpra seus hábitos e tarefas, ganhe experiência e avance na sua jornada.</p>
      {failed && <p role="alert" className="late">Não foi possível entrar. Tente de novo.</p>}
      {/* Link comum, e não fetch: o navegador precisa sair do app e ir até o Google. */}
      <a className="btn" href="/api/auth/login">Entrar com Google</a>
    </main>
  );
}
