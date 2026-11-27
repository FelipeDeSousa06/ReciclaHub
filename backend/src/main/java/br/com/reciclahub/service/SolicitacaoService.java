package br.com.reciclahub.service;

import br.com.reciclahub.dto.CriarSolicitacaoRequest;
import br.com.reciclahub.dto.EditarSolicitacaoRequest;
import br.com.reciclahub.dto.SolicitacaoResponse;
import br.com.reciclahub.dto.StatusRequest;
import br.com.reciclahub.exception.ErroHttp;
import br.com.reciclahub.model.Solicitacao;
import br.com.reciclahub.repository.SolicitacaoRepository;
import br.com.reciclahub.repository.UsuarioRepository;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Regras de negócio das solicitações. Fala com o banco só pelos repositórios. */
@Service
public class SolicitacaoService {

    private static final int LIMITE_EM_ROTA = 2;

    private final SolicitacaoRepository solicitacoes;
    private final UsuarioRepository usuarios;

    public SolicitacaoService(SolicitacaoRepository solicitacoes, UsuarioRepository usuarios) {
        this.solicitacoes = solicitacoes;
        this.usuarios = usuarios;
    }

    private static void exigir(boolean condicao, HttpStatus status, String mensagem) {
        if (!condicao) throw new ErroHttp(status, mensagem);
    }

    private Solicitacao obter(Long id) {
        return solicitacoes.buscarPorId(id)
                .orElseThrow(() -> new ErroHttp(HttpStatus.NOT_FOUND, "Solicitação não encontrada."));
    }

    @Transactional(readOnly = true)
    public List<SolicitacaoResponse> listar(Long doadorId, Long coletorId, String status, String entrega) {
        List<String> statusPermitidos = status == null ? null : List.of(status.split(","));
        return solicitacoes.listar(doadorId, coletorId, statusPermitidos, entrega)
                .stream().map(SolicitacaoResponse::de).toList();
    }

    @Transactional(readOnly = true)
    public SolicitacaoResponse buscar(Long id) {
        return SolicitacaoResponse.de(obter(id));
    }

    @Transactional
    public SolicitacaoResponse criar(CriarSolicitacaoRequest dados) {
        if (usuarios.buscarPorId(dados.doadorId()).isEmpty()) {
            throw new ErroHttp(HttpStatus.BAD_REQUEST, "Não foi possível criar a solicitação. Revise os campos.",
                    Map.of("doadorId", "Usuário não encontrado."));
        }

        Solicitacao nova = new Solicitacao(
                null, dados.doadorId(), null, dados.materiais(), dados.quantidade(),
                dados.descricao() == null ? "" : dados.descricao(), dados.entrega(), "pendente", null,
                // Endereço e distância ainda são simulados (a geolocalização com PostGIS vem depois).
                "Setor Bueno", Math.round(ThreadLocalRandom.current().nextDouble(0.5, 5.0) * 10) / 10.0,
                LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS));
        return SolicitacaoResponse.de(obter(solicitacoes.inserir(nova)));
    }

    @Transactional
    public SolicitacaoResponse editar(Long id, EditarSolicitacaoRequest dados) {
        Solicitacao s = obter(id);
        exigir("pendente".equals(s.status()), HttpStatus.CONFLICT, "Só é possível editar uma solicitação pendente.");
        solicitacoes.atualizarDados(id, dados.materiais(), dados.quantidade(),
                dados.descricao() == null ? "" : dados.descricao(), dados.entrega());
        return SolicitacaoResponse.de(obter(id));
    }

    @Transactional
    public void excluir(Long id) {
        Solicitacao s = obter(id);
        exigir("pendente".equals(s.status()), HttpStatus.CONFLICT, "Só é possível excluir uma solicitação pendente.");
        solicitacoes.excluir(id);
    }

    @Transactional
    public SolicitacaoResponse atualizarStatus(Long id, StatusRequest dados) {
        Solicitacao s = obter(id);
        String papel = dados.papel();
        Long usuarioId = dados.usuarioId();
        boolean ehColetor = papel.equals("coletor");
        boolean participa = usuarioId.equals(ehColetor ? s.coletorId() : s.doadorId());

        String status = s.status();
        Long coletorId = s.coletorId();
        String finalizadoPor = s.finalizadoPor();

        switch (dados.acao()) {
            case "aceitar" -> {
                exigir(ehColetor, HttpStatus.FORBIDDEN, "Só coletores podem aceitar solicitações.");
                exigir(s.status().equals("pendente") && s.entrega().equals("casa"),
                        HttpStatus.CONFLICT, "Esta solicitação não está mais disponível.");
                exigirUsuarioExistente(usuarioId);
                long emRota = solicitacoes.contarPorColetorEStatus(usuarioId, "em_andamento");
                exigir(emRota < LIMITE_EM_ROTA, HttpStatus.CONFLICT,
                        "Você já tem " + LIMITE_EM_ROTA + " coletas em rota. Finalize ou cancele uma antes de aceitar outra.");
                status = "em_andamento";
                coletorId = usuarioId;
            }
            case "receber" -> {
                exigir(ehColetor, HttpStatus.FORBIDDEN, "Só coletores podem confirmar o recebimento.");
                exigir(s.status().equals("pendente") && s.entrega().equals("pev"),
                        HttpStatus.CONFLICT, "Esta entrega não está aguardando recebimento.");
                exigirUsuarioExistente(usuarioId);
                status = "concluida";
                coletorId = usuarioId;
                finalizadoPor = "coletor";
            }
            case "finalizar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                exigir(s.status().equals("em_andamento"), HttpStatus.CONFLICT,
                        "Só é possível finalizar uma coleta em andamento.");
                status = "aguardando_confirmacao";
                finalizadoPor = papel;
            }
            case "confirmar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                exigir(s.status().equals("aguardando_confirmacao"), HttpStatus.CONFLICT,
                        "Esta solicitação não está aguardando confirmação.");
                exigir(!papel.equals(s.finalizadoPor()), HttpStatus.CONFLICT,
                        "Você já finalizou. Aguarde a confirmação da outra parte.");
                status = "concluida";
            }
            case "cancelar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                if (papel.equals("doador")) {
                    exigir(s.status().equals("pendente") || s.status().equals("em_andamento"),
                            HttpStatus.CONFLICT, "Esta solicitação não pode mais ser cancelada.");
                    status = "cancelada";
                } else {
                    exigir(s.status().equals("em_andamento"), HttpStatus.CONFLICT,
                            "Só é possível cancelar uma coleta em andamento.");
                    status = "pendente";
                    coletorId = null;
                }
            }
            default -> throw new ErroHttp(HttpStatus.BAD_REQUEST, "Ação desconhecida.");
        }

        solicitacoes.atualizarStatus(id, status, coletorId, finalizadoPor);
        return SolicitacaoResponse.de(obter(id));
    }

    private void exigirUsuarioExistente(Long usuarioId) {
        exigir(usuarios.buscarPorId(usuarioId).isPresent(), HttpStatus.BAD_REQUEST, "Usuário não encontrado.");
    }
}