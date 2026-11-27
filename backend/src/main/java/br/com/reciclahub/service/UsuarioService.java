package br.com.reciclahub.service;

import br.com.reciclahub.dto.CriarUsuarioRequest;
import br.com.reciclahub.dto.UsuarioResponse;
import br.com.reciclahub.exception.ErroHttp;
import br.com.reciclahub.repository.UsuarioRepository;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarios;

    public UsuarioService(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        return usuarios.listar().stream().map(UsuarioResponse::de).toList();
    }

    @Transactional(readOnly = true)
    public UsuarioResponse buscar(Long id) {
        return usuarios.buscarPorId(id).map(UsuarioResponse::de)
                .orElseThrow(() -> new ErroHttp(HttpStatus.NOT_FOUND, "Usuário não encontrado."));
    }

    @Transactional
    public UsuarioResponse criar(CriarUsuarioRequest dados) {
        String email = dados.email().trim();
        if (usuarios.existePorEmail(email)) {
            throw new ErroHttp(HttpStatus.CONFLICT, "Já existe uma conta com este e-mail.",
                    Map.of("email", "Este e-mail já está cadastrado."));
        }

        // TODO (autenticação): guardar a senha com hash (BCrypt / Spring Security). Por enquanto ela é descartada.
        return UsuarioResponse.de(usuarios.inserir(dados.nome().trim(), email, dados.perfis()));
    }
}