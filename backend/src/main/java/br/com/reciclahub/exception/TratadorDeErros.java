package br.com.reciclahub.exception;

import br.com.reciclahub.dto.ErroResposta;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;

/** Transforma qualquer erro no formato {"erro", "campos"} usado pelo front-end. */
@RestControllerAdvice
public class TratadorDeErros {

    @ExceptionHandler(ErroHttp.class)
    public ResponseEntity<ErroResposta> aoErroHttp(ErroHttp e) {
        return ResponseEntity.status(e.getStatus()).body(new ErroResposta(e.getMessage(), e.getCampos()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErroResposta> aoValidar(MethodArgumentNotValidException e) {
        Map<String, String> campos = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(erro -> {
            // "materiais[0]" -> "materiais"
            String campo = erro.getField().replaceAll("\\[\\d+]", "");
            campos.putIfAbsent(campo, erro.getDefaultMessage());
        });
        return ResponseEntity.badRequest().body(new ErroResposta("Revise os campos informados.", campos));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErroResposta> aoJsonInvalido(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest()
                .body(new ErroResposta("O corpo da requisição não é um JSON válido.", Map.of()));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroResposta> aoTipoErrado(MethodArgumentTypeMismatchException e) {
        return ResponseEntity.badRequest().body(new ErroResposta("O id precisa ser um número.", Map.of()));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErroResposta> aoNaoEncontrar(NoResourceFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErroResposta("Recurso não encontrado.", Map.of()));
    }

    // ---- erros de persistência ----
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErroResposta> aoViolarIntegridade(DataIntegrityViolationException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ErroResposta("Os dados conflitam com um registro que já existe no banco.", Map.of()));
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ErroResposta> aoFalharOBanco(DataAccessException e) {
        e.printStackTrace(); // o detalhe fica no log do servidor, nunca na resposta
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(new ErroResposta("Não foi possível acessar o banco de dados. Tente novamente em instantes.", Map.of()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErroResposta> aoErroInesperado(Exception e) {
        e.printStackTrace();
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ErroResposta("Erro interno do servidor.", Map.of()));
    }
}