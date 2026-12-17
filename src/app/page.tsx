import Link from "next/link";
import { Building2, CalendarClock, Plus, FileCheck2, FileSpreadsheet, LayoutDashboard, AlertTriangle, Truck, ShieldCheck, ListTodo } from "lucide-react";
import { Topbar } from "@/components/Topbar";
import { StatCard } from "@/components/StatCard";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { STATUS_TAREFA } from "@/lib/constants";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTrimestreAtual, getDiasFimTrimestre } from "@/lib/dmr-parser";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JANELA_TPP_DIAS } from "@/lib/prazos-regras";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const ROTULO_STATUS_TAREFA: Record<string, string> = {
  nao_iniciado: "Não iniciado",
  em_andamento: "Em andamento",
  para_revisao: "Para revisão",
  concluida: "Concluída",
};

const ROTULO_PRIORIDADE: Record<string, string> = {
  urgente: "Urgente",
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

const COR_PRIORIDADE: Record<string, string> = {
  urgente: "bg-red-100 text-red-700",
  alta: "bg-amber-100 text-amber-800",
  media: "bg-[var(--color-brand-50)] text-[var(--color-brand-600)]",
  baixa: "bg-[var(--color-paper-100)] text-[var(--color-ink-500)]",
};

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const usuarioId = session.user?.id ? Number(session.user.id) : null;

  const [
    totalProcessos,
    totalClientes,
    totalEmpreendimentos,
    exigenciasPendentes,
    processosComValidade,
    exigenciasComPrazo,
    tppsComValidade,
    pgrsAtivos,
    minhasTarefasTotal,
    minhasTarefas,
  ] = await Promise.all([
     prisma.processo.count({ where: { ativo: true } }),
    prisma.cliente.count(),
    prisma.empreendimento.count(),
     prisma.exigencia.count({ where: { ativo: true, cumprida: false, processo: { ativo: true, renovacaoPendente: false, status: { not: "em_renovacao" } } } }),
    prisma.processo.findMany({
       where: { validade: { not: null }, ativo: true, renovacaoPendente: false, status: { not: "em_renovacao" } },
      include: { empreendimento: { select: { apelido: true } }, orgao: { select: { sigla: true } } },
      orderBy: { validade: "asc" },
    }),
    prisma.exigencia.findMany({
        where: { ativo: true, cumprida: false, processo: { ativo: true, renovacaoPendente: false, status: { not: "em_renovacao" } } },
      include: { processo: { select: { id: true, numProtocolo: true, numLicenca: true, empreendimento: { select: { apelido: true } } } } },
      orderBy: { prazo: "asc" },
    }),
    prisma.autorizacaoTpp.findMany({
      where: { ativo: true },
      include: {
        cliente: { select: { apelido: true } },
        empreendimento: { select: { apelido: true } },
      },
      orderBy: { dataValidade: "asc" },
    }),
    prisma.pgrs.findMany({
      where: { ativo: true },
      include: { empreendimento: { select: { apelido: true } } },
      orderBy: { validade: "asc" },
    }),
    prisma.tarefa.count({
      where: {
        ativo: true,
        status: { not: STATUS_TAREFA.CONCLUIDA },
        OR: [
          { responsavel: { usuarioId: usuarioId ?? -1 } },
          { responsaveisAdicionais: { some: { responsavel: { usuarioId: usuarioId ?? -1 } } } },
        ],
      },
    }),
    prisma.tarefa.findMany({
      where: {
        ativo: true,
        status: { not: STATUS_TAREFA.CONCLUIDA },
        OR: [
          { responsavel: { usuarioId: usuarioId ?? -1 } },
          { responsaveisAdicionais: { some: { responsavel: { usuarioId: usuarioId ?? -1 } } } },
        ],
      },
      orderBy: [{ prazoFinal: { sort: "asc", nulls: "last" } }, { criadoEm: "desc" }],
      take: 6,
      select: {
        id: true,
        titulo: true,
        status: true,
        substatus: true,
        substatusMotivo: true,
        aguardandoDesde: true,
        prazoFinal: true,
        prioridade: true,
        empreendimento: { select: { apelido: true } },
      },
    }),
  ]);

  const hoje = new Date();

  const alertasProcessos = processosComValidade
    .filter((p) => p.validade && differenceInDays(p.validade, hoje) <= p.alertaDias)
    .map((p) => ({
      id: p.id,
      tipo: p.tipo,
      numProtocolo: p.numProtocolo,
      numLicenca: p.numLicenca,
      apelido: p.empreendimento.apelido,
      orgao: p.orgao.sigla,
      validade: p.validade!,
      diasRestantes: differenceInDays(p.validade!, hoje),
    }));

  const alertasExigencias = exigenciasComPrazo
    .filter((e) => differenceInDays(e.prazo, hoje) <= 7)
    .map((e) => ({
      id: e.id,
      descricao: e.descricao,
      processoId: e.processo.id,
      licenca: e.processo.numLicenca || e.processo.numProtocolo,
      apelido: e.processo.empreendimento.apelido,
      prazo: e.prazo,
      diasRestantes: differenceInDays(e.prazo, hoje),
    }));

  const totalAlertas = alertasProcessos.length + alertasExigencias.length;
  const diasDMR = getDiasFimTrimestre();
  const trimestre = getTrimestreAtual();
  const dmrUrgente = diasDMR <= 20;
  const tppAlertas = tppsComValidade.filter((t) => differenceInDays(t.dataValidade, hoje) <= JANELA_TPP_DIAS);
  const tppVencidas = tppAlertas.filter((t) => differenceInDays(t.dataValidade, hoje) < 0).length;
  const tppAVencer = tppAlertas.length - tppVencidas;
  const tppPrecisaAtencao = tppAlertas.length > 0;
  const pgrsComValidade = pgrsAtivos.filter((p) => p.validade);
  const pgrsAlertas = pgrsComValidade.filter((p) => p.validade && differenceInDays(p.validade, hoje) <= p.alertaDias);
  const pgrsVencidos = pgrsAlertas.filter((p) => p.validade && differenceInDays(p.validade, hoje) < 0).length;
  const pgrsAVencer = pgrsAlertas.length - pgrsVencidos;
  const pgrsPrecisaAtencao = pgrsAlertas.length > 0;
  const diasDosPrazos = [
    ...processosComValidade.filter((p) => p.validade).map((p) => differenceInDays(p.validade!, hoje)),
    ...exigenciasComPrazo.map((e) => differenceInDays(e.prazo, hoje)),
    ...tppsComValidade.map((t) => differenceInDays(t.dataValidade, hoje)),
    ...pgrsComValidade.filter((p) => p.validade).map((p) => differenceInDays(p.validade!, hoje)),
  ];
  const resumoPrazos = {
    vencidos: diasDosPrazos.filter((dias) => dias < 0).length,
    hoje: diasDosPrazos.filter((dias) => dias === 0).length,
    proximos7: diasDosPrazos.filter((dias) => dias > 0 && dias <= 7).length,
    proximos30: diasDosPrazos.filter((dias) => dias > 7 && dias <= 30).length,
  };

  return (
    <>
      <Breadcrumbs items={[{ label: "Dashboard" }]} />
      <Topbar
        icon={LayoutDashboard}
        title="Dashboard"
        subtitle="Visao geral das licencas e cadastros"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/clientes/novo" className="focus-ring transition-brand flex items-center gap-2 rounded-[var(--radius-card)] bg-[var(--color-brand-500)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-brand-600)]">
              <Plus size={16} strokeWidth={2.5} />
              Novo cliente
            </Link>
            <Link href="/processos/novo" className="focus-ring transition-brand flex items-center gap-2 rounded-[var(--radius-card)] bg-[var(--color-river-700)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-river-500)]">
              <Plus size={16} strokeWidth={2.5} />
              Novo processo
            </Link>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Vencidos", value: resumoPrazos.vencidos, tone: "border-red-200 bg-red-50 text-red-800" },
          { label: "Vencem hoje", value: resumoPrazos.hoje, tone: "border-amber-200 bg-amber-50 text-amber-800" },
          { label: "Próximos 7 dias", value: resumoPrazos.proximos7, tone: "border-[var(--color-river-300)] bg-[var(--color-river-100)] text-[var(--color-river-700)]" },
          { label: "Próximos 30 dias", value: resumoPrazos.proximos30, tone: "border-[var(--color-brand-200)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]" },
        ].map((item) => (
          <Link key={item.label} href="/prazos" className={`focus-ring rounded-[var(--radius-card)] border p-4 transition-brand hover:-translate-y-0.5 ${item.tone}`}>
            <span className="block text-xs font-semibold">{item.label}</span>
            <strong className="mt-1 block font-display text-2xl tabular-nums">{item.value}</strong>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/processos" className="block h-full">
          <StatCard label="Licencas Ativas" value={totalProcessos} icon={FileCheck2} accent="brand" />
        </Link>
        <Link href="/clientes" className="block h-full">
          <StatCard label="Clientes" value={totalClientes} icon={Building2} accent="river" />
        </Link>
        <Link href="/empreendimentos" className="block h-full">
          <StatCard label="Empreendimentos" value={totalEmpreendimentos} icon={Building2} accent="brand" />
        </Link>
        <Link href="/prazos" className="block h-full">
          <StatCard label="Exigencias Pendentes" value={exigenciasPendentes} icon={CalendarClock} accent={exigenciasPendentes > 0 ? "river" : "brand"} />
        </Link>
      </div>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-paper-200)] bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-[var(--color-brand-50)] p-2">
              <ListTodo size={18} className="text-[var(--color-brand-600)]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--color-ink-900)]">
                Minhas tarefas ({minhasTarefasTotal})
              </p>
              <p className="text-xs text-[var(--color-ink-500)]">
                Somente tarefas atribuídas a você · o módulo Tarefas mostra as de todos
              </p>
            </div>
          </div>
          <Link
            href="/tarefas"
            className="focus-ring transition-brand rounded-lg bg-[var(--color-brand-500)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-brand-600)]"
          >
            Ver todas
          </Link>
        </div>
        {minhasTarefas.length > 0 ? (
          <div className="mt-4 space-y-2">
            {minhasTarefas.map((t) => {
              const dias = t.prazoFinal ? differenceInDays(t.prazoFinal, hoje) : null;
              const aguardando = !!t.substatus;
              const diasEspera = aguardando && t.aguardandoDesde ? differenceInDays(hoje, t.aguardandoDesde) : 0;
              return (
                <Link
                  key={t.id}
                  href={`/tarefas/${t.id}`}
                  className="focus-ring transition-brand flex items-center justify-between rounded-lg border border-[var(--color-paper-200)] bg-white p-3 hover:bg-[var(--color-paper-50)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--color-ink-900)]">{t.titulo}</p>
                    <p className="text-xs text-[var(--color-ink-500)]">
                      {ROTULO_STATUS_TAREFA[t.status] ?? t.status}
                      {t.empreendimento ? ` · ${t.empreendimento.apelido}` : ""}
                      <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${COR_PRIORIDADE[t.prioridade] ?? "bg-[var(--color-paper-100)] text-[var(--color-ink-500)]"}`}>
                        {ROTULO_PRIORIDADE[t.prioridade] ?? t.prioridade}
                      </span>
                    </p>
                  </div>
                  <div
                    className={`shrink-0 text-right text-xs font-semibold ${
                      aguardando
                        ? "text-amber-700"
                        : dias === null
                          ? "text-[var(--color-ink-400)]"
                          : dias < 0
                            ? "text-red-700"
                            : dias <= 3
                              ? "text-amber-700"
                              : "text-[var(--color-brand-600)]"
                    }`}
                  >
                    {t.prazoFinal ? format(t.prazoFinal, "dd/MM", { locale: ptBR }) : "Sem prazo"}
                    {aguardando ? (
                      <div title={t.substatusMotivo ?? undefined}>Aguardando{diasEspera > 0 ? ` há ${diasEspera}d` : ""}</div>
                    ) : (
                      dias !== null && <div>{dias < 0 ? `${Math.abs(dias)}d atraso` : `${dias}d`}</div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-[var(--color-paper-200)] bg-[var(--color-paper-50)] p-6 text-center">
            <p className="text-sm text-[var(--color-ink-500)]">
              Nenhuma tarefa aberta atribuída a você.
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-4">
        <div className={`rounded-[var(--radius-card)] border p-5 ${dmrUrgente ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`rounded-full p-2 ${dmrUrgente ? "bg-red-100" : "bg-amber-100"}`}>
                <FileSpreadsheet size={18} className={dmrUrgente ? "text-red-700" : "text-amber-700"} />
              </div>
              <div>
                <p className={`text-sm font-medium ${dmrUrgente ? "text-red-900" : "text-amber-900"}`}>
                  DMR — {trimestre.label}
                </p>
                <p className={`text-xs ${dmrUrgente ? "text-red-700" : "text-amber-700"}`}>
                  {diasDMR <= 0
                    ? "Trimestre encerrado! Regularize as pendencias."
                    : `Faltam ${diasDMR} dia(s) para o fim do trimestre.`}
                </p>
              </div>
            </div>
            <Link href="/dmr" className={`focus-ring transition-brand rounded-lg px-3 py-1.5 text-xs font-medium text-white ${dmrUrgente ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700"}`}>
              Ver
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {totalAlertas > 0 && (
            <div className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-red-100 p-2">
                    <AlertTriangle size={18} className="text-red-700" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-red-900">Alertas de prazos ({totalAlertas})</p>
                    <p className="text-xs text-red-700">Licencas e exigencias com vencimento proximo</p>
                  </div>
                </div>
                <Link href="/prazos" className="focus-ring transition-brand rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700">
                  Ver todos
                </Link>
              </div>
              <div className="mt-4 space-y-2">
                {alertasProcessos.slice(0, 4).map((a) => (
                  <Link key={`p-${a.id}`} href={`/processos/${a.id}`} className={`focus-ring transition-brand flex items-center justify-between rounded-lg border bg-white p-3 ${a.diasRestantes < 0 ? "border-red-300" : "border-amber-200"}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-ink-900)]">{a.tipo} -- {a.apelido}</p>
                      <p className="text-xs text-[var(--color-ink-500)]">{a.numLicenca ? `${a.numLicenca}` : a.numProtocolo} · {a.orgao}</p>
                    </div>
                    <div className={`shrink-0 text-right text-xs font-semibold ${a.diasRestantes < 0 ? "text-red-700" : "text-amber-700"}`}>
                      {format(a.validade, "dd/MM", { locale: ptBR })}
                      <div>{a.diasRestantes < 0 ? `${Math.abs(a.diasRestantes)}d atraso` : `${a.diasRestantes}d`}</div>
                    </div>
                  </Link>
                ))}
                {alertasExigencias.slice(0, 4).map((a) => (
                  <Link key={`e-${a.id}`} href={`/processos/${a.processoId}`} className={`focus-ring transition-brand flex items-center justify-between rounded-lg border bg-white p-3 ${a.diasRestantes < 0 ? "border-red-300" : "border-amber-200"}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-ink-900)]">{a.descricao}</p>
                      <p className="text-xs text-[var(--color-ink-500)]">{a.licenca} · {a.apelido}</p>
                    </div>
                    <div className={`shrink-0 text-right text-xs font-semibold ${a.diasRestantes < 0 ? "text-red-700" : "text-amber-700"}`}>
                      {format(a.prazo, "dd/MM", { locale: ptBR })}
                      <div>{a.diasRestantes < 0 ? `${Math.abs(a.diasRestantes)}d atraso` : `${a.diasRestantes}d`}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {tppsComValidade.length > 0 && (
            <div className={`rounded-[var(--radius-card)] border p-5 ${tppPrecisaAtencao ? "border-red-200 bg-red-50" : "border-[var(--color-paper-200)] bg-white"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`rounded-full p-2 ${tppPrecisaAtencao ? "bg-red-100" : "bg-[var(--color-brand-50)]"}`}>
                    <Truck size={18} className={tppPrecisaAtencao ? "text-red-700" : "text-[var(--color-brand-600)]"} />
                  </div>
                  <div>
                    <p className={`text-sm font-medium ${tppPrecisaAtencao ? "text-red-900" : "text-[var(--color-ink-900)]"}`}>
                      TPP — Produtos Perigosos ({tppsComValidade.length})
                    </p>
                    <p className={`text-xs ${tppPrecisaAtencao ? "text-red-700" : "text-[var(--color-ink-500)]"}`}>
                      {tppPrecisaAtencao
                        ? `${tppVencidas} vencida(s) · ${tppAVencer} a vencer em 15 dias`
                        : "Todas as autorizacoes vigentes"}
                    </p>
                  </div>
                </div>
                <Link href="/tpp" className={`focus-ring transition-brand rounded-lg px-3 py-1.5 text-xs font-medium text-white ${tppPrecisaAtencao ? "bg-red-600 hover:bg-red-700" : "bg-[var(--color-river-700)] hover:bg-[var(--color-river-500)]"}`}>
                  Ver
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {tppsComValidade.slice(0, 4).map((t) => {
                  const diff = differenceInDays(t.dataValidade, hoje);
                  return (
                    <Link key={t.id} href={`/tpp/${t.id}`} className="focus-ring transition-brand flex items-center justify-between rounded-lg border bg-white p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--color-ink-900)]">{t.cliente.apelido}</p>
                        <p className="truncate text-xs text-[var(--color-ink-500)]">TPP {t.numero} · {t.empreendimento?.apelido || "—"}</p>
                      </div>
                      <div className={`shrink-0 text-right text-xs font-semibold ${diff < 0 ? "text-red-700" : diff <= 15 ? "text-amber-700" : "text-[var(--color-brand-600)]"}`}>
                        {format(t.dataValidade, "dd/MM", { locale: ptBR })}
                        <div>{diff < 0 ? `${Math.abs(diff)}d atraso` : diff <= 15 ? `${diff}d` : "OK"}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className={`rounded-[var(--radius-card)] border p-5 ${pgrsPrecisaAtencao ? "border-red-200 bg-red-50" : "border-[var(--color-paper-200)] bg-white"}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`rounded-full p-2 ${pgrsPrecisaAtencao ? "bg-red-100" : "bg-[var(--color-brand-50)]"}`}>
                  <ShieldCheck size={18} className={pgrsPrecisaAtencao ? "text-red-700" : "text-[var(--color-brand-600)]"} />
                </div>
                <div>
                  <p className={`text-sm font-medium ${pgrsPrecisaAtencao ? "text-red-900" : "text-[var(--color-ink-900)]"}`}>
                    PGRS ({pgrsAtivos.length})
                  </p>
                  <p className={`text-xs ${pgrsPrecisaAtencao ? "text-red-700" : "text-[var(--color-ink-500)]"}`}>
                    {pgrsAtivos.length === 0
                      ? "Nenhum PGRS cadastrado"
                      : pgrsPrecisaAtencao
                        ? `${pgrsVencidos} vencido(s) · ${pgrsAVencer} em alerta`
                        : "Todos os PGRS vigentes"}
                  </p>
                </div>
              </div>
              <Link href={pgrsAtivos.length === 0 ? "/pgrs/novo" : "/pgrs"} className={`focus-ring transition-brand rounded-lg px-3 py-1.5 text-xs font-medium text-white ${pgrsPrecisaAtencao ? "bg-red-600 hover:bg-red-700" : "bg-[var(--color-river-700)] hover:bg-[var(--color-river-500)]"}`}>
                {pgrsAtivos.length === 0 ? "Cadastrar" : "Ver"}
              </Link>
            </div>
            {pgrsComValidade.length > 0 ? (
              <div className="mt-3 space-y-2">
                {pgrsComValidade.slice(0, 4).map((p) => {
                  const diff = differenceInDays(p.validade!, hoje);
                  return (
                    <Link key={p.id} href={`/pgrs/${p.id}`} className="focus-ring transition-brand flex items-center justify-between rounded-lg border bg-white p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--color-ink-900)]">{p.empreendimento.apelido}</p>
                        <p className="truncate text-xs text-[var(--color-ink-500)]">{p.numero || "PGRS"} · {p.orgao || "—"}</p>
                      </div>
                      <div className={`shrink-0 text-right text-xs font-semibold ${diff < 0 ? "text-red-700" : diff <= p.alertaDias ? "text-amber-700" : "text-[var(--color-brand-600)]"}`}>
                        {format(p.validade!, "dd/MM", { locale: ptBR })}
                        <div>{diff < 0 ? `${Math.abs(diff)}d atraso` : diff <= p.alertaDias ? `${diff}d` : "OK"}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-[var(--color-paper-200)] bg-[var(--color-paper-50)] p-6 text-center">
                <p className="text-sm text-[var(--color-ink-500)]">Cadastre o PGRS para acompanhar validade e deferimento</p>
                <Link href="/pgrs/novo" className="focus-ring transition-brand mt-3 inline-flex items-center gap-2 rounded-lg bg-[var(--color-brand-500)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-brand-600)]">
                  Cadastrar PGRS
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
