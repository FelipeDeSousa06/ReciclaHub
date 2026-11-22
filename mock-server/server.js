// Servidor simulado do ReciclaHub (mock server)
//
// Faz duas coisas:
//   1. Serve os arquivos do site (HTML, CSS, JS) a partir da pasta raiz do projeto.
//   2. Responde a uma API REST de mentira em /api, com dados guardados em memória
//      (começam iguais ao db.json e voltam ao normal sempre que o servidor reinicia).
//
// Uso:   node mock-server/server.js      (ou: npm start)     →  http://localhost:3000
// Não tem dependências: só módulos que já vêm com o Node.
//
// As rotas seguem o desenho da proposta do projeto, para que o futuro back-end em Java
// possa substituir este arquivo sem mudar o front-end.
//
// Truques para demonstrar estados de erro e de carregamento (basta acrescentar na URL da página):
//   ?simular=erro   →  toda chamada à API responde 500
//   ?simular=lento  →  toda chamada à API demora 4 segundos

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA = process.env.PORT || 3000;
const RAIZ_DO_SITE = path.resolve(__dirname, '..', 'frontend');

const LIMITE_EM_ROTA = 2;
const MATERIAIS = ['plastico', 'papel', 'metal', 'vidro', 'eletronico'];
const QUANTIDADES = ['pequena', 'media', 'grande'];
const ENTREGAS = ['casa', 'pev'];
const PERFIS = ['doador', 'coletor'];

const db = JSON.parse(fs.readFileSync(path.join(__dirname, 'db.json'), 'utf8'));

const proximoId = (lista) => lista.reduce((maior, item) => Math.max(maior, item.id), 0) + 1;
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

class ErroHttp extends Error {
  constructor(status, mensagem, campos = {}) {
    super(mensagem);
    this.status = status;
    this.campos = campos;
  }
}

function exigir(condicao, mensagem, status = 409) {
  if (!condicao) throw new ErroHttp(status, mensagem);
}

// ---------- Regras de negócio (simuladas) ----------

// GET /api/solicitacoes?doadorId=&coletorId=&status=a,b&entrega=
function listarSolicitacoes(url) {
  const filtros = url.searchParams;
  let lista = db.solicitacoes.slice();

  if (filtros.get('doadorId')) lista = lista.filter((s) => s.doadorId === Number(filtros.get('doadorId')));
  if (filtros.get('coletorId')) lista = lista.filter((s) => s.coletorId === Number(filtros.get('coletorId')));
  if (filtros.get('entrega')) lista = lista.filter((s) => s.entrega === filtros.get('entrega'));
  if (filtros.get('status')) {
    const permitidos = filtros.get('status').split(',');
    lista = lista.filter((s) => permitidos.includes(s.status));
  }
  return lista.sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
}

// POST /api/solicitacoes
function criarSolicitacao(corpo) {
  const campos = {};
  const materiais = Array.isArray(corpo.materiais) ? corpo.materiais : [];

  if (materiais.length === 0 || !materiais.every((m) => MATERIAIS.includes(m))) {
    campos.materiais = 'Selecione ao menos um tipo de material.';
  }
  if (!QUANTIDADES.includes(corpo.quantidade)) campos.quantidade = 'Informe a quantidade estimada.';
  if (!ENTREGAS.includes(corpo.entrega)) campos.entrega = 'Escolha como prefere entregar.';
  if (!db.usuarios.some((u) => u.id === corpo.doadorId)) campos.doadorId = 'Usuário não encontrado.';

  if (Object.keys(campos).length > 0) {
    throw new ErroHttp(400, 'Não foi possível criar a solicitação. Revise os campos.', campos);
  }

  const nova = {
    id: proximoId(db.solicitacoes),
    doadorId: corpo.doadorId,
    coletorId: null,
    materiais,
    quantidade: corpo.quantidade,
    descricao: String(corpo.descricao ?? '').slice(0, 300),
    entrega: corpo.entrega,
    status: 'pendente',
    finalizadoPor: null,
    // Endereço e distância são simulados: a geolocalização de verdade (PostGIS) vem com o back-end.
    bairro: 'Setor Bueno',
    distanciaKm: Math.round((0.5 + Math.random() * 4.5) * 10) / 10,
    criadaEm: new Date().toISOString().slice(0, 19),
  };
  db.solicitacoes.push(nova);
  return nova;
}

// PUT /api/solicitacoes/:id/status   corpo: { acao, papel, usuarioId }
//
//   aceitar    (coletor)  pendente → em_andamento            (limite de 2 coletas em rota)
//   receber    (coletor)  pendente de PEV → concluida
//   finalizar  (ambos)    em_andamento → aguardando_confirmacao
//   confirmar  (ambos)    aguardando_confirmacao → concluida  (só quem NÃO finalizou)
//   cancelar   (doador)   pendente/em_andamento → cancelada
//   cancelar   (coletor)  em_andamento → pendente             (a solicitação volta para a fila)
function atualizarStatus(id, corpo) {
  const solicitacao = db.solicitacoes.find((s) => s.id === id);
  exigir(solicitacao, 'Solicitação não encontrada.', 404);

  const { acao, papel, usuarioId } = corpo;
  exigir(PERFIS.includes(papel), 'Informe o papel (doador ou coletor).', 400);
  exigir(Number.isInteger(usuarioId), 'Informe o usuário.', 400);

  const participa = papel === 'doador' ? solicitacao.doadorId === usuarioId : solicitacao.coletorId === usuarioId;

  switch (acao) {
    case 'aceitar': {
      exigir(papel === 'coletor', 'Só coletores podem aceitar solicitações.', 403);
      exigir(solicitacao.status === 'pendente' && solicitacao.entrega === 'casa', 'Esta solicitação não está mais disponível.');
      const emRota = db.solicitacoes.filter((s) => s.coletorId === usuarioId && s.status === 'em_andamento').length;
      exigir(emRota < LIMITE_EM_ROTA, `Você já tem ${LIMITE_EM_ROTA} coletas em rota. Finalize ou cancele uma antes de aceitar outra.`);
      solicitacao.status = 'em_andamento';
      solicitacao.coletorId = usuarioId;
      break;
    }
    case 'receber': {
      exigir(papel === 'coletor', 'Só coletores podem confirmar o recebimento.', 403);
      exigir(solicitacao.status === 'pendente' && solicitacao.entrega === 'pev', 'Esta entrega não está aguardando recebimento.');
      solicitacao.status = 'concluida';
      solicitacao.coletorId = usuarioId;
      solicitacao.finalizadoPor = 'coletor';
      break;
    }
    case 'finalizar': {
      exigir(participa, 'Você não participa desta solicitação.', 403);
      exigir(solicitacao.status === 'em_andamento', 'Só é possível finalizar uma coleta em andamento.');
      solicitacao.status = 'aguardando_confirmacao';
      solicitacao.finalizadoPor = papel;
      break;
    }
    case 'confirmar': {
      exigir(participa, 'Você não participa desta solicitação.', 403);
      exigir(solicitacao.status === 'aguardando_confirmacao', 'Esta solicitação não está aguardando confirmação.');
      exigir(solicitacao.finalizadoPor !== papel, 'Você já finalizou. Aguarde a confirmação da outra parte.');
      solicitacao.status = 'concluida';
      break;
    }
    case 'cancelar': {
      exigir(participa, 'Você não participa desta solicitação.', 403);
      if (papel === 'doador') {
        exigir(['pendente', 'em_andamento'].includes(solicitacao.status), 'Esta solicitação não pode mais ser cancelada.');
        solicitacao.status = 'cancelada';
      } else {
        exigir(solicitacao.status === 'em_andamento', 'Só é possível cancelar uma coleta em andamento.');
        solicitacao.status = 'pendente';
        solicitacao.coletorId = null;
      }
      break;
    }
    default:
      throw new ErroHttp(400, 'Ação desconhecida.');
  }
  return solicitacao;
}

// POST /api/usuarios
function criarUsuario(corpo) {
  const campos = {};
  const email = String(corpo.email ?? '').trim();

  if (!String(corpo.nome ?? '').trim()) campos.nome = 'Informe o nome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) campos.email = 'Informe um e-mail válido.';
  if (String(corpo.senha ?? '').length < 6) campos.senha = 'A senha precisa ter pelo menos 6 caracteres.';
  if (String(corpo.documento ?? '').replace(/\D/g, '').length < 11) campos.documento = 'CPF/CNPJ incompleto.';
  if (!Array.isArray(corpo.perfis) || corpo.perfis.length === 0 || !corpo.perfis.every((p) => PERFIS.includes(p))) {
    campos.perfis = 'Selecione ao menos um perfil.';
  }

  if (Object.keys(campos).length > 0) {
    throw new ErroHttp(400, 'O servidor recusou o cadastro. Revise os campos.', campos);
  }
  if (db.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    throw new ErroHttp(409, 'Já existe uma conta com este e-mail.', { email: 'Este e-mail já está cadastrado.' });
  }

  // A senha chega aqui só para validar: não é guardada nem devolvida.
  const novo = { id: proximoId(db.usuarios), nome: String(corpo.nome).trim(), email, perfis: corpo.perfis };
  db.usuarios.push(novo);
  return novo;
}

// ---------- Plumbing HTTP ----------

function enviarJson(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

function lerCorpoJson(req) {
  return new Promise((resolver, rejeitar) => {
    let texto = '';
    req.on('data', (pedaco) => {
      texto += pedaco;
      if (texto.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      if (!texto) return resolver({});
      try {
        resolver(JSON.parse(texto));
      } catch {
        rejeitar(new ErroHttp(400, 'O corpo da requisição não é um JSON válido.'));
      }
    });
    req.on('error', rejeitar);
  });
}

async function tratarApi(req, res, url) {
  const simular = url.searchParams.get('simular');
  await esperar(simular === 'lento' ? 4000 : 400 + Math.random() * 500); // latência de rede simulada

  try {
    if (simular === 'erro') throw new ErroHttp(500, 'Falha simulada no servidor (parâmetro ?simular=erro).');

    const [recurso, id, subrecurso] = url.pathname.replace(/^\/api\/?/, '').split('/');
    const metodo = req.method;

    if (recurso === 'solicitacoes' && !id && metodo === 'GET') {
      return enviarJson(res, 200, listarSolicitacoes(url));
    }
    if (recurso === 'solicitacoes' && !id && metodo === 'POST') {
      return enviarJson(res, 201, criarSolicitacao(await lerCorpoJson(req)));
    }
    if (recurso === 'solicitacoes' && id && subrecurso === 'status' && metodo === 'PUT') {
      return enviarJson(res, 200, atualizarStatus(Number(id), await lerCorpoJson(req)));
    }
    if (recurso === 'usuarios' && !id && metodo === 'POST') {
      return enviarJson(res, 201, criarUsuario(await lerCorpoJson(req)));
    }
    throw new ErroHttp(404, 'Rota da API não encontrada.');
  } catch (erro) {
    if (erro instanceof ErroHttp) return enviarJson(res, erro.status, { erro: erro.message, campos: erro.campos });
    console.error(erro);
    return enviarJson(res, 500, { erro: 'Erro interno do servidor simulado.' });
  }
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function servirArquivo(req, res, url) {
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Método não permitido');
  }

  let caminho;
  try {
    caminho = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Requisição inválida');
  }
  if (caminho.endsWith('/')) caminho += 'index.html';

  const arquivo = path.join(RAIZ_DO_SITE, caminho);
  const relativo = path.relative(RAIZ_DO_SITE, arquivo);
  const proibido = relativo.startsWith('..') || path.isAbsolute(relativo) || /^(\.git|mock-server|node_modules)([\\/]|$)/.test(relativo);

  if (proibido) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Arquivo não encontrado');
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Arquivo não encontrado');
    }
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(arquivo)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store', // evita o problema de ver CSS/JS antigo em cache durante o desenvolvimento
    });
    res.end(conteudo);
  });
}

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return tratarApi(req, res, url);
  return servirArquivo(req, res, url);
});

servidor.listen(PORTA, () => {
  console.log('ReciclaHub — servidor simulado no ar');
  console.log(`  Site:  http://localhost:${PORTA}`);
  console.log(`  API:   http://localhost:${PORTA}/api/solicitacoes`);
  console.log('  Para parar: Ctrl+C');
});
