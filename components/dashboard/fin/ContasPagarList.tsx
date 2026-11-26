"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable, type DataTablePageEvent } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dialog } from "primereact/dialog";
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
const STATUS_TONES: Record<string, string> = {
  ABERTA: "border-amber-500/25 bg-amber-500/15 text-amber-300",
  PARCIAL: "border-sky-500/25 bg-sky-500/15 text-sky-300",
  PAGA: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
  CANCELADA: "border-rose-500/25 bg-rose-500/15 text-rose-300",
};

function money(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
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
    emissao: new Date().toISOString().slice(0, 10),
    competencia: new Date().toISOString().slice(0, 10),
    valorTotal: "",
    contaDespesaId: "",
    vencimento: new Date().toISOString().slice(0, 10),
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
      setForm((prev) => ({
        ...prev,
        fornecedorId: f[0]?.id ?? "",
        contaDespesaId: d.find((x) => x.codigo === "4.2.01")?.id ?? d[0]?.id ?? "",
      }));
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

  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className={DASHBOARD_SEARCH_ICON_COMPACT_CLASS} size={14} />
          <InputText
            value={busca}
            onChange={(e) => {
              setPage(0);
              setBusca(e.target.value);
            }}
            placeholder="Buscar histórico ou documento"
            className={DASHBOARD_SEARCH_INPUT_COMPACT_CLASS}
          />
        </div>
        <Dropdown
          value={status}
          options={[
            { label: "Todas", value: null },
            { label: "Aberta", value: "ABERTA" },
            { label: "Parcial", value: "PARCIAL" },
            { label: "Paga", value: "PAGA" },
            { label: "Cancelada", value: "CANCELADA" },
          ]}
          onChange={(e) => {
            setPage(0);
            setStatus(e.value);
          }}
          placeholder="Status"
          className="min-w-[9rem]"
        />
        <button
          type="button"
          onClick={() => void load(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/70 transition hover:bg-white/10"
        >
          <RefreshCw size={14} className={cn(refreshing && "animate-spin")} />
          Atualizar
        </button>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/70 transition hover:bg-white/10"
        >
          Lançamento manual
        </button>
        <button
          type="button"
          onClick={() => void openCreate()}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-blue-500"
        >
          <Plus size={14} />
          Nova
        </button>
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
      <p className="text-xs text-white/30">
        {total === 0
          ? "0 registros"
          : `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, total)} de ${total}`}
      </p>

      <Dialog
        header="Nova conta a pagar"
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        style={{ width: "32rem" }}
        modal
        dismissableMask
      >
        <div className="flex flex-col gap-3 pt-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Fornecedor
            <Dropdown
              value={form.fornecedorId}
              options={fornecedores.map((f) => ({ label: f.nome, value: f.id }))}
              onChange={(e) => setForm((x) => ({ ...x, fornecedorId: e.value }))}
              className="mt-1 w-full"
              placeholder="Selecione"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Documento
            <InputText
              value={form.numeroDocumento}
              onChange={(e) => setForm((x) => ({ ...x, numeroDocumento: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Histórico
            <InputText
              value={form.historico}
              onChange={(e) => setForm((x) => ({ ...x, historico: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Conta de despesa
            <Dropdown
              value={form.contaDespesaId}
              options={despesas.map((d) => ({
                label: `${d.codigo} — ${d.nome}`,
                value: d.id,
              }))}
              onChange={(e) => setForm((x) => ({ ...x, contaDespesaId: e.value }))}
              className="mt-1 w-full"
              filter
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Emissão
              <InputText
                type="date"
                value={form.emissao}
                onChange={(e) => setForm((x) => ({ ...x, emissao: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Competência
              <InputText
                type="date"
                value={form.competencia}
                onChange={(e) => setForm((x) => ({ ...x, competencia: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Vencimento
              <InputText
                type="date"
                value={form.vencimento}
                onChange={(e) => setForm((x) => ({ ...x, vencimento: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
              Valor
              <InputText
                value={form.valorTotal}
                onChange={(e) => setForm((x) => ({ ...x, valorTotal: e.target.value }))}
                className="mt-1 w-full"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="mt-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50"
          >
            {saving ? "Salvando…" : "Criar"}
          </button>
        </div>
      </Dialog>

      <ContaPagarLancamentoManualDialog
        visible={manualOpen}
        onHide={() => setManualOpen(false)}
        onCreated={() => void load(true)}
      />
    </div>
  );
}
