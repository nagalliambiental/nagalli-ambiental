"use client";

import { useState } from "react";
import { List, Calendar as CalendarIcon, ChevronLeft, ChevronRight, ShieldCheck, Truck, Search, X } from "lucide-react";
import { format, differenceInDays, startOfMonth, endOfMonth, eachDayOfInterval, eachMonthOfInterval, isSameDay, isSameMonth, addMonths, addWeeks, addYears, startOfWeek, endOfWeek, startOfYear, endOfYear, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";
import { abreviarTipoLicenca } from "@/lib/constants";
import { JANELA_TPP_DIAS } from "@/lib/prazos-regras";

/** Janela de alerta de TPP (AutorizacaoTpp não possui alertaDias). */
function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function combina(texto: string, busca: string): boolean {
  const tokens = normalizar(busca).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const alvo = normalizar(texto);
  return tokens.every((t) => alvo.includes(t));
}

interface ProcessoPrazo {
  id: number;
  numProtocolo: string;
  numLicenca?: string | null;
  tipo: string;
  validade: string;
  alertaDias: number;
  orgao: { sigla: string };
  empreendimento: { apelido: string; cliente?: { apelido: string } };
}

interface ExigenciaPrazo {
  id: number;
  descricao: string;
  prazo: string;
  antecedenciaDias: number;
  processo: { id: number; numProtocolo: string; numLicenca?: string | null; tipo: string; orgao: { sigla: string }; empreendimento: { apelido: string; cliente: { apelido: string } } };
}

interface PgrsPrazo {
  id: number;
  numero: string | null;
  validade: string;
  alertaDias: number;
  empreendimento: { apelido: string };
}

interface TppPrazo {
  id: number;
  numero: string;
  validade: string;
  clienteApelido: string;
  empreendimentoApelido?: string | null;
}

type FiltroPrazo = "todos" | "vencidos" | "hoje" | "7dias" | "30dias";
type ReferenciaPrazo = "vencimento" | "inicio_protocolo";

function dataDeReferencia(data: string, antecedenciaDias: number, referencia: ReferenciaPrazo): Date {
  const vencimento = new Date(data);
  return referencia === "inicio_protocolo" ? subDays(vencimento, antecedenciaDias) : vencimento;
}

function pertenceAoFiltro(data: string, filtro: FiltroPrazo, antecedenciaDias: number, referencia: ReferenciaPrazo, de: string, ate: string): boolean {
  const dataReferencia = dataDeReferencia(data, antecedenciaDias, referencia);
  const dia = format(dataReferencia, "yyyy-MM-dd");
  if (de && dia < de) return false;
  if (ate && dia > ate) return false;
  if (filtro === "todos") return true;
  const dias = differenceInDays(dataReferencia, new Date());
  if (filtro === "vencidos") return dias < 0;
  if (filtro === "hoje") return dias === 0;
  if (filtro === "7dias") return dias > 0 && dias <= 7;
  return dias > 7 && dias <= 30;
}

function prioridadePrazo(data: Date, alertaDias: number): number {
  return differenceInDays(data, new Date()) <= alertaDias ? 0 : 1;
}

function ordenarPorPrioridade<T>(items: T[], getData: (item: T) => Date, getAlertaDias: (item: T) => number): T[] {
  return [...items].sort((a, b) => {
    const prioridade = prioridadePrazo(getData(a), getAlertaDias(a)) - prioridadePrazo(getData(b), getAlertaDias(b));
    return prioridade || getData(a).getTime() - getData(b).getTime();
  });
}

export function PrazosView({ processos, exigencias, pgrs = [], tpps = [] }: { processos: ProcessoPrazo[]; exigencias: ExigenciaPrazo[]; pgrs?: PgrsPrazo[]; tpps?: TppPrazo[] }) {
  const [view, setView] = useState<"lista" | "calendario">("lista");
  const [periodo, setPeriodo] = useState<"semana" | "mes" | "trimestre" | "semestre" | "ano">("mes");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroPrazo>("todos");
  const [referencia, setReferencia] = useState<ReferenciaPrazo>("vencimento");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");

  const processoFiltrados = processos.filter((p) =>
    combina([p.numLicenca || p.numProtocolo, p.numProtocolo, p.tipo, p.orgao.sigla, p.empreendimento.apelido, p.empreendimento.cliente?.apelido].filter(Boolean).join(" "), busca)
  );
  const exigenciasFiltradas = exigencias.filter((e) =>
    combina([e.descricao, e.processo.numLicenca || e.processo.numProtocolo, e.processo.tipo, e.processo.orgao.sigla, e.processo.empreendimento.apelido, e.processo.empreendimento.cliente.apelido].filter(Boolean).join(" "), busca)
  );
  const pgrsFiltrados = pgrs.filter((p) =>
    combina([p.numero || "", p.empreendimento.apelido].filter(Boolean).join(" "), busca)
  );
  const tppsFiltrados = tpps.filter((t) =>
    combina([t.numero, t.clienteApelido, t.empreendimentoApelido || ""].filter(Boolean).join(" "), busca)
  );
  const processosPorFiltro = processoFiltrados.filter((p) => pertenceAoFiltro(p.validade, filtro, p.alertaDias, referencia, de, ate));
  const exigenciasPorFiltro = exigenciasFiltradas.filter((e) => pertenceAoFiltro(e.prazo, filtro, e.antecedenciaDias, "vencimento", de, ate));
  const pgrsPorFiltro = pgrsFiltrados.filter((p) => pertenceAoFiltro(p.validade, filtro, p.alertaDias, "vencimento", de, ate));
  const tppsPorFiltro = tppsFiltrados.filter((t) => pertenceAoFiltro(t.validade, filtro, JANELA_TPP_DIAS, "vencimento", de, ate));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-500)]" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por número, empreendimento, cliente..."
            aria-label="Buscar prazos"
            className="focus-ring w-72 rounded-lg border border-[var(--color-paper-200)] bg-white px-9 py-2 text-sm text-[var(--color-ink-900)] placeholder:text-[var(--color-ink-500)]"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--color-ink-500)] hover:text-[var(--color-ink-900)]"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          onClick={() => setView("lista")}
          className={`focus-ring transition-brand flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${view === "lista" ? "bg-[var(--color-brand-500)] text-white" : "border border-[var(--color-paper-200)] text-[var(--color-ink-600)] hover:bg-[var(--color-paper-50)]"}`}
        >
          <List size={14} /> Lista
        </button>
        <button
          onClick={() => setView("calendario")}
          className={`focus-ring transition-brand flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${view === "calendario" ? "bg-[var(--color-brand-500)] text-white" : "border border-[var(--color-paper-200)] text-[var(--color-ink-600)] hover:bg-[var(--color-paper-50)]"}`}
        >
          <CalendarIcon size={14} /> Calendário
        </button>
        {view === "calendario" && (
          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value as typeof periodo)}
            className="focus-ring rounded-lg border border-[var(--color-paper-200)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--color-ink-700)]"
            aria-label="Período do calendário"
          >
            <option value="semana">Semana</option>
            <option value="mes">Mês</option>
            <option value="trimestre">Trimestre</option>
            <option value="semestre">Semestre</option>
            <option value="ano">Ano</option>
          </select>
        )}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Filtrar prazos por criticidade">
        {([
          ["todos", "Todos"],
          ["vencidos", "Vencidos"],
          ["hoje", "Hoje"],
          ["7dias", "Até 7 dias"],
          ["30dias", "Até 30 dias"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFiltro(value)}
            aria-pressed={filtro === value}
            className={`focus-ring rounded-full px-3 py-1.5 text-xs font-semibold ${filtro === value ? "bg-[var(--color-ink-900)] text-white" : "border border-[var(--color-paper-200)] text-[var(--color-ink-600)] hover:bg-[var(--color-paper-50)]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-paper-200)] bg-[var(--color-paper-50)] px-3 py-2">
        <div className="text-[11px] font-semibold text-[var(--color-ink-700)]">
          Referência
          <div className="mt-0.5 flex h-8 overflow-hidden rounded-lg border border-[var(--color-paper-200)] bg-white">
            {([
              ["vencimento", "Vencimento"],
              ["inicio_protocolo", "Iniciar protocolo"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={referencia === value}
                onClick={() => setReferencia(value)}
                className={`px-3 text-xs font-semibold transition-colors ${referencia === value ? "bg-[var(--color-brand-500)] text-white" : "text-[var(--color-ink-600)] hover:bg-[var(--color-paper-50)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="text-[11px] font-semibold text-[var(--color-ink-700)]">
          De
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="input-field mt-0.5 py-1.5 text-xs" />
        </label>
        <label className="text-[11px] font-semibold text-[var(--color-ink-700)]">
          Até
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="input-field mt-0.5 py-1.5 text-xs" />
        </label>
        <p className="max-w-md pb-1 text-[11px] text-[var(--color-ink-500)]">
          {referencia === "inicio_protocolo"
            ? "Licenças usam a antecedência cadastrada; os demais itens usam o próprio vencimento."
            : "Filtre por um período personalizado."}
        </p>
      </div>

      {view === "lista" ? (
        <ListView processos={processosPorFiltro} exigencias={exigenciasPorFiltro} pgrs={pgrsPorFiltro} tpps={tppsPorFiltro} referencia={referencia} />
      ) : (
        <CalendarView processos={processosPorFiltro} exigencias={exigenciasPorFiltro} pgrs={pgrsPorFiltro} tpps={tppsPorFiltro} periodo={periodo} referenciaData={referencia} />
      )}
    </div>
  );
}

function ListView({ processos, exigencias, pgrs, tpps, referencia }: { processos: ProcessoPrazo[]; exigencias: ExigenciaPrazo[]; pgrs: PgrsPrazo[]; tpps: TppPrazo[]; referencia: ReferenciaPrazo }) {
  const now = new Date();
  const processosOrdenados = ordenarPorPrioridade(processos, (p) => dataDeReferencia(p.validade, p.alertaDias, referencia), (p) => p.alertaDias);
  const exigenciasOrdenadas = ordenarPorPrioridade(exigencias, (e) => new Date(e.prazo), (e) => e.antecedenciaDias);
  const pgrsOrdenados = ordenarPorPrioridade(pgrs, (p) => new Date(p.validade), (p) => p.alertaDias);
  const tppsOrdenados = ordenarPorPrioridade(tpps, (t) => new Date(t.validade), () => JANELA_TPP_DIAS);

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <div>
        <h2 className="font-display text-base font-semibold text-[var(--color-ink-900)] mb-4 flex items-center gap-2">
          <CalendarIcon size={18} />
          Prazos de Licenças
        </h2>
        {processos.length > 0 ? (
          <div className="grid gap-3">
            {processosOrdenados.map((p) => {
              const validade = dataDeReferencia(p.validade, p.alertaDias, referencia);
              const diasRestantes = differenceInDays(validade, now);
              const isVencido = diasRestantes < 0;
              const isAlert = !isVencido && diasRestantes <= p.alertaDias;

              return (
                <div key={p.id} className={`shadow-card rounded-[var(--radius-card)] border bg-white p-4 ${isVencido ? "border-red-300 bg-red-50" : isAlert ? "border-amber-200 bg-amber-50" : "border-[var(--color-paper-200)]"}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link href={`/processos/${p.id}`} className="font-mono text-sm font-semibold text-[var(--color-brand-600)] hover:underline">{p.numLicenca || p.numProtocolo}</Link>
                        {isVencido && <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Vencido</span>}
                        {isAlert && !isVencido && <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Alerta</span>}
                      </div>
                      <div className="mt-1 text-xs text-[var(--color-ink-500)]">{abreviarTipoLicenca(p.tipo)} · {p.orgao.sigla} · {p.empreendimento.apelido}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className={`text-right text-sm font-semibold ${isVencido ? "text-red-700" : isAlert ? "text-amber-700" : "text-[var(--color-ink-700)]"}`}>
                        {format(validade, "dd/MM/yyyy", { locale: ptBR })}
                      </div>
                      <div className="text-xs text-[var(--color-ink-500)]">
                        {isVencido ? `Vencido há ${Math.abs(diasRestantes)} dias` : `${diasRestantes} dias restantes`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-[var(--color-ink-500)]">
            <p className="font-display text-base font-medium text-[var(--color-ink-900)]">Nenhum processo com prazo</p>
          </div>
        )}
      </div>

      <div>
        <h2 className="font-display text-base font-semibold text-[var(--color-ink-900)] mb-4 flex items-center gap-2">Exigências Pendentes</h2>

        {exigencias.length > 0 ? (
          <div className="grid gap-4">
            {exigenciasOrdenadas.map((e) => {
              const prazo = dataDeReferencia(e.prazo, e.antecedenciaDias, "vencimento");
              const diasRestantes = differenceInDays(prazo, now);
              const isVencido = diasRestantes < 0;
              const isUrgente = diasRestantes >= 0 && diasRestantes <= 7;

              return (
                <div key={e.id} className={`shadow-card rounded-[var(--radius-card)] border bg-white p-5 ${isVencido ? "border-red-300 bg-red-50" : isUrgente ? "border-amber-200" : "border-[var(--color-paper-200)]"}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-[var(--color-ink-900)]">{e.descricao}</h3>
                        {isVencido && <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Vencido</span>}
                        {isUrgente && !isVencido && <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Urgente</span>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--color-ink-500)]">
                        <span>Processo: <span className="font-mono text-[var(--color-ink-700)]">{e.processo.numLicenca || e.processo.numProtocolo}</span></span>
                        <span>Tipo: <span className="text-[var(--color-ink-700)]">{e.processo.tipo}</span></span>
                        <span>Órgão: <span className="text-[var(--color-ink-700)]">{e.processo.orgao.sigla}</span></span>
                        <span>Empreendimento: <span className="text-[var(--color-ink-700)]">{e.processo.empreendimento.apelido}</span></span>
                        <span>Cliente: <span className="text-[var(--color-ink-700)]">{e.processo.empreendimento.cliente.apelido}</span></span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className={`text-right ${isVencido ? "text-red-700" : "text-[var(--color-ink-700)]"}`}>
                        <p className="font-display text-lg font-semibold">{format(prazo, "dd/MM/yyyy", { locale: ptBR })}</p>
                        <p className="text-xs">{isVencido ? `Vencido há ${Math.abs(diasRestantes)} dias` : `${diasRestantes} dias restantes`}</p>
                      </div>
                      <Link href={`/processos/${e.processo.id}`} className="focus-ring transition-brand inline-flex items-center gap-1 rounded-lg border border-[var(--color-paper-200)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-ink-700)] hover:bg-[var(--color-paper-100)]">
                        Ver Licença
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-[var(--color-ink-500)]">
             <p className="font-display text-base font-medium text-[var(--color-ink-900)]">Todas as exigências foram cumpridas</p>
          </div>
        )}
      </div>

      <div className="lg:col-span-2">
        <h2 className="font-display text-base font-semibold text-[var(--color-ink-900)] mb-4 mt-2 flex items-center gap-2">
          <ShieldCheck size={18} />
          PGRS
        </h2>
        {pgrs.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pgrsOrdenados.map((p) => {
              const validade = dataDeReferencia(p.validade, p.alertaDias, "vencimento");
              const diasRestantes = differenceInDays(validade, now);
              const isVencido = diasRestantes < 0;
              const isAlert = !isVencido && diasRestantes <= p.alertaDias;

              return (
                <div key={p.id} className={`shadow-card rounded-[var(--radius-card)] border bg-white p-4 ${isVencido ? "border-red-300 bg-red-50" : isAlert ? "border-amber-200 bg-amber-50" : "border-[var(--color-paper-200)]"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link href={`/pgrs/${p.id}`} className="text-sm font-semibold text-[var(--color-brand-600)] hover:underline truncate">{p.empreendimento.apelido}</Link>
                        {isVencido && <span className="inline-flex shrink-0 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Vencido</span>}
                        {isAlert && !isVencido && <span className="inline-flex shrink-0 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Alerta</span>}
                      </div>
                      <div className="mt-1 text-xs text-[var(--color-ink-500)]">PGRS{p.numero ? ` · ${p.numero}` : ""}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className={`text-right text-sm font-semibold ${isVencido ? "text-red-700" : isAlert ? "text-amber-700" : "text-[var(--color-ink-700)]"}`}>
                        {format(validade, "dd/MM/yyyy", { locale: ptBR })}
                      </div>
                      <div className="text-xs text-[var(--color-ink-500)]">
                        {isVencido ? `Vencido há ${Math.abs(diasRestantes)} dias` : `${diasRestantes} dias restantes`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-[var(--color-ink-500)]">
             <p className="font-display text-base font-medium text-[var(--color-ink-900)]">Nenhum PGRS com prazo</p>
          </div>
        )}
      </div>

      <div className="lg:col-span-2">
        <h2 className="font-display text-base font-semibold text-[var(--color-ink-900)] mb-4 mt-2 flex items-center gap-2">
          <Truck size={18} />
          TPP
        </h2>
        {tpps.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tppsOrdenados.map((t) => {
              const validade = dataDeReferencia(t.validade, JANELA_TPP_DIAS, "vencimento");
              const diasRestantes = differenceInDays(validade, now);
              const isVencido = diasRestantes < 0;
              const isAlert = !isVencido && diasRestantes <= JANELA_TPP_DIAS;

              return (
                <div key={t.id} className={`shadow-card rounded-[var(--radius-card)] border bg-white p-4 ${isVencido ? "border-red-300 bg-red-50" : isAlert ? "border-amber-200 bg-amber-50" : "border-[var(--color-paper-200)]"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link href="/tpp" className="font-mono text-sm font-semibold text-[var(--color-brand-600)] hover:underline truncate">{t.numero}</Link>
                        {isVencido && <span className="inline-flex shrink-0 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Vencido</span>}
                        {isAlert && !isVencido && <span className="inline-flex shrink-0 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Alerta</span>}
                      </div>
                      <div className="mt-1 text-xs text-[var(--color-ink-500)] truncate">
                        {t.clienteApelido}{t.empreendimentoApelido ? ` · ${t.empreendimentoApelido}` : ""}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className={`text-right text-sm font-semibold ${isVencido ? "text-red-700" : isAlert ? "text-amber-700" : "text-[var(--color-ink-700)]"}`}>
                        {format(validade, "dd/MM/yyyy", { locale: ptBR })}
                      </div>
                      <div className="text-xs text-[var(--color-ink-500)]">
                        {isVencido ? `Vencido há ${Math.abs(diasRestantes)} dias` : `${diasRestantes} dias restantes`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-[var(--color-ink-500)]">
             <p className="font-display text-base font-medium text-[var(--color-ink-900)]">Nenhuma TPP com prazo</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CalendarView({ processos, exigencias, pgrs, tpps, periodo, referenciaData }: { processos: ProcessoPrazo[]; exigencias: ExigenciaPrazo[]; pgrs: PgrsPrazo[]; tpps: TppPrazo[]; periodo: "semana" | "mes" | "trimestre" | "semestre" | "ano"; referenciaData: ReferenciaPrazo }) {
  const now = new Date();
  const [referencia, setReferencia] = useState(() => startOfMonth(now));
  const inicio = periodo === "semana"
      ? startOfWeek(referencia, { weekStartsOn: 1 })
    : periodo === "mes"
      ? startOfMonth(referencia)
      : periodo === "trimestre"
        ? startOfMonth(new Date(referencia.getFullYear(), Math.floor(referencia.getMonth() / 3) * 3, 1))
        : periodo === "semestre"
          ? startOfMonth(new Date(referencia.getFullYear(), referencia.getMonth() < 6 ? 0 : 6, 1))
          : startOfYear(referencia);
  const fim = periodo === "semana"
      ? endOfWeek(referencia, { weekStartsOn: 1 })
    : periodo === "mes"
      ? endOfMonth(referencia)
      : periodo === "trimestre"
        ? endOfMonth(addMonths(inicio, 2))
        : periodo === "semestre"
          ? endOfMonth(addMonths(inicio, 5))
          : endOfYear(referencia);
  const days = eachDayOfInterval({ start: startOfWeek(inicio, { weekStartsOn: 1 }), end: endOfWeek(fim, { weekStartsOn: 1 }) });
  const meses = eachMonthOfInterval({ start: inicio, end: fim });
  const allEvents = [
     ...processos.map((p) => ({ date: dataDeReferencia(p.validade, p.alertaDias, referenciaData), label: `Lic: ${p.numLicenca || p.numProtocolo}`, href: `/processos/${p.id}`, vencido: differenceInDays(dataDeReferencia(p.validade, p.alertaDias, referenciaData), now) < 0 })),
     ...exigencias.map((e) => ({ date: dataDeReferencia(e.prazo, e.antecedenciaDias, "vencimento"), label: `Exig: ${e.descricao.substring(0, 30)}`, href: `/processos/${e.processo.id}`, vencido: differenceInDays(dataDeReferencia(e.prazo, e.antecedenciaDias, "vencimento"), now) < 0 })),
     ...pgrs.map((p) => ({ date: dataDeReferencia(p.validade, p.alertaDias, "vencimento"), label: `PGRS: ${p.empreendimento.apelido}`, href: `/pgrs/${p.id}`, vencido: differenceInDays(dataDeReferencia(p.validade, p.alertaDias, "vencimento"), now) < 0 })),
     ...tpps.map((t) => ({ date: dataDeReferencia(t.validade, JANELA_TPP_DIAS, "vencimento"), label: `TPP: ${t.numero}`, href: `/tpp/${t.id}`, vencido: differenceInDays(dataDeReferencia(t.validade, JANELA_TPP_DIAS, "vencimento"), now) < 0 })),
  ];
  const eventos = (d: Date) => allEvents.filter((e) => isSameDay(e.date, d));
  const eventosMes = (d: Date) => allEvents.filter((e) => isSameMonth(e.date, d));
  const deslocar = (valor: number) => setReferencia((r) => periodo === "semana" ? addWeeks(r, valor) : periodo === "ano" ? addYears(r, valor) : addMonths(r, valor * (periodo === "trimestre" ? 3 : periodo === "semestre" ? 6 : 1)));
  const titulo = periodo === "semana" ? `${format(inicio, "dd/MM")} – ${format(fim, "dd/MM/yyyy")}` : periodo === "mes" ? format(referencia, "MMMM 'de' yyyy", { locale: ptBR }) : periodo === "trimestre" ? `${Math.floor(inicio.getMonth() / 3) + 1}º trimestre de ${inicio.getFullYear()}` : periodo === "semestre" ? `${inicio.getMonth() === 0 ? "1º" : "2º"} semestre de ${inicio.getFullYear()}` : String(inicio.getFullYear());
   const dayNames = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

  return (
     <div className="shadow-card overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-paper-200)] bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <button type="button" onClick={() => deslocar(-1)} aria-label="Período anterior" className="focus-ring rounded-lg border border-[var(--color-paper-200)] px-3 py-1.5 text-sm hover:bg-[var(--color-paper-100)]"><ChevronLeft size={16} /></button>
        <h2 className="font-display text-base font-semibold capitalize">{titulo}</h2>
        <div className="flex items-center gap-2">
          {(inicio > now || fim < now) && <button type="button" onClick={() => setReferencia(startOfMonth(now))} className="focus-ring rounded-lg border border-[var(--color-paper-200)] px-3 py-1.5 text-sm hover:bg-[var(--color-paper-100)]">Hoje</button>}
          <button type="button" onClick={() => deslocar(1)} aria-label="Próximo período" className="focus-ring rounded-lg border border-[var(--color-paper-200)] px-3 py-1.5 text-sm hover:bg-[var(--color-paper-100)]"><ChevronRight size={16} /></button>
        </div>
      </div>

      {periodo === "ano" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {meses.map((mes) => {
            const itens = eventosMes(mes);
            return <div key={mes.toISOString()} className="rounded-lg border border-[var(--color-paper-200)] p-3"><h3 className="mb-2 text-sm font-semibold capitalize">{format(mes, "MMMM", { locale: ptBR })}</h3>{itens.length === 0 ? <p className="text-xs text-[var(--color-ink-400)]">Sem prazos</p> : <div className="space-y-1">{itens.map((e, i) => <a key={i} href={e.href} className={`block truncate rounded px-2 py-1 text-xs ${e.vencido ? "bg-red-100 text-red-700" : "bg-[var(--color-brand-50)] text-[var(--color-brand-700)]"}`}>{format(e.date, "dd/MM")} · {e.label}</a>)}</div>}</div>;
          })}
        </div>
      ) : periodo === "trimestre" || periodo === "semestre" ? (
        <div className="space-y-6">
          {meses.map((mes) => {
            const inicioMes = startOfMonth(mes);
            const fimMes = endOfMonth(mes);
             const diasMes = eachDayOfInterval({ start: startOfWeek(inicioMes, { weekStartsOn: 1 }), end: endOfWeek(fimMes, { weekStartsOn: 1 }) });
            return (
              <div key={mes.toISOString()}>
                <h3 className="mb-2 border-b border-[var(--color-paper-200)] pb-2 font-display text-sm font-semibold capitalize text-[var(--color-ink-800)]">
                  {format(mes, "MMMM 'de' yyyy", { locale: ptBR })}
                </h3>
                <div className="grid grid-cols-7 gap-px bg-[var(--color-paper-200)]">
                  {dayNames.map((name) => <div key={name} className="bg-[var(--color-paper-50)] p-2 text-center text-xs font-medium">{name}</div>)}
                  {diasMes.map((day) => {
                    const items = eventos(day);
                    return <div key={day.toISOString()} className={`min-h-[72px] bg-white p-1.5 ${isSameDay(day, now) ? "ring-2 ring-inset ring-[var(--color-brand-500)]" : ""}`}><div className="mb-1 text-xs font-medium">{format(day, "d")}</div>{items.slice(0, 3).map((e, i) => <a key={i} href={e.href} className={`mb-0.5 block truncate rounded px-1 py-0.5 text-[10px] ${e.vencido ? "bg-red-100 text-red-700" : "bg-[var(--color-brand-50)] text-[var(--color-brand-700)]"}`}>{e.label}</a>)}{items.length > 3 && <div className="text-[10px] text-[var(--color-ink-400)]">+{items.length - 3} mais</div>}</div>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-px bg-[var(--color-paper-200)]">
          {dayNames.map((name) => <div key={name} className="bg-[var(--color-paper-50)] p-2 text-center text-xs font-medium">{name}</div>)}
          {days.map((day) => { const items = eventos(day); return <div key={day.toISOString()} className={`min-h-[80px] bg-white p-1.5 ${isSameDay(day, now) ? "ring-2 ring-inset ring-[var(--color-brand-500)]" : ""}`}><div className="mb-1 text-xs font-medium">{format(day, "d")}</div>{items.slice(0, 3).map((e, i) => <a key={i} href={e.href} className={`mb-0.5 block truncate rounded px-1 py-0.5 text-[10px] ${e.vencido ? "bg-red-100 text-red-700" : "bg-[var(--color-brand-50)] text-[var(--color-brand-700)]"}`}>{e.label}</a>)}{items.length > 3 && <div className="text-[10px] text-[var(--color-ink-400)]">+{items.length - 3} mais</div>}</div>; })}
        </div>
      )}
    </div>
  );
}
