package br.com.reciclahub.service;

import br.com.reciclahub.dto.CriarSolicitacaoRequest;
import br.com.reciclahub.dto.EditarSolicitacaoRequest;
import br.com.reciclahub.dto.StatusRequest;
import br.com.reciclahub.exception.ErroHttp;
import br.com.reciclahub.model.Solicitacao;
import br.com.reciclahub.repository.ArmazemEmMemoria;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Regras de negócio das solicitações (as mesmas do mock-server/server.js). */
@Service
public class SolicitacaoService {

    private static final int LIMITE_EM_ROTA = 2;

    private final ArmazemEmMemoria armazem;

    public SolicitacaoService(ArmazemEmMemoria armazem) {
        this.armazem = armazem;
    }

    private static void exigir(boolean condicao, HttpStatus status, String mensagem) {
        if (!condicao) throw new ErroHttp(status, mensagem);
    }

    public synchronized List<Solicitacao> listar(Long doadorId, Long coletorId, String status, String entrega) {
        List<String> statusPermitidos = status == null ? null : List.of(status.split(","));
        return armazem.todasSolicitacoes().stream()
                .filter(s -> doadorId == null || doadorId.equals(s.getDoadorId()))
                .filter(s -> coletorId == null || coletorId.equals(s.getColetorId()))
                .filter(s -> entrega == null || entrega.equals(s.getEntrega()))
                .filter(s -> statusPermitidos == null || statusPermitidos.contains(s.getStatus()))
                .sorted(Comparator.comparing(Solicitacao::getCriadaEm).reversed())
                .toList();
    }

    public synchronized Solicitacao buscar(Long id) {
        return armazem.todasSolicitacoes().stream()
                .filter(s -> s.getId().equals(id))
                .findFirst()
                .orElseThrow(() -> new ErroHttp(HttpStatus.NOT_FOUND, "Solicitação não encontrada."));
    }

    public synchronized Solicitacao criar(CriarSolicitacaoRequest dados) {
        boolean doadorExiste = armazem.todosUsuarios().stream().anyMatch(u -> u.getId().equals(dados.doadorId()));
        if (!doadorExiste) {
            throw new ErroHttp(HttpStatus.BAD_REQUEST, "Não foi possível criar a solicitação. Revise os campos.",
                    Map.of("doadorId", "Usuário não encontrado."));
        }

        Solicitacao nova = new Solicitacao();
        nova.setId(armazem.proximoIdSolicitacao());
        nova.setDoadorId(dados.doadorId());
        nova.setMateriais(dados.materiais());
        nova.setQuantidade(dados.quantidade());
        nova.setDescricao(dados.descricao() == null ? "" : dados.descricao());
        nova.setEntrega(dados.entrega());
        nova.setStatus("pendente");
        // Endereço e distância são simulados até existir geolocalização (PostGIS).
        nova.setBairro("Setor Bueno");
        nova.setDistanciaKm(Math.round(ThreadLocalRandom.current().nextDouble(0.5, 5.0) * 10) / 10.0);
        nova.setCriadaEm(LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS).toString());
        armazem.todasSolicitacoes().add(nova);
        return nova;
    }

    public synchronized Solicitacao editar(Long id, EditarSolicitacaoRequest dados) {
        Solicitacao s = buscar(id);
        exigir("pendente".equals(s.getStatus()), HttpStatus.CONFLICT, "Só é possível editar uma solicitação pendente.");
        s.setMateriais(dados.materiais());
        s.setQuantidade(dados.quantidade());
        s.setDescricao(dados.descricao() == null ? "" : dados.descricao());
        s.setEntrega(dados.entrega());
        return s;
    }

    public synchronized void excluir(Long id) {
        Solicitacao s = buscar(id);
        exigir("pendente".equals(s.getStatus()), HttpStatus.CONFLICT, "Só é possível excluir uma solicitação pendente.");
        armazem.todasSolicitacoes().remove(s);
    }

    public synchronized Solicitacao atualizarStatus(Long id, StatusRequest dados) {
        Solicitacao s = buscar(id);
        String papel = dados.papel();
        Long usuarioId = dados.usuarioId();
        boolean ehColetor = papel.equals("coletor");
        boolean participa = ehColetor ? usuarioId.equals(s.getColetorId()) : usuarioId.equals(s.getDoadorId());

        switch (dados.acao()) {
            case "aceitar" -> {
                exigir(ehColetor, HttpStatus.FORBIDDEN, "Só coletores podem aceitar solicitações.");
                exigir(s.getStatus().equals("pendente") && s.getEntrega().equals("casa"),
                        HttpStatus.CONFLICT, "Esta solicitação não está mais disponível.");
                long emRota = armazem.todasSolicitacoes().stream()
                        .filter(x -> usuarioId.equals(x.getColetorId()) && x.getStatus().equals("em_andamento"))
                        .count();
                exigir(emRota < LIMITE_EM_ROTA, HttpStatus.CONFLICT,
                        "Você já tem " + LIMITE_EM_ROTA + " coletas em rota. Finalize ou cancele uma antes de aceitar outra.");
                s.setStatus("em_andamento");
                s.setColetorId(usuarioId);
            }
            case "receber" -> {
                exigir(ehColetor, HttpStatus.FORBIDDEN, "Só coletores podem confirmar o recebimento.");
                exigir(s.getStatus().equals("pendente") && s.getEntrega().equals("pev"),
                        HttpStatus.CONFLICT, "Esta entrega não está aguardando recebimento.");
                s.setStatus("concluida");
                s.setColetorId(usuarioId);
                s.setFinalizadoPor("coletor");
            }
            case "finalizar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                exigir(s.getStatus().equals("em_andamento"), HttpStatus.CONFLICT,
                        "Só é possível finalizar uma coleta em andamento.");
                s.setStatus("aguardando_confirmacao");
                s.setFinalizadoPor(papel);
            }
            case "confirmar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                exigir(s.getStatus().equals("aguardando_confirmacao"), HttpStatus.CONFLICT,
                        "Esta solicitação não está aguardando confirmação.");
                exigir(!papel.equals(s.getFinalizadoPor()), HttpStatus.CONFLICT,
                        "Você já finalizou. Aguarde a confirmação da outra parte.");
                s.setStatus("concluida");
            }
            case "cancelar" -> {
                exigir(participa, HttpStatus.FORBIDDEN, "Você não participa desta solicitação.");
                if (papel.equals("doador")) {
                    exigir(s.getStatus().equals("pendente") || s.getStatus().equals("em_andamento"),
                            HttpStatus.CONFLICT, "Esta solicitação não pode mais ser cancelada.");
                    s.setStatus("cancelada");
                } else {
                    exigir(s.getStatus().equals("em_andamento"), HttpStatus.CONFLICT,
                            "Só é possível cancelar uma coleta em andamento.");
                    s.setStatus("pendente");
                    s.setColetorId(null);
                }
            }
            default -> throw new ErroHttp(HttpStatus.BAD_REQUEST, "Ação desconhecida.");
        }
        return s;
    }
}
