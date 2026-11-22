// ReciclaHub — página de cadastro (cadastro.html)
//
//  1. Consulta (GET)  → ao sair do campo CEP, busca o endereço na API pública ViaCEP
//  2. Envio (POST)    → valida, manda os dados para /api/usuarios e trata sucesso/erro/carregando

import { cadastrarUsuario } from '../services/usuarios.js';
import { buscarEnderecoPorCep } from '../services/viacep.js';
import { ErroApi } from '../services/api.js';
import { esconderBlocos } from '../ui/condicional.js';
import { definirOcupado } from '../ui/estados.js';
import { mostrarErro, limparErro, mostrarErroGrupo, limparErroGrupo } from '../ui/erros-formulario.js';

const form = document.querySelector('.cadastro-form');

const CAMPOS_OBRIGATORIOS = [
  { id: 'nome', mensagem: 'Informe seu nome completo ou razão social.' },
  { id: 'documento', mensagem: 'Informe um CPF ou CNPJ.' },
  { id: 'telefone', mensagem: 'Informe um telefone para contato.' },
  { id: 'cep', mensagem: 'Informe o CEP.' },
  { id: 'rua', mensagem: 'Informe a rua ou avenida.' },
  { id: 'numero', mensagem: 'Informe o número.' },
  { id: 'bairro', mensagem: 'Informe o bairro.' },
  { id: 'email', mensagem: 'Informe um e-mail.' },
  { id: 'senha', mensagem: 'Crie uma senha.' },
  { id: 'confirmar-senha', mensagem: 'Confirme a senha.' },
];

const IDS_MATERIAIS = ['mat-plastico', 'mat-papel', 'mat-metal', 'mat-vidro', 'mat-eletronico'];

// Campos que o servidor pode recusar → onde mostrar o erro na tela
const CAMPO_DO_SERVIDOR = { nome: 'nome', email: 'email', senha: 'senha', documento: 'documento' };

const $ = (id) => document.getElementById(id);
const apenasDigitos = (valor) => valor.replace(/\D/g, '');
const emailValido = (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

if (form) iniciar();

function iniciar() {
  // Assim que o usuário corrige um campo, o erro dele some
  CAMPOS_OBRIGATORIOS.forEach(({ id }) => $(id)?.addEventListener('input', () => limparErro(id)));
  $('transporte')?.addEventListener('change', () => limparErro('transporte'));
  ['perfil-doador', 'perfil-coletor'].forEach((id) =>
    $(id)?.addEventListener('change', () => limparErroGrupo('grupo-perfil-uso')));
  IDS_MATERIAIS.forEach((id) => $(id)?.addEventListener('change', () => limparErroGrupo('bloco-materiais')));

  $('cep')?.addEventListener('blur', preencherEnderecoPeloCep);
  form.addEventListener('submit', aoEnviar);
}

// ---------- 1) Consulta: ViaCEP ----------

function mostrarStatusCep(tipo, texto) {
  const campo = $('cep');
  let status = campo.parentElement.querySelector('.status-cep');
  if (!status) {
    status = document.createElement('span');
    status.className = 'status-cep';
    status.setAttribute('role', 'status');
    campo.insertAdjacentElement('afterend', status);
  }
  status.className = `status-cep status-cep-${tipo}`;
  status.textContent = texto;
}

function removerStatusCep() {
  $('cep').parentElement.querySelector('.status-cep')?.remove();
}

async function preencherEnderecoPeloCep() {
  const cep = $('cep');
  if (apenasDigitos(cep.value).length !== 8) return; // incompleto: a validação do envio cuida disso

  limparErro('cep');
  mostrarStatusCep('carregando', 'Buscando endereço...');
  cep.disabled = true; // evita nova consulta enquanto a atual não terminou

  try {
    const endereco = await buscarEnderecoPorCep(cep.value);
    $('rua').value = endereco.rua;
    $('bairro').value = endereco.bairro;
    ['rua', 'bairro'].forEach(limparErro);
    mostrarStatusCep('sucesso', `${endereco.cidade} - ${endereco.uf}`);
    $('numero').focus();
  } catch (erro) {
    // Falhar aqui não impede o cadastro: o usuário ainda pode digitar o endereço.
    mostrarStatusCep('erro', erro instanceof ErroApi ? erro.message : 'Não foi possível consultar o CEP.');
  } finally {
    cep.disabled = false;
  }
}

// ---------- Validação ----------

// Devolve o primeiro elemento inválido (ou true/false se o erro foi de grupo) — ver aoEnviar.
function validar() {
  let valido = true;
  let primeiroInvalido = null;

  const invalidar = (id, mensagem) => {
    mostrarErro(id, mensagem);
    valido = false;
    primeiroInvalido ??= $(id);
  };

  CAMPOS_OBRIGATORIOS.forEach(({ id, mensagem }) => {
    if ($(id).value.trim() === '') invalidar(id, mensagem);
    else limparErro(id);
  });

  const email = $('email').value.trim();
  if (email && !emailValido(email)) invalidar('email', 'Informe um e-mail em um formato válido.');

  const documento = $('documento').value.trim();
  if (documento && apenasDigitos(documento).length < 11) invalidar('documento', 'CPF/CNPJ incompleto — verifique os números digitados.');

  const telefone = $('telefone').value.trim();
  if (telefone && apenasDigitos(telefone).length < 10) invalidar('telefone', 'Informe um telefone com DDD.');

  const cep = $('cep').value.trim();
  if (cep && apenasDigitos(cep).length !== 8) invalidar('cep', 'O CEP deve ter 8 dígitos.');

  const senha = $('senha').value;
  const confirmar = $('confirmar-senha').value;
  if (senha && senha.length < 6) invalidar('senha', 'A senha precisa ter pelo menos 6 caracteres.');
  if (senha && confirmar && senha !== confirmar) invalidar('confirmar-senha', 'As senhas não coincidem.');

  if (!$('perfil-doador').checked && !$('perfil-coletor').checked) {
    valido = false;
    mostrarErroGrupo('grupo-perfil-uso', 'Selecione pelo menos um perfil: Doador ou Coletor.');
  } else {
    limparErroGrupo('grupo-perfil-uso');
  }

  if ($('coletor-fixo').checked) {
    if (!IDS_MATERIAIS.some((id) => $(id).checked)) {
      valido = false;
      mostrarErroGrupo('bloco-materiais', 'Selecione pelo menos um material aceito.');
    } else {
      limparErroGrupo('bloco-materiais');
    }
  }

  if ($('coletor-itinerante').checked && $('transporte').value === '') {
    invalidar('transporte', 'Selecione um meio de transporte.');
  }

  return { valido, primeiroInvalido };
}

// ---------- 2) Envio: POST /api/usuarios ----------

function montarDados() {
  const perfis = [];
  if ($('perfil-doador').checked) perfis.push('doador');
  if ($('perfil-coletor').checked) perfis.push('coletor');

  return {
    nome: $('nome').value.trim(),
    documento: $('documento').value.trim(),
    telefone: $('telefone').value.trim(),
    email: $('email').value.trim(),
    senha: $('senha').value,
    perfis,
    endereco: {
      cep: apenasDigitos($('cep').value),
      rua: $('rua').value.trim(),
      numero: $('numero').value.trim(),
      bairro: $('bairro').value.trim(),
      complemento: $('complemento').value.trim(),
    },
  };
}

function exibirResultado({ sucesso, mensagem }) {
  $('mensagem-sucesso').classList.toggle('ativo', sucesso);
  $('erro-envio').classList.toggle('ativo', !sucesso && Boolean(mensagem));
  if (mensagem) $('erro-envio').querySelector('p').textContent = mensagem;
  (sucesso ? $('mensagem-sucesso') : $('erro-envio')).scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function aoEnviar(evento) {
  evento.preventDefault();
  $('mensagem-sucesso').classList.remove('ativo');
  $('erro-envio').classList.remove('ativo');

  const { valido, primeiroInvalido } = validar();
  if (!valido) {
    if (primeiroInvalido) primeiroInvalido.focus();
    else form.querySelector('.mensagem-erro-grupo')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const botao = form.querySelector('button[type="submit"]');
  definirOcupado(botao, true, 'Enviando...'); // estado de carregamento

  try {
    const usuario = await cadastrarUsuario(montarDados());

    // sucesso
    $('mensagem-sucesso').querySelector('[data-nome-usuario]')?.replaceChildren(usuario.nome);
    form.reset();
    esconderBlocos(['secao-doador', 'secao-coletor', 'bloco-materiais', 'bloco-transporte']);
    removerStatusCep();
    exibirResultado({ sucesso: true });
  } catch (erro) {
    // erro: de rede, de tempo esgotado ou recusado pelo servidor
    if (!(erro instanceof ErroApi)) throw erro; // bug nosso: não esconder
    Object.entries(erro.campos).forEach(([campo, texto]) => {
      if (campo === 'perfis') mostrarErroGrupo('grupo-perfil-uso', texto);
      else if (CAMPO_DO_SERVIDOR[campo]) mostrarErro(CAMPO_DO_SERVIDOR[campo], texto);
    });
    exibirResultado({ sucesso: false, mensagem: erro.message });
  } finally {
    definirOcupado(botao, false); // roda sempre: deu certo ou errado, o botão volta ao normal
  }
}
