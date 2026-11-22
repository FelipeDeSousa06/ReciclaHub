// ReciclaHub — consulta de endereço pelo CEP (API pública ViaCEP)
// Documentação: https://viacep.com.br

import { buscarJson, ErroApi } from './api.js';

// Devolve { rua, bairro, cidade, uf } ou lança ErroApi.
export async function buscarEnderecoPorCep(cep) {
  const digitos = cep.replace(/\D/g, '');
  if (digitos.length !== 8) {
    throw new ErroApi('O CEP deve ter 8 dígitos.', { tipo: 'validacao' });
  }

  const dados = await buscarJson(`https://viacep.com.br/ws/${digitos}/json/`, { tempoLimite: 6000 });

  // Pegadinha da ViaCEP: CEP inexistente NÃO dá erro HTTP, responde 200 com { "erro": true }.
  if (dados.erro) {
    throw new ErroApi('CEP não encontrado. Confira os números ou preencha o endereço manualmente.', { tipo: 'servidor', status: 404 });
  }

  return { rua: dados.logradouro, bairro: dados.bairro, cidade: dados.localidade, uf: dados.uf };
}
