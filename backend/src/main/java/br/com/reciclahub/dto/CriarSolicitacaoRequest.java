package br.com.reciclahub.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CriarSolicitacaoRequest(
        @NotNull(message = "Usuário não encontrado.") Long doadorId,
        @NotEmpty(message = "Selecione ao menos um tipo de material.")
        List<@Pattern(regexp = "plastico|papel|metal|vidro|eletronico", message = "Selecione ao menos um tipo de material.") String> materiais,
        @NotNull(message = "Informe a quantidade estimada.")
        @Pattern(regexp = "pequena|media|grande", message = "Informe a quantidade estimada.") String quantidade,
        @Size(max = 300, message = "A descrição pode ter no máximo 300 caracteres.") String descricao,
        @NotNull(message = "Escolha como prefere entregar.")
        @Pattern(regexp = "casa|pev", message = "Escolha como prefere entregar.") String entrega) {
}
