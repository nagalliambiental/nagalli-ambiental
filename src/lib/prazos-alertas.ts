import { prisma } from "@/lib/prisma";
import { differenceInDays } from "date-fns";
import {
  JANELA_EXIGENCIA_DIAS,
  JANELA_TAREFA_DIAS,
  JANELA_TPP_DIAS,
  LIMITE_VENCIDO_DIAS,
} from "@/lib/prazos-regras";

/** Janela fixa de alerta de TPP (AutorizacaoTpp não tem alertaDias). */
/**
 * Notificação de vencimento é criada UMA única vez por (tipo, mensagem).
 * Diferente do dedupe de notificacoes.ts, vale para notificações já lidas —
 * a mensagem é estável (usa a data, não a contagem de dias), então não repete
 * todo dia enquanto o item estiver na janela de alerta.
 */
async function jaNotificada(tipo: string, mensagem: string, destinatarioUsuarioId: number | null = null): Promise<boolean> {
  const ja = await prisma.notificacao.findFirst({
    where: { tipo, mensagem, destinatarioUsuarioId },
    select: { id: true },
  });
  return !!ja;
}

async function notificar(params: {
  tipo: string;
  mensagem: string;
  url: string;
}): Promise<boolean> {
  if (await jaNotificada(params.tipo, params.mensagem)) return false;
  await prisma.notificacao.create({
    data: { tipo: params.tipo, mensagem: params.mensagem, url: params.url },
  });
  return true;
}

function dataCurta(d: Date): string {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/**
 * Percorre licenças (processos), PGRS, TPP e exigências e cria notificações
 * no sino para os itens que entram/estão na janela de alerta ou venceram
 * recentemente. Executada pelo cron diário (/api/cron/diario).
 */
export async function gerarAlertasDeVencimento(): Promise<{ criados: number; verificados: number }> {
  const hoje = new Date();
  let criados = 0;
  let verificados = 0;

  const adicionar = async (p: { tipo: string; mensagem: string; url: string }) => {
    verificados++;
    if (await notificar(p)) criados++;
  };

  // --- Licenças (processos com validade) ---
  const processos = await prisma.processo.findMany({
    where: { ativo: true, validade: { not: null }, renovacaoPendente: false, status: { not: "em_renovacao" } },
    select: {
      id: true,
      numProtocolo: true,
      numLicenca: true,
      tipo: true,
      validade: true,
      alertaDias: true,
      empreendimento: { select: { apelido: true } },
    },
  });
  for (const p of processos) {
    const dias = differenceInDays(p.validade!, hoje);
    if (dias > p.alertaDias || dias < -LIMITE_VENCIDO_DIAS) continue;
    const rotulo = p.numLicenca || p.numProtocolo;
    const verbo = dias < 0 ? "venceu em" : "vence em";
    await adicionar({
      tipo: "vencimento_licenca",
      mensagem: `Licença ${rotulo} (${p.tipo}) — ${p.empreendimento.apelido} ${verbo} ${dataCurta(p.validade!)}`,
      url: `/processos/${p.id}`,
    });
  }

  // --- PGRS ---
  const pgrs = await prisma.pgrs.findMany({
    where: { ativo: true, validade: { not: null } },
    select: {
      id: true,
      numero: true,
      validade: true,
      alertaDias: true,
      empreendimento: { select: { apelido: true } },
    },
  });
  for (const p of pgrs) {
    const dias = differenceInDays(p.validade!, hoje);
    if (dias > p.alertaDias || dias < -LIMITE_VENCIDO_DIAS) continue;
    const rotulo = p.numero || p.empreendimento.apelido;
    const verbo = dias < 0 ? "venceu em" : "vence em";
    await adicionar({
      tipo: "vencimento_pgrs",
      mensagem: `PGRS ${rotulo} — ${p.empreendimento.apelido} ${verbo} ${dataCurta(p.validade!)}`,
      url: `/pgrs/${p.id}`,
    });
  }

  // --- TPP ---
  const tpps = await prisma.autorizacaoTpp.findMany({
    where: { ativo: true },
    select: {
      id: true,
      numero: true,
      dataValidade: true,
      cliente: { select: { apelido: true } },
    },
  });
  for (const t of tpps) {
    const dias = differenceInDays(t.dataValidade, hoje);
    if (dias > JANELA_TPP_DIAS || dias < -LIMITE_VENCIDO_DIAS) continue;
    const verbo = dias < 0 ? "venceu em" : "vence em";
    await adicionar({
      tipo: "vencimento_tpp",
      mensagem: `TPP ${t.numero} — ${t.cliente.apelido} ${verbo} ${dataCurta(t.dataValidade)}`,
      url: `/tpp`,
    });
  }

  // --- Exigências pendentes ---
  const exigencias = await prisma.exigencia.findMany({
      where: {
        cumprida: false,
        ativo: true,
        processo: { ativo: true, renovacaoPendente: false, status: { not: "em_renovacao" } },
      },
    select: {
      id: true,
      descricao: true,
      prazo: true,
      processo: {
        select: {
          id: true,
          numProtocolo: true,
          numLicenca: true,
          empreendimento: { select: { apelido: true } },
        },
      },
    },
  });
  for (const e of exigencias) {
    const dias = differenceInDays(e.prazo, hoje);
    if (dias > JANELA_EXIGENCIA_DIAS || dias < -LIMITE_VENCIDO_DIAS) continue;
    const descricao = e.descricao.length > 60 ? `${e.descricao.slice(0, 60)}…` : e.descricao;
    const rotulo = e.processo.numLicenca || e.processo.numProtocolo;
    const verbo = dias < 0 ? "venceu em" : "vence em";
    await adicionar({
      tipo: "vencimento_exigencia",
      mensagem: `Exigência "${descricao}" — processo ${rotulo} ${verbo} ${dataCurta(e.prazo)}`,
      url: `/processos/${e.processo.id}`,
    });
  }

  // --- Tarefas ---
  const tarefas = await prisma.tarefa.findMany({
    where: {
      ativo: true,
      status: { not: "concluida" },
      prazoFinal: { not: null },
      substatus: null,
    },
    select: {
      id: true,
      titulo: true,
      prazoFinal: true,
      alertaPrazoFinal: true,
      responsavel: { select: { usuarioId: true, nome: true } },
      responsaveisAdicionais: { select: { responsavel: { select: { usuarioId: true } } } },
    },
  });
  for (const t of tarefas) {
    const dias = differenceInDays(t.prazoFinal!, hoje);
    const janela = Math.max(t.alertaPrazoFinal || JANELA_TAREFA_DIAS, JANELA_TAREFA_DIAS);
    if (dias > janela || dias < -LIMITE_VENCIDO_DIAS) continue;
    const destinatarios = new Set<number>();
    if (t.responsavel.usuarioId) destinatarios.add(t.responsavel.usuarioId);
    for (const extra of t.responsaveisAdicionais) {
      if (extra.responsavel.usuarioId) destinatarios.add(extra.responsavel.usuarioId);
    }
    const verbo = dias < 0 ? "venceu em" : "vence em";
    for (const destinatarioUsuarioId of destinatarios) {
      const mensagem = `Tarefa "${t.titulo}" ${verbo} ${dataCurta(t.prazoFinal!)}`;
      if (await jaNotificada("vencimento_tarefa", mensagem, destinatarioUsuarioId)) continue;
      await prisma.notificacao.create({
        data: {
          tipo: "vencimento_tarefa",
          mensagem,
          url: `/tarefas/${t.id}`,
          tarefaId: t.id,
          destinatarioUsuarioId,
          dataEvento: t.prazoFinal,
        },
      });
      criados++;
      verificados++;
    }
  }

  return { criados, verificados };
}
