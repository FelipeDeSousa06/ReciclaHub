package br.com.reciclahub.controller;

import br.com.reciclahub.dto.CriarSolicitacaoRequest;
import br.com.reciclahub.dto.EditarSolicitacaoRequest;
import br.com.reciclahub.dto.StatusRequest;
import br.com.reciclahub.dto.SolicitacaoResponse;
import br.com.reciclahub.service.SolicitacaoService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/solicitacoes")
public class SolicitacaoController {

    private final SolicitacaoService service;

    public SolicitacaoController(SolicitacaoService service) {
        this.service = service;
    }

    @GetMapping
    public List<SolicitacaoResponse> listar(@RequestParam(required = false) Long doadorId,
                                    @RequestParam(required = false) Long coletorId,
                                    @RequestParam(required = false) String status,
                                    @RequestParam(required = false) String entrega) {
        return service.listar(doadorId, coletorId, status, entrega);
    }

    @GetMapping("/{id}")
    public SolicitacaoResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SolicitacaoResponse criar(@Valid @RequestBody CriarSolicitacaoRequest dados) {
        return service.criar(dados);
    }

    @PutMapping("/{id}")
    public SolicitacaoResponse editar(@PathVariable Long id, @Valid @RequestBody EditarSolicitacaoRequest dados) {
        return service.editar(id, dados);
    }

    @PutMapping("/{id}/status")
    public SolicitacaoResponse atualizarStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest dados) {
        return service.atualizarStatus(id, dados);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        service.excluir(id);
    }
}
