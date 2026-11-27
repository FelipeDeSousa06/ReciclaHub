# Etapa 07 — Persistência e CRUD com banco de dados

A API (Spring Boot, pasta `backend/`) deixou de guardar os dados em memória e passou a usar um **banco PostgreSQL**, por meio de **Spring Data JPA (Hibernate)**. Os dados sobrevivem a reinicializações da aplicação.

## Por que PostgreSQL (relacional)

- O domínio é **naturalmente relacional**: um usuário abre várias solicitações como doador e aceita várias como coletor; cada solicitação tem vários materiais. São relacionamentos com chaves estrangeiras e integridade que o banco garante sozinho.
- Há **regras de integridade** importantes (e-mail único, status e quantidade com valores fixos). Num banco relacional elas viram `UNIQUE`, `CHECK` e `FOREIGN KEY`, e valem mesmo que a aplicação tenha um bug.
- Os planos do projeto incluem **mapa e proximidade** (PostGIS). O PostGIS é uma extensão do PostgreSQL, então não será preciso trocar de banco depois.
- Um banco NoSQL (documentos) exigiria duplicar dados de usuários dentro das solicitações e perderia a verificação de integridade.

## Modelo do banco

```mermaid
erDiagram
    USUARIOS ||--o{ USUARIO_PERFIS : "tem"
    USUARIOS ||--o{ SOLICITACOES : "abre (doador_id)"
    USUARIOS |o--o{ SOLICITACOES : "aceita (coletor_id)"
    SOLICITACOES ||--|{ SOLICITACAO_MATERIAIS : "contém"

    USUARIOS {
        bigint id PK
        varchar nome
        varchar email UK
    }
    USUARIO_PERFIS {
        bigint usuario_id PK,FK
        varchar perfil PK "doador | coletor"
    }
    SOLICITACOES {
        bigint id PK
        bigint doador_id FK
        bigint coletor_id FK "nulo enquanto pendente"
        varchar quantidade "pequena | media | grande"
        varchar descricao
        varchar entrega "casa | pev"
        varchar status
        varchar finalizado_por "doador | coletor"
        varchar bairro
        double distancia_km
        timestamp criada_em
    }
    SOLICITACAO_MATERIAIS {
        bigint solicitacao_id FK
        varchar material
    }
```

O script SQL completo está em `docs/banco/reciclahub-schema.sql`.

## Entidades

| Entidade (classe) | Tabela | O que representa |
|---|---|---|
| `Usuario` | `usuarios` | Pessoa cadastrada. Nome e e-mail (único). |
| `Solicitacao` | `solicitacoes` | Pedido de coleta aberto por um doador e, depois, aceito por um coletor. Guarda quantidade, descrição, tipo de entrega, status, bairro e distância. |

Tabelas auxiliares (coleções de valores simples, mapeadas com `@ElementCollection`):
- `usuario_perfis`: os perfis do usuário (doador e/ou coletor).
- `solicitacao_materiais`: os materiais da solicitação (plástico, papel, metal, vidro, eletrônico).

## Relacionamentos

- **Usuário (doador) 1 — N Solicitações:** `solicitacoes.doador_id`, obrigatório.
- **Usuário (coletor) 1 — N Solicitações:** `solicitacoes.coletor_id`, opcional (nulo enquanto a solicitação está pendente ou depois que o coletor a cancela).
- **Solicitação 1 — N Materiais** e **Usuário 1 — N Perfis**, com `ON DELETE CASCADE`.

As chaves estrangeiras impedem, por exemplo, criar uma solicitação para um doador que não existe.

## Como o código evita acoplamento entre a API e o banco

```
controller  →  service  →  repository (JPA)  →  PostgreSQL
   (HTTP)    (regras)     (acesso a dados)
```

- O **controller** só conhece o `service` e os DTOs. Não conhece SQL nem JPA.
- O **service** concentra as regras (limite de 2 coletas, quem pode finalizar etc.) e usa os **repositórios** (`SolicitacaoRepository`, `UsuarioRepository`) como única porta de entrada para o banco.
- As **entidades** nunca vão direto para o JSON. A API responde com DTOs (`SolicitacaoResponse`, `UsuarioResponse`), então o formato que o front-end usa (`doadorId`, `coletorId`) não depende de como as tabelas são mapeadas.
- A conexão (URL, usuário, senha) fica em `application.properties` e pode ser trocada por variáveis de ambiente, sem alterar código.

## Validações e tratamento de erros

| Situação | Onde | Resposta |
|---|---|---|
| Campos inválidos (material, quantidade, entrega, e-mail, senha...) | Bean Validation nos DTOs | 400 com `campos` |
| E-mail já cadastrado | `UsuarioService` + `UNIQUE` no banco | 409 |
| Solicitação/usuário inexistente | Services | 404 (ou 400 quando é o `doadorId` do corpo) |
| Violação de integridade que escapou das checagens | `DataIntegrityViolationException` | 409 |
| Banco fora do ar ou erro de acesso | `DataAccessException` | 503 "Não foi possível acessar o banco de dados..." (o detalhe técnico vai só para o log) |

Todas no formato `{ "erro": "...", "campos": {} }`. As operações de escrita rodam dentro de transação (`@Transactional`): se algo falha no meio, nada é gravado pela metade.

## Como criar e configurar o banco

1. Instale o PostgreSQL 14 ou mais novo e guarde a senha do usuário `postgres`.
2. Crie o banco, por exemplo pelo terminal:
   ```bash
   psql -U postgres -c "CREATE DATABASE reciclahub;"
   ```
3. **Tabelas:** duas formas, escolha uma.
   - Deixe a aplicação criar sozinha. Com `spring.jpa.hibernate.ddl-auto=update`, na primeira execução ela cria as tabelas e carrega alguns dados de exemplo (`seed.json`). Não precisa de mais nada.
   - Ou rode o script manualmente: `psql -U postgres -d reciclahub -f docs/banco/reciclahub-schema.sql`.
4. Confirme usuário e senha em `backend/src/main/resources/application.properties` (padrão `postgres` / `postgres`) ou defina variáveis de ambiente:
   ```powershell
   $env:DB_URL="jdbc:postgresql://localhost:5432/reciclahub"; $env:DB_USER="postgres"; $env:DB_PASSWORD="sua_senha"
   ```
5. Rode a API: `.\gradlew bootRun` (pasta `backend/`).

## Exemplos de operações CRUD

Com a API rodando em http://localhost:3000 (a coleção do Postman em `docs/postman/` tem todas estas requisições):

```bash
# CREATE
curl -X POST http://localhost:3000/api/solicitacoes -H "Content-Type: application/json" \
  -d '{"doadorId":1,"materiais":["vidro","metal"],"quantidade":"pequena","entrega":"pev"}'

# READ (lista com filtros, e uma só)
curl "http://localhost:3000/api/solicitacoes?doadorId=1&status=pendente"
curl http://localhost:3000/api/solicitacoes/1

# UPDATE (só enquanto pendente)
curl -X PUT http://localhost:3000/api/solicitacoes/1 -H "Content-Type: application/json" \
  -d '{"materiais":["metal"],"quantidade":"media","descricao":"editado","entrega":"casa"}'

# UPDATE de status (coletor aceita)
curl -X PUT http://localhost:3000/api/solicitacoes/1/status -H "Content-Type: application/json" \
  -d '{"acao":"aceitar","papel":"coletor","usuarioId":2}'

# DELETE (só enquanto pendente)
curl -X DELETE http://localhost:3000/api/solicitacoes/1

# Usuários
curl -X POST http://localhost:3000/api/usuarios -H "Content-Type: application/json" \
  -d '{"nome":"Carlos","email":"carlos@email.com","senha":"123456","documento":"12345678901","perfis":["doador"]}'
curl http://localhost:3000/api/usuarios
```

Como conferir direto no banco (`psql -U postgres -d reciclahub`):

```sql
SELECT s.id, u.nome AS doador, c.nome AS coletor, s.status
FROM solicitacoes s
JOIN usuarios u ON u.id = s.doador_id
LEFT JOIN usuarios c ON c.id = s.coletor_id;
```

**Teste de persistência:** crie uma solicitação, pare a aplicação, rode de novo e consulte `GET /api/solicitacoes`: ela continua lá.

## Estado da verificação (leia antes de entregar)

- O **script `reciclahub-schema.sql` foi executado em um PostgreSQL 16** e verificado: criação das tabelas, inserção, join entre as tabelas, atualização, exclusão com cascata e as três recusas esperadas (e-mail duplicado, doador inexistente, quantidade inválida).
- O **código Java da persistência (JPA) foi escrito, mas não foi compilado nem executado** por quem o gerou: o ambiente de desenvolvimento não consegue baixar as dependências do Gradle. É preciso você rodar no seu IntelliJ, testar as requisições do Postman e conferir o teste de persistência acima. Se aparecer erro, é só enviar a mensagem para ajustar.
- A senha do cadastro continua sendo validada e descartada (não é salva). Guardar senha com hash faz parte da etapa de autenticação.
- `ddl-auto=update` é prático para o projeto acadêmico. Em produção o recomendado é `validate` com migrações (Flyway).
- `bairro` e `distanciaKm` seguem simulados até o PostGIS.
