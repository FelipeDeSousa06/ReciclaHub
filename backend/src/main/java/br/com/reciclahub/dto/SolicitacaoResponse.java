package br.com.reciclahub.dto;

import br.com.reciclahub.model.Solicitacao;
import java.util.List;

/** O que a API devolve. Separado do modelo de propósito: o JSON do front não depende do banco. */
public record SolicitacaoResponse(
        Long id, Long doadorId, Long coletorId, List<String> materiais, String quantidade,
        String descricao, String entrega, String status, String finalizadoPor,
        String bairro, Double distanciaKm, String criadaEm) {

    public static SolicitacaoResponse de(Solicitacao s) {
        return new SolicitacaoResponse(s.id(), s.doadorId(), s.coletorId(), s.materiais(), s.quantidade(),
                s.descricao(), s.entrega(), s.status(), s.finalizadoPor(), s.bairro(), s.distanciaKm(),
                s.criadaEm().toString());
    }
}