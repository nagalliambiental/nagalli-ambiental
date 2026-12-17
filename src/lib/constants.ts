export const PERFIS = {
  SOCIO: "socio",
  ADMIN: "admin",
  TECNICO: "tecnico",
} as const;

export type Perfil = (typeof PERFIS)[keyof typeof PERFIS];

export const STATUS_PROCESSO = {
  PROTOCOLADO: "protocolado",
  EM_ANALISE: "em_analise",
  EM_RENOVACAO: "em_renovacao",
  DEFERIDO: "deferido",
  INDEFERIDO: "indeferido",
  ARQUIVADO: "arquivado",
  CANCELADO: "cancelado",
} as const;

/** Antecedência padrão para protocolar a renovação de uma licença. */
export const ALERTA_RENOVACAO_LICENCA_DIAS = 180;

export type StatusProcesso = (typeof STATUS_PROCESSO)[keyof typeof STATUS_PROCESSO];

export const STATUS_PAGAMENTO = {
  PENDENTE: "pendente",
  PAGO: "pago",
  ATRASADO: "atrasado",
  CANCELADO: "cancelado",
} as const;

export type StatusPagamento = (typeof STATUS_PAGAMENTO)[keyof typeof STATUS_PAGAMENTO];

export const STATUS_TAREFA = {
  NAO_INICIADO: "nao_iniciado",
  EM_ANDAMENTO: "em_andamento",
  PARA_REVISAO: "para_revisao",
  CONCLUIDA: "concluida",
} as const;

export type StatusTarefa = (typeof STATUS_TAREFA)[keyof typeof STATUS_TAREFA];

export const SUBSTATUS_TAREFA = {
  AGUARDANDO_CLIENTE: "aguardando_cliente",
  AGUARDANDO_ORGAO: "aguardando_orgao",
  AGUARDANDO_TERCEIRO: "aguardando_terceiro",
  PAUSADA: "pausada",
} as const;

export type SubstatusTarefa = (typeof SUBSTATUS_TAREFA)[keyof typeof SUBSTATUS_TAREFA];

export const ROTULO_SUBSTATUS_TAREFA: Record<string, string> = {
  aguardando_cliente: "Aguardando cliente",
  aguardando_orgao: "Aguardando órgão",
  aguardando_terceiro: "Aguardando terceiros",
  pausada: "Pausada",
};

export const PRIORIDADE_TAREFA = {
  URGENTE: "urgente",
  ALTA: "alta",
  MEDIA: "media",
  BAIXA: "baixa",
} as const;

export type PrioridadeTarefa = (typeof PRIORIDADE_TAREFA)[keyof typeof PRIORIDADE_TAREFA];

export const RECORRENCIA_TAREFA = {
  SEMANAL: "semanal",
  QUINZENAL: "quinzenal",
  MENSAL: "mensal",
  ANUAL: "anual",
} as const;

export type RecorrenciaTarefa = (typeof RECORRENCIA_TAREFA)[keyof typeof RECORRENCIA_TAREFA];

export const ROTULO_RECORRENCIA: Record<RecorrenciaTarefa, string> = {
  semanal: "Semanal",
  quinzenal: "Quinzenal",
  mensal: "Mensal",
  anual: "Anual",
};

export const TIPO_DOCUMENTO = {
  LICENCA: "licenca",
  PARECER: "parecer",
  OFICIO: "oficio",
  LAUDO: "laudo",
  RELATORIO: "relatorio",
  CONTRATO: "contrato",
  ANEXO: "anexo",
  OUTRO: "outro",
} as const;

export type TipoDocumento = (typeof TIPO_DOCUMENTO)[keyof typeof TIPO_DOCUMENTO];

export const VISIBILIDADE = {
  PUBLICO: "publico",
  PRIVADO: "privado",
} as const;

export type Visibilidade = (typeof VISIBILIDADE)[keyof typeof VISIBILIDADE];

export const ABREVIACAO_LICENCA: Record<string, string> = {
  "Licença Ambiental Simplificada": "LAS",
  "Licença Ambiental por Compromisso": "LAC",
  "Licença Ambiental por Adesão e Compromisso": "LAC",
  "Licença Prévia": "LP",
  "Licença de Instalação": "LI",
  "Licença de Operação": "LO",
  "Renovação de Licença de Operação": "RLO",
  "Renovação de Licença de Instalação": "RLI",
  "Renovação de Licença Ambiental Simplificada": "RLAS",
};

export function abreviarTipoLicenca(tipo: string): string {
  return ABREVIACAO_LICENCA[tipo] || tipo;
}

export const STATUS_EXIGENCIA = {
  PENDENTE: "pendente",
  EM_ANDAMENTO: "em_andamento",
  CUMPRIDA: "cumprida",
} as const;

export type StatusExigencia = (typeof STATUS_EXIGENCIA)[keyof typeof STATUS_EXIGENCIA];

export const STATUS_COMPENSACAO = {
  PENDENTE: "pendente",
  EM_ANDAMENTO: "em_andamento",
  CONCLUIDA: "concluida",
} as const;

export type StatusCompensacao = (typeof STATUS_COMPENSACAO)[keyof typeof STATUS_COMPENSACAO];

export const ORIGEM_BACKUP = {
  AUTOMATICO: "automatico",
  MANUAL: "manual",
} as const;

export type OrigemBackup = (typeof ORIGEM_BACKUP)[keyof typeof ORIGEM_BACKUP];

export const STATUS_PROPOSTA = {
  RASCUNHO: "rascunho",
  ENVIADA: "enviada",
  APROVADA: "aprovada",
  RECUSADA: "recusada",
} as const;

export type StatusProposta = (typeof STATUS_PROPOSTA)[keyof typeof STATUS_PROPOSTA];
