import { differenceInCalendarDays, subDays } from "date-fns";

export const JANELA_TPP_DIAS = 30;
export const JANELA_EXIGENCIA_DIAS = 7;
export const JANELA_TAREFA_DIAS = 7;
export const LIMITE_VENCIDO_DIAS = 30;

export function diasAtePrazo(data: Date, agora = new Date()): number {
  return differenceInCalendarDays(data, agora);
}

export function limiteParaRenovacao(validade: Date, antecedenciaDias: number): Date {
  return subDays(validade, antecedenciaDias);
}
