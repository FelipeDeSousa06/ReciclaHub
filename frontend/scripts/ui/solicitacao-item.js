// ReciclaHub — como uma solicitação aparece na lista (usado pelos dois painéis)
// Só desenha: quem decide o que cada botão faz é a página (painel-doador.js / painel-coletor.js).

import { criar } from './estados.js';

const MATERIAIS = {
  plastico: 'Plásticos',
  papel: 'Papéis e papelão',
  metal: 'Metais',
  vidro: 'Vidro',
  eletronico: 'Eletrônicos',
};

const ESTADOS = {
  pendente: { rotulo: 'Pendente', classe: 'status-pendente' },
  em_andamento: { rotulo: 'Em andamento', classe: 'status-andamento' },
  aguardando_confirmacao: { rotulo: 'Aguardando confirmação', classe: 'status-aguardando' },
  concluida: { rotulo: 'Concluída', classe: 'status-concluido' },
  cancelada: { rotulo: 'Cancelada', classe: 'status-cancelado' },
};

const ENTREGAS = { casa: 'Retirada em casa', pev: 'Ponto de Entrega Voluntária' };

export const nomeDosMateriais = (materiais) => materiais.map((m) => MATERIAIS[m] ?? m).join(', ');
export const rotuloDoEstado = (status) => ESTADOS[status] ?? { rotulo: status, classe: 'status-pendente' };
export const descreverEntrega = (entrega) => ENTREGAS[entrega] ?? entrega;
export const formatarData = (iso) => new Date(iso).toLocaleDateString('pt-BR');

// botoes: [{ texto, tipo: 'positivo' | 'negativo' | 'aceitar', aoClicar(botao) }]
export function criarItemSolicitacao({ titulo, detalhe, rotulo, classeStatus, botoes = [] }) {
  const item = criar('div', 'solicitacao-item');

  const info = criar('div', 'solicitacao-info');
  info.append(criar('h3', '', titulo), criar('p', '', detalhe));

  const acoes = criar('div', 'solicitacao-acoes');
  if (rotulo) acoes.append(criar('span', `status-badge ${classeStatus}`, rotulo));
  botoes.forEach(({ texto, tipo, aoClicar }) => {
    const classe = tipo === 'aceitar' ? 'btn-aceitar' : `btn-texto btn-texto-${tipo}`;
    const botao = criar('button', classe, texto);
    botao.type = 'button';
    botao.addEventListener('click', () => aoClicar(botao));
    acoes.append(botao);
  });

  item.append(info, acoes);
  return item;
}
