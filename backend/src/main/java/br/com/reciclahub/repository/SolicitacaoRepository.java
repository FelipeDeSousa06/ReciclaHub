package br.com.reciclahub.repository;

import br.com.reciclahub.model.Solicitacao;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Acesso às tabelas "solicitacoes" e "solicitacao_materiais" com SQL escrito à mão. */
@Repository
public class SolicitacaoRepository {

    private static final String SELECT = """
            SELECT s.id, s.doador_id, s.coletor_id, s.quantidade, s.descricao, s.entrega, s.status,
                   s.finalizado_por, s.bairro, s.distancia_km, s.criada_em,
                   COALESCE(array_agg(m.material ORDER BY m.material) FILTER (WHERE m.material IS NOT NULL), '{}') AS materiais
              FROM solicitacoes s
              LEFT JOIN solicitacao_materiais m ON m.solicitacao_id = s.id
            """;

    private final JdbcClient jdbc;

    public SolicitacaoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static Solicitacao mapear(ResultSet rs, int linha) throws SQLException {
        return new Solicitacao(
                rs.getLong("id"),
                rs.getLong("doador_id"),
                rs.getObject("coletor_id", Long.class),
                UsuarioRepository.lerLista(rs.getArray("materiais")),
                rs.getString("quantidade"),
                rs.getString("descricao"),
                rs.getString("entrega"),
                rs.getString("status"),
                rs.getString("finalizado_por"),
                rs.getString("bairro"),
                rs.getDouble("distancia_km"),
                rs.getTimestamp("criada_em").toLocalDateTime());
    }

    /** Filtros opcionais: o que vier null não entra no WHERE. Só fragmentos fixos são concatenados; valores vão como parâmetros. */
    public List<Solicitacao> listar(Long doadorId, Long coletorId, List<String> status, String entrega) {
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        Map<String, Object> params = new HashMap<>();
        if (doadorId != null) { where.append(" AND s.doador_id = :doadorId"); params.put("doadorId", doadorId); }
        if (coletorId != null) { where.append(" AND s.coletor_id = :coletorId"); params.put("coletorId", coletorId); }
        if (entrega != null) { where.append(" AND s.entrega = :entrega"); params.put("entrega", entrega); }
        if (status != null) { where.append(" AND s.status IN (:status)"); params.put("status", status); }

        return jdbc.sql(SELECT + where + " GROUP BY s.id ORDER BY s.criada_em DESC, s.id DESC")
                .params(params).query(SolicitacaoRepository::mapear).list();
    }

    public Optional<Solicitacao> buscarPorId(Long id) {
        return jdbc.sql(SELECT + " WHERE s.id = :id GROUP BY s.id")
                .param("id", id).query(SolicitacaoRepository::mapear).optional();
    }

    public long contarPorColetorEStatus(Long coletorId, String status) {
        return jdbc.sql("SELECT COUNT(*) FROM solicitacoes WHERE coletor_id = :coletorId AND status = :status")
                .param("coletorId", coletorId).param("status", status).query(Long.class).single();
    }

    /** Insere a solicitação e seus materiais (rodar dentro de uma transação). Devolve o id gerado. */
    public Long inserir(Solicitacao s) {
        Long id = jdbc.sql("""
                        INSERT INTO solicitacoes (doador_id, coletor_id, quantidade, descricao, entrega, status,
                                                  finalizado_por, bairro, distancia_km, criada_em)
                        VALUES (:doadorId, :coletorId, :quantidade, :descricao, :entrega, :status,
                                :finalizadoPor, :bairro, :distanciaKm, :criadaEm)
                        RETURNING id
                        """)
                .param("doadorId", s.doadorId())
                .param("coletorId", s.coletorId(), Types.BIGINT)
                .param("quantidade", s.quantidade())
                .param("descricao", s.descricao())
                .param("entrega", s.entrega())
                .param("status", s.status())
                .param("finalizadoPor", s.finalizadoPor(), Types.VARCHAR)
                .param("bairro", s.bairro())
                .param("distanciaKm", s.distanciaKm())
                .param("criadaEm", Timestamp.valueOf(s.criadaEm()))
                .query(Long.class).single();
        inserirMateriais(id, s.materiais());
        return id;
    }

    /** Troca os dados editáveis e a lista de materiais (rodar dentro de uma transação). */
    public void atualizarDados(Long id, List<String> materiais, String quantidade, String descricao, String entrega) {
        jdbc.sql("UPDATE solicitacoes SET quantidade = :quantidade, descricao = :descricao, entrega = :entrega WHERE id = :id")
                .param("quantidade", quantidade).param("descricao", descricao)
                .param("entrega", entrega).param("id", id).update();
        jdbc.sql("DELETE FROM solicitacao_materiais WHERE solicitacao_id = :id").param("id", id).update();
        inserirMateriais(id, materiais);
    }

    public void atualizarStatus(Long id, String status, Long coletorId, String finalizadoPor) {
        jdbc.sql("UPDATE solicitacoes SET status = :status, coletor_id = :coletorId, finalizado_por = :finalizadoPor WHERE id = :id")
                .param("status", status)
                .param("coletorId", coletorId, Types.BIGINT)
                .param("finalizadoPor", finalizadoPor, Types.VARCHAR)
                .param("id", id).update();
    }

    public void excluir(Long id) {
        // os materiais saem junto (ON DELETE CASCADE no banco)
        jdbc.sql("DELETE FROM solicitacoes WHERE id = :id").param("id", id).update();
    }

    public long contar() {
        return jdbc.sql("SELECT COUNT(*) FROM solicitacoes").query(Long.class).single();
    }

    private void inserirMateriais(Long solicitacaoId, List<String> materiais) {
        for (String material : materiais.stream().distinct().toList()) {
            jdbc.sql("INSERT INTO solicitacao_materiais (solicitacao_id, material) VALUES (:id, :material)")
                    .param("id", solicitacaoId).param("material", material).update();
        }
    }
}