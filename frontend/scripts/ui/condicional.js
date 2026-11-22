// ReciclaHub — exibição condicional de blocos de formulário
//
// Convenção: um checkbox "gatilho" controla a classe .ativo de um bloco .condicional.
// Quando .ativo está presente, o CSS (.condicional.ativo) mostra o bloco.

// Marcado = bloco aparece, desmarcado = some.
export function alternar(idGatilho, idBloco) {
  const gatilho = document.getElementById(idGatilho);
  const bloco = document.getElementById(idBloco);
  if (!gatilho || !bloco) return; // esta página não tem esse par

  const atualizar = () => bloco.classList.toggle('ativo', gatilho.checked);
  gatilho.addEventListener('change', atualizar);
  atualizar(); // estado inicial
}

// O "convite" (ex: "quero atuar também como coletor") aparece quando o checkbox está
// DESMARCADO, e clicar no link dele marca o checkbox.
export function alternarConvite(idConvite, idCheckbox) {
  const convite = document.getElementById(idConvite);
  const checkbox = document.getElementById(idCheckbox);
  if (!convite || !checkbox) return;

  const atualizar = () => convite.classList.toggle('ativo', !checkbox.checked);
  checkbox.addEventListener('change', atualizar);
  atualizar();

  const link = convite.querySelector('a[data-marcar]');
  link?.addEventListener('click', (evento) => {
    evento.preventDefault();
    const alvo = document.getElementById(link.dataset.marcar);
    if (alvo) {
      alvo.checked = true;
      alvo.dispatchEvent(new Event('change'));
    }
  });
}

// Esconde todos os blocos informados (reset() do formulário não dispara 'change').
export function esconderBlocos(ids) {
  ids.forEach((id) => document.getElementById(id)?.classList.remove('ativo'));
}

export function iniciarCondicionais() {
  alternar('perfil-doador', 'secao-doador');
  alternar('perfil-coletor', 'secao-coletor');
  alternar('coletor-fixo', 'bloco-materiais');
  alternar('coletor-itinerante', 'bloco-transporte');
  alternarConvite('convite-coletor', 'perfil-coletor');
  alternarConvite('convite-doador', 'perfil-doador');
}
