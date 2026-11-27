package br.com.reciclahub.repository;

import br.com.reciclahub.model.Solicitacao;
import br.com.reciclahub.model.Usuario;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Na primeira execução (banco vazio) carrega alguns dados de exemplo de seed.json. */
@Component
public class CarregadorDeDadosIniciais implements ApplicationRunner {

    public record SeedUsuario(Long id, String nome, String email, List<String> perfis) {}

    public record SeedSolicitacao(Long id, Long doadorId, Long coletorId, List<String> materiais, String quantidade,
                                  String descricao, String entrega, String status, String finalizadoPor,
                                  String bairro, Double distanciaKm, String criadaEm) {}

    public record Seed(List<SeedUsuario> usuarios, List<SeedSolicitacao> solicitacoes) {}

    private final UsuarioRepository usuarios;
    private final SolicitacaoRepository solicitacoes;
    private final ObjectMapper json;

    public CarregadorDeDadosIniciais(UsuarioRepository usuarios, SolicitacaoRepository solicitacoes, ObjectMapper json) {
        this.usuarios = usuarios;
        this.solicitacoes = solicitacoes;
        this.json = json;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (usuarios.contar() > 0) return; // o banco já tem dados: não mexe

        Seed seed;
        try (InputStream in = new ClassPathResource("seed.json").getInputStream()) {
            seed = json.readValue(in, Seed.class);
        }

        Map<Long, Long> novoIdPorIdAntigo = new HashMap<>();
        for (SeedUsuario su : seed.usuarios()) {
            Usuario criado = usuarios.inserir(su.nome(), su.email(), su.perfis());
            novoIdPorIdAntigo.put(su.id(), criado.id());
        }

        for (SeedSolicitacao ss : seed.solicitacoes()) {
            solicitacoes.inserir(new Solicitacao(
                    null,
                    novoIdPorIdAntigo.get(ss.doadorId()),
                    ss.coletorId() == null ? null : novoIdPorIdAntigo.get(ss.coletorId()),
                    ss.materiais(), ss.quantidade(), ss.descricao(), ss.entrega(), ss.status(),
                    ss.finalizadoPor(), ss.bairro(), ss.distanciaKm(), LocalDateTime.parse(ss.criadaEm())));
        }
    }
}