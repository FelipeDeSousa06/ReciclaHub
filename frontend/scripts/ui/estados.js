// ReciclaHub — estados de interface: carregando, erro, vazio, aviso e botão ocupado
//
// Todo conteúdo vindo do servidor entra na tela via textContent (nunca innerHTML),
// para que um texto malicioso não vire HTML/JS na página (XSS).

export function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// Troca o conteúdo de um container por um spinner + texto.
export function mostrarCarregando(container, texto = 'Carregando...') {
  const estado = criar('div', 'estado-carregando');
  estado.setAttribute('role', 'status');
  estado.append(criar('span', 'spinner'), criar('span', '', texto));
  container.replaceChildren(estado);
}

// Troca o conteúdo por uma mensagem de erro com botão "Tentar novamente".
export function mostrarErroNaLista(container, mensagem, aoTentarNovamente) {
  const estado = criar('div', 'estado-erro');
  estado.setAttribute('role', 'alert');
  estado.append(criar('p', '', mensagem));

  if (aoTentarNovamente) {
    const botao = criar('button', 'btn-texto btn-texto-positivo', 'Tentar novamente');
    botao.type = 'button';
    botao.addEventListener('click', aoTentarNovamente);
    estado.append(botao);
  }
  container.replaceChildren(estado);
}

export function mostrarVazio(container, texto) {
  container.replaceChildren(criar('p', 'estado-vazio', texto));
}

// Aviso temporário no canto da tela. tipo: 'sucesso' | 'erro'
export function avisar(tipo, mensagem) {
  let area = document.getElementById('area-avisos');
  if (!area) {
    area = criar('div', 'area-avisos');
    area.id = 'area-avisos';
    document.body.append(area);
  }

  const aviso = criar('div', `aviso-flutuante aviso-${tipo}`, mensagem);
  aviso.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  area.append(aviso);
  setTimeout(() => aviso.remove(), 5000);
}

// Desabilita o botão e troca o texto enquanto a requisição está em andamento,
// impedindo clique duplo (que criaria duas solicitações iguais).
export function definirOcupado(botao, ocupado, textoOcupado = 'Aguarde...') {
  if (ocupado) {
    botao.dataset.textoOriginal = botao.textContent;
    botao.textContent = textoOcupado;
  } else if (botao.dataset.textoOriginal) {
    botao.textContent = botao.dataset.textoOriginal;
  }
  botao.disabled = ocupado;
  botao.classList.toggle('ocupado', ocupado);
}
