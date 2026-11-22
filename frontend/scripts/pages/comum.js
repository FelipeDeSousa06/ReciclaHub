// ReciclaHub — comportamentos presentes em (quase) todas as páginas
// Carregado em cada HTML com: <script type="module" src="/scripts/pages/comum.js"></script>

import { iniciarCondicionais } from '../ui/condicional.js';

// Módulos são adiados automaticamente: quando este código roda, o HTML já foi lido,
// então não precisamos mais do DOMContentLoaded.
iniciarCondicionais();

// Botões que se comportam como links: qualquer elemento com data-navegar leva à página indicada.
document.querySelectorAll('[data-navegar]').forEach((botao) => {
  botao.addEventListener('click', () => {
    window.location.href = botao.dataset.navegar;
  });
});
