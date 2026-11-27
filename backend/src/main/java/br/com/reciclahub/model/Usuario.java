package br.com.reciclahub.model;

import java.util.List;

/** Linha da tabela "usuarios" (com os perfis vindos de "usuario_perfis"). */
public record Usuario(Long id, String nome, String email, List<String> perfis) {
}