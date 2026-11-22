package br.com.reciclahub.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ErroHttp extends RuntimeException {
    private final HttpStatus status;
    private final Map<String, String> campos;

    public ErroHttp(HttpStatus status, String mensagem) {
        this(status, mensagem, Map.of());
    }

    public ErroHttp(HttpStatus status, String mensagem, Map<String, String> campos) {
        super(mensagem);
        this.status = status;
        this.campos = campos;
    }

    public HttpStatus getStatus() { return status; }
    public Map<String, String> getCampos() { return campos; }
}
