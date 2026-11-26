"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { toast } from "sonner";
import { ArrowLeft, Wallet } from "lucide-react";
import {
  DASHBOARD_DATATABLE_CLASS,
  DASHBOARD_DATATABLE_INSET_SHELL_CLASS,
  dashboardCellMono,
  dashboardCellText,
  dashboardDataTablePt,
  dashboardStatusBadge,
} from "@/lib/dashboard-datatable";
import { cn } from "@/lib/utils";
import {
  finService,
  type ContaPagar,
  type ContaPagarParcela,
  type LancamentoContabil,
} from "@/lib/fin-service";
import { formatBusinessDate } from "@/lib/format-datetime";
import { ContaPagarLancamentoManualDialog } from "@/components/dashboard/fin/ContaPagarLancamentoManualDialog";

const STATUS_TONES: Record<string, string> = {
  ABERTA: "border-amber-500/25 bg-amber-500/15 text-amber-300",
  VENCIDA: "border-rose-500/25 bg-rose-500/15 text-rose-300",
  PARCIAL: "border-sky-500/25 bg-sky-500/15 text-sky-300",
  PAGA: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
  CANCELADA: "border-white/10 bg-white/10 text-white/50",
  CONFIRMADO: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
  ESTORNADO: "border-rose-500/25 bg-rose-500/15 text-rose-300",
};

function money(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function ContaPagarDetalhe({ contaPagarId }: { contaPagarId: string }) {
  const [conta, setConta] = useState<ContaPagar | null>(null);
  const [lancamentos, setLancamentos] = useState<LancamentoContabil[]>([]);
  const [loading, setLoading] = useState(true);
  const [baixaParcela, setBaixaParcela] = useState<ContaPagarParcela | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [baixaForm, setBaixaForm] = useState({
    dataPagamento: new Date().toISOString().slice(0, 10),
    valorPago: "",
    valorJuros: "0",
    valorMulta: "0",
    valorDesconto: "0",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await finService.getContaPagar(contaPagarId);
      setConta(data);
      const page = await finService.listLancamentos(0, 50, { contaPagarId }, { skipLoading: true });
      setLancamentos(page.content ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar conta a pagar.");
      setConta(null);
    } finally {
      setLoading(false);
    }
  }, [contaPagarId]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancelar = async () => {
    if (!conta || !window.confirm("Cancelar esta conta a pagar e estornar a emissão?")) return;
    try {
      await finService.cancelarContaPagar(conta.id);
      toast.success("Conta cancelada.");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao cancelar.");
    }
  };

  const baixar = async () => {
    if (!baixaParcela) return;
    const valorPago = Number(String(baixaForm.valorPago).replace(",", "."));
    if (!(valorPago > 0)) {
      toast.error("Informe o valor pago.");
      return;
    }
    setSaving(true);
    try {
      await finService.baixarParcelaContaPagar(baixaParcela.id, {
        dataPagamento: baixaForm.dataPagamento,
        valorPago,
        valorJuros: Number(String(baixaForm.valorJuros).replace(",", ".")) || 0,
        valorMulta: Number(String(baixaForm.valorMulta).replace(",", ".")) || 0,
        valorDesconto: Number(String(baixaForm.valorDesconto).replace(",", ".")) || 0,
      });
      toast.success("Baixa registrada.");
      setBaixaParcela(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro na baixa.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="px-4 py-16 text-center text-sm font-medium text-white/30 animate-pulse">
        Carregando conta a pagar…
      </div>
    );
  }

  if (!conta) {
    return (
      <div className="px-4 py-16 text-center">
        <Link
          href="/dashboard/financeiro/contas-pagar"
          className="text-sm text-blue-400 no-underline hover:text-blue-300"
        >
          Voltar à lista
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 px-4">
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/financeiro/contas-pagar"
          className="inline-flex w-fit items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/40 no-underline transition hover:text-white/70"
        >
          <ArrowLeft size={14} />
          Contas a pagar
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.35em] text-blue-400">
              <Wallet size={14} />
              Conta a pagar
            </div>
            <h1 className="font-[family-name:var(--font-playfair)] text-3xl font-bold text-white">
              {conta.fornecedorNome}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/45">{conta.historico}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dashboardStatusBadge(conta.status, STATUS_TONES)}
            {conta.status !== "CANCELADA" && conta.status !== "PAGA" && (
              <>
                <button
                  type="button"
                  onClick={() => setManualOpen(true)}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70"
                >
                  Lançamento manual
                </button>
                <button
                  type="button"
                  onClick={() => void cancelar()}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-rose-200"
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Documento</div>
          <div className="mt-1 text-white">{conta.numeroDocumento || "—"}</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Despesa</div>
          <div className="mt-1 text-white">
            {conta.contaDespesaCodigo} — {conta.contaDespesaNome}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Valor / pago</div>
          <div className="mt-1 text-white">
            {money(conta.valorTotal)} / {money(conta.valorPago)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Saldo</div>
          <div className="mt-1 text-white">{money(conta.saldo)}</div>
        </div>
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
        <h2 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-white/35">Parcelas</h2>
        <div className={cn(DASHBOARD_DATATABLE_INSET_SHELL_CLASS, "overflow-hidden")}>
          <DataTable
            value={conta.parcelas}
            emptyMessage="Sem parcelas."
            className={DASHBOARD_DATATABLE_CLASS}
            pt={dashboardDataTablePt({ density: "compact", paginator: false })}
          >
            <Column
              header="#"
              body={(p: ContaPagarParcela) => dashboardCellMono(String(p.numeroParcela))}
              style={{ width: "8%" }}
            />
            <Column
              header="Vencimento"
              body={(p: ContaPagarParcela) => dashboardCellText(formatBusinessDate(p.vencimento))}
            />
            <Column
              header="Nominal"
              body={(p: ContaPagarParcela) => dashboardCellMono(money(p.valorNominal))}
            />
            <Column
              header="Pago"
              body={(p: ContaPagarParcela) => dashboardCellMono(money(p.valorPago))}
            />
            <Column
              header="Saldo"
              body={(p: ContaPagarParcela) => dashboardCellMono(money(p.saldo))}
            />
            <Column
              header="Status"
              body={(p: ContaPagarParcela) => dashboardStatusBadge(p.status, STATUS_TONES)}
            />
            <Column
              header=""
              body={(p: ContaPagarParcela) =>
                p.status === "PAGA" || p.status === "CANCELADA" ? null : (
                  <button
                    type="button"
                    className="text-[10px] font-bold uppercase tracking-widest text-blue-400"
                    onClick={() => {
                      setBaixaForm({
                        dataPagamento: new Date().toISOString().slice(0, 10),
                        valorPago: String(p.saldo),
                        valorJuros: "0",
                        valorMulta: "0",
                        valorDesconto: "0",
                      });
                      setBaixaParcela(p);
                    }}
                  >
                    Baixar
                  </button>
                )
              }
              style={{ width: "10%" }}
            />
          </DataTable>
        </div>
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
        <h2 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-white/35">
          Lançamentos vinculados
        </h2>
        <div className={cn(DASHBOARD_DATATABLE_INSET_SHELL_CLASS, "overflow-hidden")}>
          <DataTable
            value={lancamentos}
            emptyMessage="Sem lançamentos."
            className={DASHBOARD_DATATABLE_CLASS}
            pt={dashboardDataTablePt({ density: "compact", paginator: false })}
          >
            <Column
              header="Competência"
              body={(l: LancamentoContabil) => dashboardCellText(formatBusinessDate(l.competencia))}
            />
            <Column
              header="Histórico"
              body={(l: LancamentoContabil) => dashboardCellText(l.historico)}
            />
            <Column
              header="Origem"
              body={(l: LancamentoContabil) => dashboardCellText(l.origem || "—")}
            />
            <Column
              header="Status"
              body={(l: LancamentoContabil) => dashboardStatusBadge(l.status, STATUS_TONES)}
            />
            <Column
              header=""
              body={(l: LancamentoContabil) => (
                <Link
                  href={`/dashboard/financeiro/lancamentos/detalhe?id=${l.id}`}
                  className="text-[10px] font-bold uppercase tracking-widest text-blue-400 no-underline"
                >
                  Ver
                </Link>
              )}
            />
          </DataTable>
        </div>
      </div>

      <Dialog
        header={`Baixa — parcela ${baixaParcela?.numeroParcela ?? ""}`}
        visible={baixaParcela != null}
        onHide={() => setBaixaParcela(null)}
        style={{ width: "28rem" }}
        modal
        dismissableMask
      >
        <div className="flex flex-col gap-3 pt-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Data
            <InputText
              type="date"
              value={baixaForm.dataPagamento}
              onChange={(e) => setBaixaForm((f) => ({ ...f, dataPagamento: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Valor pago
            <InputText
              value={baixaForm.valorPago}
              onChange={(e) => setBaixaForm((f) => ({ ...f, valorPago: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Juros
              <InputText
                value={baixaForm.valorJuros}
                onChange={(e) => setBaixaForm((f) => ({ ...f, valorJuros: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Multa
              <InputText
                value={baixaForm.valorMulta}
                onChange={(e) => setBaixaForm((f) => ({ ...f, valorMulta: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Desconto
              <InputText
                value={baixaForm.valorDesconto}
                onChange={(e) => setBaixaForm((f) => ({ ...f, valorDesconto: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void baixar()}
            className="mt-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50"
          >
            {saving ? "Salvando…" : "Confirmar baixa"}
          </button>
        </div>
      </Dialog>

      <ContaPagarLancamentoManualDialog
        visible={manualOpen}
        onHide={() => setManualOpen(false)}
        onCreated={() => void load()}
        contaPagarId={conta.id}
      />
    </div>
  );
}
