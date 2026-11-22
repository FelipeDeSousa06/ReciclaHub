package br.com.reciclahub.dto;

import java.util.Map;

/** Formato único de erro da API: {"erro": "...", "campos": {...}} */
public record ErroResposta(String erro, Map<String, String> campos) {
}
