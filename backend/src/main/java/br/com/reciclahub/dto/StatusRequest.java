package br.com.reciclahub.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record StatusRequest(
        @NotNull(message = "Informe a ação.")
        @Pattern(regexp = "aceitar|receber|finalizar|confirmar|cancelar", message = "Ação desconhecida.") String acao,
        @NotNull(message = "Informe o papel (doador ou coletor).")
        @Pattern(regexp = "doador|coletor", message = "Informe o papel (doador ou coletor).") String papel,
        @NotNull(message = "Informe o usuário.") Long usuarioId) {
}
