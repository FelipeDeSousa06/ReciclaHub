// ReciclaHub — painel do doador (painel-doador.html)
//
//  1. Consulta (GET)  → lista "Minhas solicitações" (carregando / erro com "tentar novamente" / vazio)
//  2. Envio (POST)    → "Criar solicitação" valida o formulário e manda para /api/solicitacoes
//  3. Atualização (PUT) → cancelar, finalizar e confirmar uma solicitação existente

import { listarSolicitacoes, criarSolicitacao, atualizarStatus } from '../services/solicitacoes.js';
import { ErroApi } from '../services/api.js';
import { USUARIO_DOADOR_ID } from '../config.js';
import { avisar, definirOcupado, mostrarCarregando, mostrarErroNaLista, mostrarVazio } from '../ui/estados.js';
import { mostrarErro, limparErro, mostrarErroGrupo, limparErroGrupo } from '../ui/erros-formulario.js';
import {
  criarItemSolicitacao, descreverEntrega, formatarData, nomeDosMateriais, rotuloDoEstado,
} from '../ui/solicitacao-item.js';

const $ = (id) => document.getElementById(id);
const form = $('form-solicitacao');
const lista = $('lista-solicitacoes');

// id do checkbox na tela → valor que a API entende
const MATERIAIS = {
  'mat-plastico': 'plastico',
  'mat-papel': 'papel',
  'mat-metal': 'metal',
  'mat-vidro': 'vidro',
  'mat-eletronico': 'eletronico',
};

iniciar();

function iniciar() {
  Object.keys(MATERIAIS).forEach((id) => $(id).addEventListener('change', () => limparErroGrupo('grupo-materiais')));
  $('quantidade').addEventListener('change', () => limparErro('quantidade'));
  document.querySelectorAll('input[name="entrega"]').forEach((radio) =>
    radio.addEventListener('change', () => limparErroGrupo('grupo-entrega')));

  form.addEventListener('submit', aoCriarSolicitacao);
  carregarLista();
}

// ---------- 1) Consulta ----------

async function carregarLista() {
  mostrarCarregando(lista, 'Carregando suas solicitações...');
  try {
    const solicitacoes = await listarSolicitacoes({ doadorId: USUARIO_DOADOR_ID });
    if (solicitacoes.length === 0) {
      mostrarVazio(lista, 'Você ainda não abriu nenhuma solicitação.');
      return;
    }
    lista.replaceChildren(...solicitacoes.map(criarLinha));
  } catch (erro) {
    if (!(erro instanceof ErroApi)) throw erro;
    mostrarErroNaLista(lista, erro.message, carregarLista);
  }
}

function criarLinha(s) {
  const estado = rotuloDoEstado(s.status);
  const botoes = [];
  let rotulo = estado.rotulo;

  if (s.status === 'pendente' || s.status === 'em_andamento') {
    if (s.status === 'em_andamento') botoes.push({ texto: 'Finalizar', tipo: 'positivo', aoClicar: (b) => executar(b, s.id, 'finalizar') });
    botoes.push({ texto: 'Cancelar', tipo: 'negativo', aoClicar: (b) => executar(b, s.id, 'cancelar') });
  }
  if (s.status === 'pendente' && s.entrega === 'pev') rotulo = 'Aguardando entrega no PEV';

  if (s.status === 'aguardando_confirmacao') {
    if (s.finalizadoPor === 'coletor') {
      botoes.push({ texto: 'Confirmar', tipo: 'positivo', aoClicar: (b) => executar(b, s.id, 'confirmar') });
      rotulo = 'O coletor finalizou';
    } else {
      rotulo = 'Aguardando confirmação do coletor';
    }
  }

  return criarItemSolicitacao({
    titulo: nomeDosMateriais(s.materiais),
    detalhe: `Aberta em ${formatarData(s.criadaEm)} · ${descreverEntrega(s.entrega)}`,
    rotulo,
    classeStatus: estado.classe,
    botoes,
  });
}

// ---------- 3) Atualização (cancelar / finalizar / confirmar) ----------

const MENSAGENS_OK = {
  cancelar: 'Solicitação cancelada.',
  finalizar: 'Solicitação finalizada. Agora o coletor precisa confirmar.',
  confirmar: 'Coleta confirmada. Obrigado por reciclar!',
};

async function executar(botao, id, acao) {
  definirOcupado(botao, true, 'Aguarde...');
  try {
    await atualizarStatus(id, acao, 'doador', USUARIO_DOADOR_ID);
    avisar('sucesso', MENSAGENS_OK[acao]);
  } catch (erro) {
    if (!(erro instanceof ErroApi)) throw erro;
    avisar('erro', erro.message);
  } finally {
    // Recarrega nos dois casos: se deu erro, o estado no servidor pode ter mudado (ex: o coletor
    // acabou de finalizar), e a lista precisa mostrar a verdade.
    await carregarLista();
  }
}

// ---------- 2) Envio ----------

function lerFormulario() {
  return {
    materiais: Object.entries(MATERIAIS).filter(([id]) => $(id).checked).map(([, valor]) => valor),
    quantidade: $('quantidade').value,
    descricao: $('descricao').value.trim(),
    entrega: document.querySelector('input[name="entrega"]:checked')?.value ?? '',
  };
}

function validar(dados) {
  let valido = true;
  if (dados.materiais.length === 0) {
    mostrarErroGrupo('grupo-materiais', 'Selecione pelo menos um tipo de material.');
    valido = false;
  }
  if (!dados.quantidade) {
    mostrarErro('quantidade', 'Informe a quantidade estimada.');
    valido = false;
  }
  if (!dados.entrega) {
    mostrarErroGrupo('grupo-entrega', 'Escolha como prefere entregar.');
    valido = false;
  }
  return valido;
}

async function aoCriarSolicitacao(evento) {
  evento.preventDefault();
  const dados = lerFormulario();
  if (!validar(dados)) return;

  const botao = form.querySelector('button[type="submit"]');
  definirOcupado(botao, true, 'Enviando...');
  try {
    await criarSolicitacao({ ...dados, doadorId: USUARIO_DOADOR_ID });
    form.reset();
    avisar('sucesso', 'Solicitação criada! Ela já aparece em "Minhas solicitações".');
    await carregarLista();
  } catch (erro) {
    if (!(erro instanceof ErroApi)) throw erro;
    // O servidor também valida: se recusar algum campo, mostramos junto do campo certo.
    if (erro.campos.materiais) mostrarErroGrupo('grupo-materiais', erro.campos.materiais);
    if (erro.campos.quantidade) mostrarErro('quantidade', erro.campos.quantidade);
    if (erro.campos.entrega) mostrarErroGrupo('grupo-entrega', erro.campos.entrega);
    avisar('erro', erro.message);
  } finally {
    definirOcupado(botao, false);
  }
}
