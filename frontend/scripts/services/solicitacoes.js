// ReciclaHub — operações de solicitação de coleta na API

import { requisitar } from './api.js';

// GET /api/solicitacoes?doadorId=1&status=pendente,em_andamento
export function listarSolicitacoes(filtros = {}) {
  const parametros = new URLSearchParams();
  Object.entries(filtros).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== null) parametros.set(chave, valor);
  });
  const consulta = parametros.toString();
  return requisitar(`/solicitacoes${consulta ? `?${consulta}` : ''}`);
}

// POST /api/solicitacoes
export function criarSolicitacao(dados) {
  return requisitar('/solicitacoes', { metodo: 'POST', corpo: dados });
}

// PUT /api/solicitacoes/:id/status   acao: aceitar | receber | finalizar | confirmar | cancelar
export function atualizarStatus(id, acao, papel, usuarioId) {
  return requisitar(`/solicitacoes/${id}/status`, { metodo: 'PUT', corpo: { acao, papel, usuarioId } });
}
