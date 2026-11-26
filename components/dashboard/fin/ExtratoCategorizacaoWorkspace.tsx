"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { FileUp, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { DashboardDataTableShell } from "@/components/dashboard/DashboardDataTableShell";
import {
  DASHBOARD_DATATABLE_CLASS,
  dashboardCellMono,
  dashboardCellText,
  dashboardDataTablePt,
  dashboardStatusBadge,
} from "@/lib/dashboard-datatable";
import { DASHBOARD_FORM_INPUT_CLASS } from "@/lib/dashboard-calendar";
import {
  finService,
  type ExtratoCategLinha,
  type ExtratoCategLote,
  type PlanoConta,
} from "@/lib/fin-service";
import { formatBusinessDate } from "@/lib/format-datetime";

const TABLE_PT = dashboardDataTablePt({ density: "compact", paginator: false });
const FORM_INPUT = DASHBOARD_FORM_INPUT_CLASS;
const DROPDOWN_PT = {
  input: { className: FORM_INPUT },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

const STATUS_TONES: Record<string, string> = {
  Sugerida: "border-sky-500/25 bg-sky-500/15 text-sky-300",
  Pendente: "border-amber-500/25 bg-amber-500/15 text-amber-300",
  Ignorar: "border-white/10 bg-white/10 text-white/50",
  Lançada: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
};

const STATUS_LABEL: Record<string, string> = {
  SUGERIDA: "Sugerida",
  PENDENTE: "Pendente",
  IGNORAR: "Ignorar",
  LANCADA: "Lançada",
};

function money(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function labelDespesa(d: PlanoConta) {
  const pai = d.nomePai?.trim();
  return pai ? `${d.codigo} — ${d.nome} · ${pai}` : `${d.codigo} — ${d.nome}`;
}

export function ExtratoCategorizacaoWorkspace() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [lotes, setLotes] = useState<ExtratoCategLote[]>([]);
  const [lote, setLote] = useState<ExtratoCategLote | null>(null);
  const [despesas, setDespesas] = useState<PlanoConta[]>([]);
  const [loading, setLoading] = useState(false);
  const [soPendentes, setSoPendentes] = useState(false);

  const despesaOptions = useMemo(
    () => despesas.map((d) => ({ label: labelDespesa(d), value: d.id })),
    [despesas],
  );

  const loadLotes = useCallback(async () => {
    try {
      const data = await finService.listExtratoCategLotes({ skipLoading: true });
      setLotes(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao listar lotes.");
    }
  }, []);

  const loadDespesas = useCallback(async () => {
    try {
      const d = await finService.listDespesasAnaliticas({ skipLoading: true });
      setDespesas(d);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar despesas.");
    }
  }, []);

  useEffect(() => {
    void loadLotes();
    void loadDespesas();
  }, [loadLotes, loadDespesas]);

  const openLote = async (id: string) => {
    setLoading(true);
    try {
      const data = await finService.getExtratoCategLote(id, { skipLoading: true });
      setLote(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao abrir lote.");
    } finally {
      setLoading(false);
    }
  };

  const onUpload = async (file: File | null) => {
    if (!file) return;
    setLoading(true);
    try {
      const created = await finService.importarExtratoCateg(file);
      toast.success(
        `Importado: ${created.quantidadeLinhas} débitos · ${created.quantidadePendentes} pendente(s).`,
      );
      setLote(created);
      await loadLotes();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar extrato.");
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const patchLinha = async (
    linha: ExtratoCategLinha,
    patch: { status?: string; contaDespesaId?: string | null; motivoIgnorar?: string },
  ) => {
    if (!lote || lote.status !== "ABERTO") return;
    setLoading(true);
    try {
      const updated = await finService.atualizarExtratoCategLinha(linha.id, patch);
      setLote((prev) =>
        prev
          ? {
              ...prev,
              linhas: prev.linhas.map((l) => (l.id === updated.id ? updated : l)),
            }
          : prev,
      );
      const refreshed = await finService.getExtratoCategLote(lote.id, { skipLoading: true });
      setLote(refreshed);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar linha.");
    } finally {
      setLoading(false);
    }
  };

  const confirmar = async () => {
    if (!lote) return;
    if (lote.quantidadePendentes > 0) {
      toast.error("Categorize ou ignore todas as linhas pendentes antes de confirmar.");
      return;
    }
    setLoading(true);
    try {
      const done = await finService.confirmarExtratoCategLote(lote.id);
      setLote(done);
      toast.success(`${done.quantidadeLancadas} lançamento(s) criado(s).`);
      await loadLotes();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao confirmar.");
    } finally {
      setLoading(false);
    }
  };

  const reclassificar = async (linha: ExtratoCategLinha, contaDespesaId: string) => {
    setLoading(true);
    try {
      const updated = await finService.reclassificarExtratoCategLinha(linha.id, contaDespesaId);
      setLote((prev) =>
        prev
          ? { ...prev, linhas: prev.linhas.map((l) => (l.id === updated.id ? updated : l)) }
          : prev,
      );
      toast.success("Conta reclassificada (estorno + novo lançamento).");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao reclassificar.");
    } finally {
      setLoading(false);
    }
  };

  const linhasVisiveis = useMemo(() => {
    if (!lote) return [];
    const rows = [...lote.linhas].sort((a, b) => a.ordem - b.ordem);
    if (soPendentes) return rows.filter((r) => r.status === "PENDENTE");
    return rows;
  }, [lote, soPendentes]);

  const aberto = lote?.status === "ABERTO";

  return (
    <div className="flex flex-col gap-5 px-4">
      <div className="flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="max-w-2xl text-sm text-white/45">
            Importe CSV ou PDF Unicred. Débitos são sugeridos por regras; o que não casar fica{" "}
            <span className="text-amber-300">pendente</span> para você decidir. Depois da confirmação
            ainda é possível reclassificar (estorna e relança).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadLotes()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw size={14} className={cn(loading && "animate-spin")} />
              Atualizar
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-500 disabled:opacity-50"
            >
              <FileUp size={14} />
              Importar extrato
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,.pdf"
              className="hidden"
              onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
            />
          </div>
        </div>

        {lotes.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {lotes.slice(0, 8).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => void openLote(l.id)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-left text-xs transition",
                  lote?.id === l.id
                    ? "border-blue-500/40 bg-blue-500/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.06]",
                )}
              >
                <span className="font-medium text-white/90">{l.nomeArquivo}</span>
                <span className="mt-0.5 block text-[10px] uppercase tracking-widest text-white/35">
                  {l.status} · {l.quantidadePendentes} pend. · {money(l.valorTotalDebito)}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {lote ? (
        <>
          <div className="flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-[family-name:var(--font-playfair)] text-xl text-white">
                  {lote.nomeArquivo}
                </p>
                <p className="mt-1 text-sm text-white/40">
                  {lote.formato} · banco {lote.contaBancoCodigo ?? "—"} ·{" "}
                  {lote.periodoInicio ? formatBusinessDate(lote.periodoInicio) : "—"} →{" "}
                  {lote.periodoFim ? formatBusinessDate(lote.periodoFim) : "—"}
                </p>
                <p className="mt-2 text-xs text-white/45">
                  {lote.quantidadeSugeridas} sugerida(s) · {lote.quantidadePendentes} pendente(s) ·{" "}
                  {lote.quantidadeIgnorar} ignorar · {lote.quantidadeLancadas} lançada(s) · total{" "}
                  <span className="font-mono text-white">{money(lote.valorTotalDebito)}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/60">
                  <input
                    type="checkbox"
                    checked={soPendentes}
                    onChange={(e) => setSoPendentes(e.target.checked)}
                  />
                  Só pendentes
                </label>
                {aberto ? (
                  <button
                    type="button"
                    disabled={loading || lote.quantidadePendentes > 0}
                    onClick={() => void confirmar()}
                    className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-5 py-2 text-[10px] font-bold uppercase tracking-widest text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-500 disabled:pointer-events-none disabled:opacity-50"
                  >
                    Confirmar lançamentos
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <DashboardDataTableShell>
            <DataTable
              value={linhasVisiveis}
              dataKey="id"
              emptyMessage="Nenhuma linha."
              className={DASHBOARD_DATATABLE_CLASS}
              pt={TABLE_PT}
              loading={loading}
            >
              <Column
                header="Data"
                style={{ width: "9%" }}
                body={(r: ExtratoCategLinha) =>
                  dashboardCellText(formatBusinessDate(r.dataMovimento))
                }
              />
              <Column
                header="Histórico"
                body={(r: ExtratoCategLinha) => (
                  <div className="flex min-w-0 flex-col gap-0.5 py-0.5">
                    <span className="whitespace-normal break-words text-sm leading-snug text-white/85">
                      {r.historico?.trim() || "—"}
                    </span>
                    {r.sugestaoAuto ? (
                      <span className="text-[10px] uppercase tracking-widest text-sky-400/70">
                        auto
                      </span>
                    ) : null}
                    {r.motivoIgnorar ? (
                      <span className="whitespace-normal break-words text-[10px] text-white/35">
                        {r.motivoIgnorar}
                      </span>
                    ) : null}
                  </div>
                )}
              />
              <Column
                header="Valor"
                style={{ width: "11%" }}
                body={(r: ExtratoCategLinha) => dashboardCellMono(money(r.valor))}
              />
              <Column
                header="Status"
                style={{ width: "10%" }}
                body={(r: ExtratoCategLinha) =>
                  dashboardStatusBadge(STATUS_LABEL[r.status] ?? r.status, STATUS_TONES)
                }
              />
              <Column
                header="Conta de despesa"
                style={{ width: "28%" }}
                body={(r: ExtratoCategLinha) => {
                  if (r.status === "IGNORAR") {
                    return <span className="text-xs text-white/35">—</span>;
                  }
                  if (r.status === "LANCADA") {
                    return (
                      <Dropdown
                        value={r.contaDespesaId}
                        options={despesaOptions}
                        onChange={(e) => {
                          if (e.value && e.value !== r.contaDespesaId) {
                            void reclassificar(r, e.value);
                          }
                        }}
                        className="w-full"
                        filter
                        pt={DROPDOWN_PT}
                        placeholder="Reclassificar…"
                      />
                    );
                  }
                  return (
                    <Dropdown
                      value={r.contaDespesaId}
                      options={despesaOptions}
                      onChange={(e) =>
                        void patchLinha(r, { contaDespesaId: e.value, status: "SUGERIDA" })
                      }
                      className="w-full"
                      filter
                      disabled={!aberto}
                      pt={DROPDOWN_PT}
                      placeholder="Selecionar conta"
                    />
                  );
                }}
              />
              <Column
                header=""
                style={{ width: "14%" }}
                body={(r: ExtratoCategLinha) => (
                  <div className="flex flex-wrap gap-1">
                    {aberto && r.status !== "IGNORAR" ? (
                      <button
                        type="button"
                        onClick={() => void patchLinha(r, { status: "IGNORAR" })}
                        className="rounded-lg border border-white/10 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-white/50 hover:bg-white/5"
                      >
                        Ignorar
                      </button>
                    ) : null}
                    {aberto && r.status === "IGNORAR" ? (
                      <button
                        type="button"
                        onClick={() => void patchLinha(r, { status: "PENDENTE" })}
                        className="rounded-lg border border-white/10 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-white/50 hover:bg-white/5"
                      >
                        Reabrir
                      </button>
                    ) : null}
                    {r.lancamentoId ? (
                      <Link
                        href={`/dashboard/financeiro/lancamentos/detalhe?id=${r.lancamentoId}`}
                        className="rounded-lg border border-blue-500/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-blue-300 no-underline hover:bg-blue-500/10"
                      >
                        Lançamento
                      </Link>
                    ) : null}
                  </div>
                )}
              />
            </DataTable>
          </DashboardDataTableShell>
        </>
      ) : (
        <div className="rounded-[2rem] border border-dashed border-white/10 bg-white/[0.02] p-12 text-center text-sm text-white/35">
          Importe um extrato para revisar e categorizar as saídas.
        </div>
      )}
    </div>
  );
}
