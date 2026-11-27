package br.com.reciclahub.model;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Linha da tabela "solicitacoes" (com os materiais vindos de "solicitacao_materiais").
 * doadorId é obrigatório; coletorId fica null enquanto ninguém aceitou.
 */
public record Solicitacao(
        Long id, Long doadorId, Long coletorId, List<String> materiais, String quantidade,
        String descricao, String entrega, String status, String finalizadoPor,
        String bairro, Double distanciaKm, LocalDateTime criadaEm) {
}