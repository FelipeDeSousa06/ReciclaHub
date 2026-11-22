package br.com.reciclahub.repository;

import br.com.reciclahub.model.Solicitacao;
import br.com.reciclahub.model.Usuario;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;

/**
 * Guarda tudo em memória, carregando os dados iniciais de seed.json.
 * Quando entrar o PostgreSQL, esta classe é substituída por interfaces JpaRepository
 * (SolicitacaoRepository e UsuarioRepository) e o resto do código quase não muda.
 */
@Repository
public class ArmazemEmMemoria {

    private final ObjectMapper json;
    private final List<Solicitacao> solicitacoes = new ArrayList<>();
    private final List<Usuario> usuarios = new ArrayList<>();

    public ArmazemEmMemoria(ObjectMapper json) {
        this.json = json;
    }

    public static class Seed {
        public List<Solicitacao> solicitacoes = new ArrayList<>();
        public List<Usuario> usuarios = new ArrayList<>();
    }

    @PostConstruct
    void carregarDadosIniciais() throws Exception {
        try (InputStream in = new ClassPathResource("seed.json").getInputStream()) {
            Seed seed = json.readValue(in, Seed.class);
            solicitacoes.addAll(seed.solicitacoes);
            usuarios.addAll(seed.usuarios);
        }
    }

    public List<Solicitacao> todasSolicitacoes() { return solicitacoes; }
    public List<Usuario> todosUsuarios() { return usuarios; }

    public long proximoIdSolicitacao() {
        return solicitacoes.stream().mapToLong(Solicitacao::getId).max().orElse(0) + 1;
    }

    public long proximoIdUsuario() {
        return usuarios.stream().mapToLong(Usuario::getId).max().orElse(0) + 1;
    }
}
