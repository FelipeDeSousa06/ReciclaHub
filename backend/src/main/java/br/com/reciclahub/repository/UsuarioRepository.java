package br.com.reciclahub.repository;

import br.com.reciclahub.model.Usuario;
import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Acesso à tabela "usuarios" com SQL escrito à mão (JdbcClient). Única classe que conhece esse SQL. */
@Repository
public class UsuarioRepository {

    private static final String SELECT = """
            SELECT u.id, u.nome, u.email,
                   COALESCE(array_agg(p.perfil ORDER BY p.perfil) FILTER (WHERE p.perfil IS NOT NULL), '{}') AS perfis
              FROM usuarios u
              LEFT JOIN usuario_perfis p ON p.usuario_id = u.id
            """;

    private final JdbcClient jdbc;

    public UsuarioRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    static List<String> lerLista(Array array) throws SQLException {
        return Arrays.asList((String[]) array.getArray());
    }

    private static Usuario mapear(ResultSet rs, int linha) throws SQLException {
        return new Usuario(rs.getLong("id"), rs.getString("nome"), rs.getString("email"), lerLista(rs.getArray("perfis")));
    }

    public List<Usuario> listar() {
        return jdbc.sql(SELECT + " GROUP BY u.id ORDER BY u.id").query(UsuarioRepository::mapear).list();
    }

    public Optional<Usuario> buscarPorId(Long id) {
        return jdbc.sql(SELECT + " WHERE u.id = :id GROUP BY u.id")
                .param("id", id).query(UsuarioRepository::mapear).optional();
    }

    public boolean existePorEmail(String email) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM usuarios WHERE LOWER(email) = LOWER(:email))")
                .param("email", email).query(Boolean.class).single();
    }

    public long contar() {
        return jdbc.sql("SELECT COUNT(*) FROM usuarios").query(Long.class).single();
    }

    /** Deve rodar dentro de uma transação (feito no service): são dois INSERTs que precisam andar juntos. */
    public Usuario inserir(String nome, String email, List<String> perfis) {
        Long id = jdbc.sql("INSERT INTO usuarios (nome, email) VALUES (:nome, :email) RETURNING id")
                .param("nome", nome).param("email", email).query(Long.class).single();
        List<String> semRepetidos = perfis.stream().distinct().toList();
        for (String perfil : semRepetidos) {
            jdbc.sql("INSERT INTO usuario_perfis (usuario_id, perfil) VALUES (:id, :perfil)")
                    .param("id", id).param("perfil", perfil).update();
        }
        return new Usuario(id, nome, email, semRepetidos);
    }
}