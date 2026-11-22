package br.com.reciclahub.service;

import br.com.reciclahub.dto.CriarUsuarioRequest;
import br.com.reciclahub.exception.ErroHttp;
import br.com.reciclahub.model.Usuario;
import br.com.reciclahub.repository.ArmazemEmMemoria;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class UsuarioService {

    private final ArmazemEmMemoria armazem;

    public UsuarioService(ArmazemEmMemoria armazem) {
        this.armazem = armazem;
    }

    public synchronized Usuario criar(CriarUsuarioRequest dados) {
        String email = dados.email().trim();
        boolean repetido = armazem.todosUsuarios().stream().anyMatch(u -> u.getEmail().equalsIgnoreCase(email));
        if (repetido) {
            throw new ErroHttp(HttpStatus.CONFLICT, "Já existe uma conta com este e-mail.",
                    Map.of("email", "Este e-mail já está cadastrado."));
        }

        // TODO (autenticação): guardar a senha com hash (BCrypt / Spring Security). Por enquanto ela não é guardada.
        Usuario novo = new Usuario();
        novo.setId(armazem.proximoIdUsuario());
        novo.setNome(dados.nome().trim());
        novo.setEmail(email);
        novo.setPerfis(dados.perfis());
        armazem.todosUsuarios().add(novo);
        return novo;
    }
}
