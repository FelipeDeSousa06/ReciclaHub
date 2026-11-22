package br.com.reciclahub.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CriarUsuarioRequest(
        @NotBlank(message = "Informe o nome.") String nome,
        @NotBlank(message = "Informe um e-mail válido.") @Email(message = "Informe um e-mail válido.") String email,
        @Size(min = 6, message = "A senha precisa ter pelo menos 6 caracteres.") String senha,
        @Pattern(regexp = "(\\D*\\d){11,}\\D*", message = "CPF/CNPJ incompleto.") String documento,
        @NotEmpty(message = "Selecione ao menos um perfil.")
        List<@Pattern(regexp = "doador|coletor", message = "Selecione ao menos um perfil.") String> perfis) {
}
