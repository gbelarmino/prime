"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable, type DataTablePageEvent } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { Plus, RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DASHBOARD_DATATABLE_CLASS,
  DASHBOARD_SEARCH_ICON_COMPACT_CLASS,
  DASHBOARD_SEARCH_INPUT_COMPACT_CLASS,
  dashboardCellMono,
  dashboardCellText,
  dashboardDataTablePt,
  dashboardStatusBadge,
} from "@/lib/dashboard-datatable";
import { DashboardDataTableShell } from "@/components/dashboard/DashboardDataTableShell";
import { DashboardDialog } from "@/components/dashboard/DashboardDialog";
import { dashboardDialogPt } from "@/lib/dashboard-dialog";
import {
  DashboardCalendar,
  DASHBOARD_CALENDAR_INPUT_CLASS,
  DASHBOARD_FORM_INPUT_CLASS,
} from "@/lib/dashboard-calendar";
import {
  finService,
  type ContaPagar,
  type ContaPagarPayload,
  type Fornecedor,
  type PlanoConta,
} from "@/lib/fin-service";
import type { SpringPage } from "@/lib/spring-page";
import { formatBusinessDate } from "@/lib/format-datetime";
import { ContaPagarLancamentoManualDialog } from "@/components/dashboard/fin/ContaPagarLancamentoManualDialog";

const PAGE_SIZE = 20;
const TABLE_PT = dashboardDataTablePt({ density: "default" });
const FILTER_LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-white/35";
const FORM_LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-white/35";
const FORM_INPUT_CLASS = DASHBOARD_FORM_INPUT_CLASS;

const DIALOG_PT = dashboardDialogPt({
  header: {
    className:
      "border-b border-white/[0.06] bg-transparent px-6 py-5 font-[family-name:var(--font-playfair)] text-xl font-semibold text-white",
  },
  content: { className: "bg-transparent overflow-visible px-6 py-6" },
  footer: { className: "border-t border-white/[0.06] bg-transparent px-6 py-5" },
});

const DROPDOWN_PT = {
  input: { className: FORM_INPUT_CLASS },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

const STATUS_TONES: Record<string, string> = {
  ABERTA: "border-amber-500/25 bg-amber-500/15 text-amber-300",
  PARCIAL: "border-sky-500/25 bg-sky-500/15 text-sky-300",
  PAGA: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
  CANCELADA: "border-rose-500/25 bg-rose-500/15 text-rose-300",
};

const STATUS_OPTIONS = [
  { label: "Todas", value: null },
  { label: "Aberta", value: "ABERTA" },
  { label: "Parcial", value: "PARCIAL" },
  { label: "Paga", value: "PAGA" },
  { label: "Cancelada", value: "CANCELADA" },
];

function money(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function todayIso() {
  return toIsoDate(new Date());
}

/** Ex.: "4.2.01 — Telefone · Despesas Operacionais" */
function labelDespesa(d: PlanoConta) {
  const pai = d.nomePai?.trim();
  return pai
    ? `${d.codigo} — ${d.nome} · ${pai}`
    : `${d.codigo} — ${d.nome}`;
}

export function ContasPagarList() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [rows, setRows] = useState<ContaPagar[]>([]);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [despesas, setDespesas] = useState<PlanoConta[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fornecedorId: "",
    numeroDocumento: "",
    historico: "",
    emissao: todayIso(),
    competencia: todayIso(),
    valorTotal: "",
    contaDespesaId: "",
    vencimento: todayIso(),
  });

  const load = useCallback(
    async (background = false) => {
      const skipLoading = background || hasLoadedRef.current;
      if (skipLoading) setRefreshing(true);
      try {
        const data: SpringPage<ContaPagar> = await finService.listContasPagar(
          page,
          PAGE_SIZE,
          { q: busca.trim() || undefined, status: status || undefined },
          { skipLoading },
        );
        setRows(data.content ?? []);
        setTotal(data.totalElements ?? 0);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao carregar contas a pagar.");
        setRows([]);
        setTotal(0);
      } finally {
        if (skipLoading) setRefreshing(false);
        hasLoadedRef.current = true;
      }
    },
    [page, busca, status],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = async () => {
    try {
      const [f, d] = await Promise.all([
        finService.listFornecedoresAtivos({ skipLoading: true }),
        finService.listDespesasAnaliticas({ skipLoading: true }),
      ]);
      setFornecedores(f);
      setDespesas(d);
      const hoje = todayIso();
      setForm({
        fornecedorId: f[0]?.id ?? "",
        numeroDocumento: "",
        historico: "",
        emissao: hoje,
        competencia: hoje,
        valorTotal: "",
        contaDespesaId: d.find((x) => x.codigo === "4.2.01")?.id ?? d[0]?.id ?? "",
        vencimento: hoje,
      });
      setCreateOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao preparar cadastro.");
    }
  };

  const save = async () => {
    const valor = Number(String(form.valorTotal).replace(",", "."));
    if (!form.fornecedorId || !form.historico.trim() || !form.contaDespesaId || !(valor > 0)) {
      toast.error("Preencha fornecedor, histórico, despesa e valor.");
      return;
    }
    const payload: ContaPagarPayload = {
      fornecedorId: form.fornecedorId,
      numeroDocumento: form.numeroDocumento || null,
      historico: form.historico.trim(),
      emissao: form.emissao,
      competencia: form.competencia,
      valorTotal: valor,
      contaDespesaId: form.contaDespesaId,
      parcelas: [{ numeroParcela: 1, vencimento: form.vencimento, valorNominal: valor }],
    };
    setSaving(true);
    try {
      const created = await finService.createContaPagar(payload);
      toast.success("Conta a pagar criada.");
      setCreateOpen(false);
      router.push(`/dashboard/financeiro/contas-pagar/detalhe?id=${created.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar conta a pagar.");
    } finally {
      setSaving(false);
    }
  };

  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min((page + 1) * PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-5 px-4">
      <div className="flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-white/40">
            <span className="font-bold text-white">{total}</span> contas a pagar
            {total > 0 ? (
              <span className="text-white/30">
                {" "}
                · a mostrar {from}–{to}
              </span>
            ) : null}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 transition-all hover:bg-white/10 disabled:pointer-events-none disabled:opacity-50 md:self-auto"
            >
              <RefreshCw size={14} className={cn("shrink-0", refreshing && "animate-spin")} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 transition-all hover:bg-white/10 md:self-auto"
            >
              Lançamento manual
            </button>
            <button
              type="button"
              onClick={() => void openCreate()}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-blue-600 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-500 md:self-auto"
            >
              <Plus size={14} />
              Nova
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-[220px] flex-1">
            <label
              htmlFor="cp-busca"
              className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.2em] text-white/35"
            >
              Busca
            </label>
            <div className="relative w-full">
              <Search className={DASHBOARD_SEARCH_ICON_COMPACT_CLASS} size={16} />
              <InputText
                id="cp-busca"
                value={busca}
                onChange={(e) => {
                  setPage(0);
                  setBusca(e.target.value);
                }}
                placeholder="Histórico ou documento…"
                className={DASHBOARD_SEARCH_INPUT_COMPACT_CLASS}
                pt={{ root: { className: "w-full" } }}
              />
            </div>
          </div>

          <div className="flex min-w-[10rem] flex-col gap-1.5">
            <label htmlFor="cp-status" className={FILTER_LABEL_CLASS}>
              Status
            </label>
            <Dropdown
              inputId="cp-status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={(e) => {
                setPage(0);
                setStatus(e.value);
              }}
              placeholder="Status"
              className="w-full"
              pt={{
                input: {
                  className:
                    "w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs text-white",
                },
                panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
                item: { className: "text-white/90" },
              }}
            />
          </div>
        </div>
      </div>

      <DashboardDataTableShell>
        <DataTable
          value={rows}
          lazy
          paginator
          rows={PAGE_SIZE}
          first={page * PAGE_SIZE}
          totalRecords={total}
          onPage={(e: DataTablePageEvent) => setPage((e.page ?? 0) as number)}
          loading={refreshing}
          dataKey="id"
          emptyMessage="Nenhuma conta a pagar."
          className={DASHBOARD_DATATABLE_CLASS}
          pt={TABLE_PT}
          rowHover
          onRowClick={(e) =>
            router.push(`/dashboard/financeiro/contas-pagar/detalhe?id=${(e.data as ContaPagar).id}`)
          }
        >
          <Column
            header="Fornecedor"
            body={(r: ContaPagar) => dashboardCellText(r.fornecedorNome || "—")}
          />
          <Column
            header="Documento"
            body={(r: ContaPagar) => dashboardCellText(r.numeroDocumento || "—")}
            style={{ width: "12%" }}
          />
          <Column
            header="Competência"
            body={(r: ContaPagar) => dashboardCellText(formatBusinessDate(r.competencia))}
            style={{ width: "12%" }}
          />
          <Column
            header="Valor"
            body={(r: ContaPagar) => dashboardCellMono(money(r.valorTotal))}
            style={{ width: "12%" }}
          />
          <Column
            header="Saldo"
            body={(r: ContaPagar) => dashboardCellMono(money(r.saldo))}
            style={{ width: "12%" }}
          />
          <Column
            header="Status"
            body={(r: ContaPagar) => dashboardStatusBadge(r.status, STATUS_TONES)}
            style={{ width: "12%" }}
          />
        </DataTable>
      </DashboardDataTableShell>

      <DashboardDialog
        header="Nova conta a pagar"
        visible={createOpen}
        onHide={() => !saving && setCreateOpen(false)}
        className="w-full max-w-lg border border-white/10 bg-[#071C33] shadow-2xl"
        pt={DIALOG_PT}
        modal
        draggable={false}
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => setCreateOpen(false)}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-white/60 transition hover:border-white/15 hover:bg-white/[0.08] hover:text-white/90 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-500 disabled:pointer-events-none disabled:opacity-50"
            >
              {saving ? "A gravar…" : "Criar"}
            </button>
          </div>
        }
      >
        <p className="mb-5 text-sm leading-relaxed text-white/45">
          Lança a obrigação com uma parcela, débito na despesa e crédito em Contas a pagar.
        </p>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className={FORM_LABEL_CLASS}>Fornecedor</label>
            <Dropdown
              value={form.fornecedorId}
              options={fornecedores.map((f) => ({ label: f.nome, value: f.id }))}
              onChange={(e) => setForm((x) => ({ ...x, fornecedorId: e.value }))}
              className="w-full"
              placeholder="Selecione"
              filter
              disabled={saving}
              pt={DROPDOWN_PT}
            />
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className={FORM_LABEL_CLASS}>Documento</label>
            <InputText
              value={form.numeroDocumento}
              onChange={(e) => setForm((x) => ({ ...x, numeroDocumento: e.target.value }))}
              className={FORM_INPUT_CLASS}
              placeholder="Nº da nota ou fatura"
              disabled={saving}
            />
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className={FORM_LABEL_CLASS}>Histórico</label>
            <InputText
              value={form.historico}
              onChange={(e) => setForm((x) => ({ ...x, historico: e.target.value }))}
              className={FORM_INPUT_CLASS}
              placeholder="Descrição do lançamento"
              disabled={saving}
            />
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className={FORM_LABEL_CLASS}>Conta de despesa</label>
            <Dropdown
              value={form.contaDespesaId}
              options={despesas.map((d) => ({
                label: labelDespesa(d),
                value: d.id,
              }))}
              onChange={(e) => setForm((x) => ({ ...x, contaDespesaId: e.value }))}
              className="w-full"
              filter
              disabled={saving}
              pt={DROPDOWN_PT}
            />
          </div>

          <div className="relative z-20 flex flex-col gap-2">
            <label className={FORM_LABEL_CLASS}>Emissão</label>
            <DashboardCalendar
              value={parseIsoDate(form.emissao)}
              onChange={(e) => {
                const d = e.value as Date | null;
                if (d) setForm((x) => ({ ...x, emissao: toIsoDate(d) }));
              }}
              placeholder="00/00/0000"
              mask="99/99/9999"
              appendTo="self"
              panelClassName="z-[2000]"
              className="w-full"
              inputClassName={DASHBOARD_CALENDAR_INPUT_CLASS}
              disabled={saving}
            />
          </div>

          <div className="relative z-20 flex flex-col gap-2">
            <label className={FORM_LABEL_CLASS}>Competência</label>
            <DashboardCalendar
              value={parseIsoDate(form.competencia)}
              onChange={(e) => {
                const d = e.value as Date | null;
                if (d) setForm((x) => ({ ...x, competencia: toIsoDate(d) }));
              }}
              placeholder="00/00/0000"
              mask="99/99/9999"
              appendTo="self"
              panelClassName="z-[2000]"
              className="w-full"
              inputClassName={DASHBOARD_CALENDAR_INPUT_CLASS}
              disabled={saving}
            />
          </div>

          <div className="relative z-10 flex flex-col gap-2">
            <label className={FORM_LABEL_CLASS}>Vencimento</label>
            <DashboardCalendar
              value={parseIsoDate(form.vencimento)}
              onChange={(e) => {
                const d = e.value as Date | null;
                if (d) setForm((x) => ({ ...x, vencimento: toIsoDate(d) }));
              }}
              placeholder="00/00/0000"
              mask="99/99/9999"
              appendTo="self"
              panelClassName="z-[2000]"
              className="w-full"
              inputClassName={DASHBOARD_CALENDAR_INPUT_CLASS}
              disabled={saving}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className={FORM_LABEL_CLASS}>Valor</label>
            <InputText
              value={form.valorTotal}
              onChange={(e) => setForm((x) => ({ ...x, valorTotal: e.target.value }))}
              className={FORM_INPUT_CLASS}
              placeholder="0,00"
              disabled={saving}
            />
          </div>
        </div>
      </DashboardDialog>

      <ContaPagarLancamentoManualDialog
        visible={manualOpen}
        onHide={() => setManualOpen(false)}
        onCreated={() => void load(true)}
      />
    </div>
  );
}
