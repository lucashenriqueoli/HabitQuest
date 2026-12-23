// Aplica o tema salvo antes de desenhar a página, para não piscar.
try {
  const theme = localStorage.getItem('theme');
  if (theme) document.documentElement.dataset.theme = theme;
} catch {}
