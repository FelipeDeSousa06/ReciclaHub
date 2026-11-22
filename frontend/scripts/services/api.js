// ReciclaHub — camada de comunicação (a única que conhece o fetch)
//
// Nenhuma página chama fetch() direto: todas passam por aqui. Assim o tratamento de
// timeout, de erro de rede e de resposta inválida fica escrito uma vez só.

const URL_BASE_API = '/api';
const TEMPO_LIMITE_PADRAO_MS = 8000;

// Erro com informações úteis para a interface mostrar ao usuário.
//   tipo: 'rede' (sem conexão) | 'timeout' (demorou demais) | 'servidor' (respondeu com erro)
export class ErroApi extends Error {
  constructor(mensagem, { tipo = 'servidor', status = 0, campos = {} } = {}) {
    super(mensagem);
    this.name = 'ErroApi';
    this.tipo = tipo;
    this.status = status;
    this.campos = campos; // erros por campo devolvidos pelo servidor, ex: { email: '...' }
  }
}

// fetch com limite de tempo. Se estourar, o AbortController cancela a requisição.
export async function buscarJson(url, { metodo = 'GET', corpo, tempoLimite = TEMPO_LIMITE_PADRAO_MS } = {}) {
  const controlador = new AbortController();
  const cronometro = setTimeout(() => controlador.abort(), tempoLimite);

  let resposta;
  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: controlador.signal,
    });
  } catch (erro) {
    if (erro.name === 'AbortError') {
      throw new ErroApi('O servidor demorou demais para responder. Tente novamente.', { tipo: 'timeout' });
    }
    throw new ErroApi('Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.', { tipo: 'rede' });
  } finally {
    clearTimeout(cronometro);
  }

  // Nem toda resposta de erro traz JSON (ex: página de erro de um proxy), por isso o catch.
  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new ErroApi(dados?.erro ?? `O servidor respondeu com erro ${resposta.status}.`, {
      tipo: 'servidor',
      status: resposta.status,
      campos: dados?.campos ?? {},
    });
  }
  return dados;
}

// Chamada à nossa API. Repassa ?simular=erro|lento da URL da página (truque de demonstração).
export function requisitar(caminho, opcoes = {}) {
  const url = new URL(URL_BASE_API + caminho, window.location.origin);
  const simular = new URLSearchParams(window.location.search).get('simular');
  if (simular) url.searchParams.set('simular', simular);
  return buscarJson(url, opcoes);
}
