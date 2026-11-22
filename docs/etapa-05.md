# Etapa 05 — Modularização e Comunicação Assíncrona

## Como rodar

```bash
npm start            # ou: node mock-server/server.js
# abrir http://localhost:3000
```

Precisa do Node 18+ e **não tem dependências**. O site **precisa ser aberto por `http://localhost:3000`**, não por `file://`: módulos ES (`<script type="module">`) e `fetch` não funcionam abrindo o HTML direto. O mesmo servidor entrega as páginas e a API simulada (`/api`). Os dados ficam na memória e voltam ao estado de `mock-server/db.json` quando o servidor reinicia.

## Estrutura de módulos

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `frontend/scripts/services/` | `api.js`, `viacep.js`, `usuarios.js`, `solicitacoes.js` | **Única camada que usa `fetch`.** Devolve dados ou lança `ErroApi`. |
| `frontend/scripts/ui/` | `estados.js`, `erros-formulario.js`, `condicional.js`, `solicitacao-item.js` | Mexe no DOM (spinner, erro, avisos, cards). Não conhece a API. |
| `frontend/scripts/pages/` | `comum.js`, `cadastro.js`, `painel-doador.js`, `painel-coletor.js` | Um ponto de entrada por página: junta services + ui. |
| `frontend/scripts/config.js` | | Constantes (usuários de teste, limite de coletas). |
| `mock-server/` | `server.js`, `db.json` | Servidor simulado (REST + latência artificial). |

Fluxo: `pages → services → fetch` e `pages → ui`. Nenhum arquivo concentra toda a lógica.

## Comunicação assíncrona

- `fetch` com `async/await` e `try/catch/finally`.
- `buscarJson` usa `AbortController` com **tempo limite** (a requisição é cancelada se demorar demais).
- `ErroApi` classifica a falha em `rede`, `timeout` ou `servidor`, cada uma com mensagem amigável.
- Conteúdo vindo do servidor entra na tela com `textContent`, nunca `innerHTML` (evita XSS).
- No painel do coletor as três listas carregam em paralelo (`Promise.all`); cada uma trata o próprio erro.

## Demonstração

| Item | Onde ver | Evidência |
|---|---|---|
| **Consulta** | CEP no cadastro (API pública ViaCEP); listas dos painéis (`GET /api/solicitacoes`) | `11-coletor-listas.png` |
| **Envio ao servidor** | Cadastro (`POST /api/usuarios`); nova solicitação (`POST /api/solicitacoes`); aceitar/finalizar/cancelar/confirmar (`PUT /api/solicitacoes/:id/status`) | `09-doador-sucesso.png` |
| **Sucesso** | Aviso verde, formulário limpo e lista atualizada | `09-doador-sucesso.png` |
| **Erro** | Mensagem de erro com botão "Tentar novamente"; erros de campo vindos do servidor (400/409); regra de negócio (limite de 2 coletas) | `10-doador-erro.png`, `12-coletor-limite.png`, `13-cadastro-cep-erro.png` |
| **Carregando** | Spinner nas listas, botões desabilitados com "Enviando...", "Buscando CEP..." | `08-doador-carregando.png` |

## Requisitos da etapa

| Requisito | Atendido em |
|---|---|
| Código dividido em módulos | `import/export` em `frontend/scripts/services|ui|pages` |
| Sem arquivo único com toda a lógica | 4 páginas, cada uma com seu módulo |
| Fetch | `services/api.js` |
| Promises / async-await | todos os services e pages |
| Estados de carregamento | `ui/estados.js` (`mostrarCarregando`, `definirOcupado`) |
| Tratamento de erro de comunicação | `ErroApi` + `mostrarErroNaLista` + `avisar` |
| Dados externos ou serviço simulado | ViaCEP (externo) + `mock-server` |

## Como foi testado

Testes automatizados no Chromium (Playwright) cobriram: loading, lista, validação, POST, PUT (cancelar), erro 500 (`?simular=erro`), erro de rede (requisição abortada), três listas do coletor, limite de 2 coletas e o CEP (sucesso, inexistente, serviço fora do ar).

**Limitação honesta:** o ambiente de teste não tinha acesso à internet, então a **ViaCEP real não foi chamada**; nos testes ela foi simulada com as mesmas respostas (inclusive `{"erro": true}` com status 200 para CEP inexistente). Teste o CEP real no seu computador.
