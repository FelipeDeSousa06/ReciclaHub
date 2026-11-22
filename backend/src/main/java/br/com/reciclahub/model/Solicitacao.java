package br.com.reciclahub.model;

import java.util.List;

/** Solicitação de coleta. Os nomes dos campos são os mesmos do JSON que o front-end já usa. */
public class Solicitacao {
    private Long id;
    private Long doadorId;
    private Long coletorId;
    private List<String> materiais;
    private String quantidade;
    private String descricao;
    private String entrega;
    private String status;          // pendente | em_andamento | aguardando_confirmacao | concluida | cancelada
    private String finalizadoPor;   // doador | coletor | null
    private String bairro;
    private Double distanciaKm;
    private String criadaEm;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getDoadorId() { return doadorId; }
    public void setDoadorId(Long doadorId) { this.doadorId = doadorId; }
    public Long getColetorId() { return coletorId; }
    public void setColetorId(Long coletorId) { this.coletorId = coletorId; }
    public List<String> getMateriais() { return materiais; }
    public void setMateriais(List<String> materiais) { this.materiais = materiais; }
    public String getQuantidade() { return quantidade; }
    public void setQuantidade(String quantidade) { this.quantidade = quantidade; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public String getEntrega() { return entrega; }
    public void setEntrega(String entrega) { this.entrega = entrega; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getFinalizadoPor() { return finalizadoPor; }
    public void setFinalizadoPor(String finalizadoPor) { this.finalizadoPor = finalizadoPor; }
    public String getBairro() { return bairro; }
    public void setBairro(String bairro) { this.bairro = bairro; }
    public Double getDistanciaKm() { return distanciaKm; }
    public void setDistanciaKm(Double distanciaKm) { this.distanciaKm = distanciaKm; }
    public String getCriadaEm() { return criadaEm; }
    public void setCriadaEm(String criadaEm) { this.criadaEm = criadaEm; }
}
