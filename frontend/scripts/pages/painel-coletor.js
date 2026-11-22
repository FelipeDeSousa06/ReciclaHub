// ReciclaHub — painel do coletor (painel-coletor.html)
//
// Três listas, cada uma com seu próprio estado de carregando / erro / vazio:
//   • abertas   → GET /api/solicitacoes?status=pendente&entrega=casa      (botão Aceitar)
//   • em rota   → GET /api/solicitacoes?coletorId=…&status=em_andamento,aguardando_confirmacao
//   • PEV       → GET /api/solicitacoes?status=pendente&entrega=pev       (botão Confirmar recebimento)
// Cada botão dispara um PUT /api/solicitacoes/:id/status e depois recarrega as listas.

import { listarSolicitacoes, atualizarStatus } from '../services/solicitacoes.js';
import { ErroApi } from '../services/api.js';
import { USUARIO_COLETOR_ID } from '../config.js';
import { avisar, definirOcupado, mostrarCarregando, mostrarErroNaLista, mostrarVazio } from '../ui/estados.js';
import {
  criarItemSolicitacao, descreverEntrega, nomeDosMateriais, rotuloDoEstado,
} from '../ui/solicitacao-item.js';

const $ = (id) => document.getElementById(id);

// Cada seção da tela: onde desenhar, o que perguntar à API e como desenhar uma linha.
const SECOES = [
  {
    container: $('lista-abertas'),
    textoCarregando: 'Buscando solicitações próximas...',
    textoVazio: 'Nenhuma solicitação aberta por enquanto. Volte mais tarde.',
    filtros: { status: 'pendente', entrega: 'casa' },
    desenhar: desenharAberta,
  },
  {
    container: $('lista-em-rota'),
    textoCarregando: 'Carregando suas coletas...',
    textoVazio: 'Você não tem coletas em rota. Aceite uma solicitação acima.',
    filtros: { coletorId: USUARIO_COLETOR_ID, status: 'em_andamento,aguardando_confirmacao' },
    desenhar: desenharEmRota,
  },
  {
    container: $('lista-pev'),
    textoCarregando: 'Carregando entregas no PEV...',
    textoVazio: 'Nenhuma entrega aguardando no seu ponto de entrega.',
    filtros: { status: 'pendente', entrega: 'pev' },
    desenhar: desenharPev,
  },
];

carregarTudo();

// Carrega as três listas ao mesmo tempo (Promise.all): uma falhar não derruba as outras,
// porque cada carregarSecao trata o próprio erro.
function carregarTudo() {
  return Promise.all(SECOES.map(carregarSecao));
}

async function carregarSecao(secao) {
  mostrarCarregando(secao.container, secao.textoCarregando);
  try {
    const solicitacoes = await listarSolicitacoes(secao.filtros);
    if (solicitacoes.length === 0) {
      mostrarVazio(secao.container, secao.textoVazio);
      return;
    }
    secao.container.replaceChildren(...solicitacoes.map(secao.desenhar));
  } catch (erro) {
    if (!(erro instanceof ErroApi)) throw erro;
    mostrarErroNaLista(secao.container, erro.message, () => carregarSecao(secao));
  }
}

// ---------- como desenhar cada tipo de linha ----------

function desenharAberta(s) {
  return criarItemSolicitacao({
    titulo: nomeDosMateriais(s.materiais),
    detalhe: `${s.bairro} · a ${s.distanciaKm.toLocaleString('pt-BR')} km de você`,
    botoes: [{ texto: 'Aceitar', tipo: 'aceitar', aoClicar: (b) => executar(b, s.id, 'aceitar') }],
  });
}

function desenharEmRota(s) {
  const estado = rotuloDoEstado(s.status);
  const botoes = [];
  let rotulo = estado.rotulo;

  if (s.status === 'em_andamento') {
    botoes.push({ texto: 'Finalizar', tipo: 'positivo', aoClicar: (b) => executar(b, s.id, 'finalizar') });
    botoes.push({ texto: 'Cancelar', tipo: 'negativo', aoClicar: (b) => executar(b, s.id, 'cancelar') });
  } else if (s.finalizadoPor === 'doador') {
    botoes.push({ texto: 'Confirmar', tipo: 'positivo', aoClicar: (b) => executar(b, s.id, 'confirmar') });
    rotulo = 'O doador finalizou';
  } else {
    rotulo = 'Aguardando confirmação do doador';
  }

  return criarItemSolicitacao({
    titulo: nomeDosMateriais(s.materiais),
    detalhe: `${s.bairro} · ${descreverEntrega(s.entrega)}`,
    rotulo,
    classeStatus: estado.classe,
    botoes,
  });
}

function desenharPev(s) {
  return criarItemSolicitacao({
    titulo: nomeDosMateriais(s.materiais),
    detalhe: 'Solicitado por um doador da região',
    rotulo: 'Aguardando entrega',
    classeStatus: 'status-pendente',
    botoes: [{ texto: 'Confirmar recebimento', tipo: 'positivo', aoClicar: (b) => executar(b, s.id, 'receber') }],
  });
}

// ---------- ações (PUT) ----------

const MENSAGENS_OK = {
  aceitar: 'Solicitação aceita! Ela agora aparece em "Minhas coletas em rota".',
  finalizar: 'Coleta finalizada. Agora o doador precisa confirmar.',
  confirmar: 'Coleta confirmada.',
  cancelar: 'Coleta cancelada. A solicitação voltou para a fila.',
  receber: 'Recebimento confirmado.',
};

async function executar(botao, id, acao) {
  definirOcupado(botao, true, 'Aguarde...');
  try {
    await atualizarStatus(id, acao, 'coletor', USUARIO_COLETOR_ID);
    avisar('sucesso', MENSAGENS_OK[acao]);
  } catch (erro) {
    if (!(erro instanceof ErroApi)) throw erro;
    // Ex: limite de 2 coletas em rota, ou outro coletor aceitou primeiro.
    avisar('erro', erro.message);
  } finally {
    await carregarTudo(); // mostra o estado real do servidor, tenha dado certo ou não
  }
}
