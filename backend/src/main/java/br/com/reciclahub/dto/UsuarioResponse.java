package br.com.reciclahub.dto;

import br.com.reciclahub.model.Usuario;
import java.util.List;

public record UsuarioResponse(Long id, String nome, String email, List<String> perfis) {

    public static UsuarioResponse de(Usuario u) {
        return new UsuarioResponse(u.id(), u.nome(), u.email(), u.perfis());
    }
}