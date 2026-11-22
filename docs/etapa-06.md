# Etapa 06 — API REST

A API foi implementada em **Java 21 + Spring Boot 3.3.5 (Gradle Kotlin DSL)**, na pasta `backend/`. Ela serve a API em `/api` e também o front-end (pasta `frontend/`) na mesma porta. Os dados ficam **em memória**, carregados de `backend/src/main/resources/seed.json`, e voltam ao estado inicial quando a aplicação reinicia. O PostgreSQL entra numa etapa futura.

## Estrutura do código

```
backend/src/main/java/br/com/reciclahub/
├── controller/   rotas HTTP (SolicitacaoController, UsuarioController)
├── service/      regras de negócio (limite de 2 coletas, mudanças de status)
├── repository/   armazenamento em memória
├── model/        Solicitacao, Usuario
├── dto/          corpos das requisições, com Bean Validation, e ErroResposta
└── exception/    ErroHttp + TratadorDeErros (@RestControllerAdvice)
```

## Como executar

Precisa de JDK 21. Pela pasta `backend/`:

```bash
.\gradlew bootRun        # Windows (PowerShell)
./gradlew bootRun         # Linux / macOS
```

Ou pelo IntelliJ, com o botão de Run em `ReciclaHubApplication`. A API fica em **http://localhost:3000/api** e o site em http://localhost:3000. Se a pasta `frontend/` não for encontrada, defina o *Working directory* da configuração de execução como a raiz do projeto.

## Recurso principal: `solicitacoes`

| Operação | Método e rota | Sucesso | Erros |
|---|---|---|---|
| Consultar | `GET /api/solicitacoes` (filtros: `doadorId`, `coletorId`, `status=a,b`, `entrega`) | 200 + lista | — |
| Consulta individual | `GET /api/solicitacoes/:id` | 200 | 400 id inválido, 404 |
| Criar | `POST /api/solicitacoes` | 201 + objeto criado | 400 campos inválidos |
| Alterar | `PUT /api/solicitacoes/:id` | 200 + objeto | 400, 404, 409 (não está pendente) |
| Alterar status | `PUT /api/solicitacoes/:id/status` (`acao`: aceitar, receber, finalizar, confirmar, cancelar) | 200 | 400, 404, 409 (regra de negócio) |
| Excluir | `DELETE /api/solicitacoes/:id` | 204 sem corpo | 400, 404, 409 (não está pendente) |

Também existe `POST /api/usuarios` (201; 400 com campos inválidos; 409 e-mail repetido).

Todas as entradas são validadas com Bean Validation nos DTOs (`@NotNull`, `@NotEmpty`, `@Pattern`, `@Size`, `@Email`). Um JSON malformado também responde 400.

**Formato dos erros** (sempre o mesmo, em qualquer rota):
```json
{ "erro": "Mensagem legível", "campos": { "quantidade": "Informe a quantidade estimada." } }
```
`campos` vem vazio quando o erro não é de um campo específico. Um único `@RestControllerAdvice` (`TratadorDeErros`) garante esse formato para qualquer erro.

**Códigos usados:** 200, 201, 204, 400 (entrada inválida), 403 (usuário não participa da solicitação), 404 (não existe), 409 (conflito com o estado atual), 500 (falha do servidor).

**Valores aceitos:** `materiais` (lista com `plastico`, `papel`, `metal`, `vidro`, `eletronico`), `quantidade` (`pequena`, `media`, `grande`), `entrega` (`casa`, `pev`).

## Exemplos (curl)

```bash
# Consultar
curl "http://localhost:3000/api/solicitacoes?doadorId=1&status=pendente"

# Consulta individual
curl http://localhost:3000/api/solicitacoes/1

# Criar
curl -X POST http://localhost:3000/api/solicitacoes -H "Content-Type: application/json" \
  -d '{"doadorId":1,"materiais":["vidro"],"quantidade":"pequena","entrega":"pev"}'

# Alterar
curl -X PUT http://localhost:3000/api/solicitacoes/10 -H "Content-Type: application/json" \
  -d '{"materiais":["metal"],"quantidade":"media","descricao":"editado","entrega":"casa"}'

# Excluir
curl -X DELETE http://localhost:3000/api/solicitacoes/10
```

## Exemplos de resposta

`POST` → **201**
```json
{ "id": 10, "doadorId": 1, "coletorId": null, "materiais": ["vidro"], "quantidade": "pequena",
  "descricao": "", "entrega": "pev", "status": "pendente", "finalizadoPor": null,
  "bairro": "Setor Bueno", "distanciaKm": 2.4, "criadaEm": "2026-11-22T18:10:30" }
```

`PUT` com dados inválidos → **400**
```json
{ "erro": "Revise os campos informados.",
  "campos": { "materiais": "Selecione ao menos um tipo de material.",
              "quantidade": "Informe a quantidade estimada.",
              "entrega": "Escolha como prefere entregar." } }
```

`GET /api/solicitacoes/999` → **404**
```json
{ "erro": "Solicitação não encontrada.", "campos": {} }
```

`DELETE` de solicitação em andamento → **409**
```json
{ "erro": "Só é possível excluir uma solicitação pendente.", "campos": {} }
```

## Coleção Postman / Insomnia

Importe `docs/postman/reciclahub.postman_collection.json` (a variável `base` já aponta para `http://localhost:3000`). O Insomnia também importa esse formato.
