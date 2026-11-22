// ReciclaHub — operações de usuário na API

import { requisitar } from './api.js';

// POST /api/usuarios
export function cadastrarUsuario(dados) {
  return requisitar('/usuarios', { metodo: 'POST', corpo: dados });
}
