// ReciclaHub — mensagens de erro de validação em formulários

// Erro de um campo único (input/select/textarea): borda vermelha + texto logo abaixo.
export function mostrarErro(id, mensagem) {
  const campo = document.getElementById(id);
  if (!campo) return;
  campo.classList.add('campo-invalido');

  let aviso = campo.parentElement.querySelector('.mensagem-erro');
  if (!aviso) {
    aviso = document.createElement('span');
    aviso.className = 'mensagem-erro';
    campo.insertAdjacentElement('afterend', aviso);
  }
  aviso.textContent = mensagem;
}

export function limparErro(id) {
  const campo = document.getElementById(id);
  if (!campo) return;
  campo.classList.remove('campo-invalido');
  campo.parentElement.querySelector('.mensagem-erro')?.remove();
}

// Erro que pertence a um grupo inteiro (ex: "selecione ao menos um material").
export function mostrarErroGrupo(idContainer, mensagem) {
  const container = document.getElementById(idContainer);
  if (!container) return;

  let aviso = container.querySelector('.mensagem-erro-grupo');
  if (!aviso) {
    aviso = document.createElement('p');
    aviso.className = 'mensagem-erro-grupo';
    container.appendChild(aviso);
  }
  aviso.textContent = mensagem;
}

export function limparErroGrupo(idContainer) {
  document.getElementById(idContainer)?.querySelector('.mensagem-erro-grupo')?.remove();
}
