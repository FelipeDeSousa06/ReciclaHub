package br.com.reciclahub.controller;

import br.com.reciclahub.dto.CriarUsuarioRequest;
import br.com.reciclahub.model.Usuario;
import br.com.reciclahub.service.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService service;

    public UsuarioController(UsuarioService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Usuario criar(@Valid @RequestBody CriarUsuarioRequest dados) {
        return service.criar(dados);
    }
}
