"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DataTable, type DataTablePageEvent } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { toast } from "sonner";
import { Plus, RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DASHBOARD_DATATABLE_CLASS,
  DASHBOARD_SEARCH_ICON_COMPACT_CLASS,
  DASHBOARD_SEARCH_INPUT_COMPACT_CLASS,
  dashboardCellText,
  dashboardDataTablePt,
  dashboardStatusBadge,
} from "@/lib/dashboard-datatable";
import { DashboardDataTableShell } from "@/components/dashboard/DashboardDataTableShell";
import { finService, type Fornecedor, type FornecedorPayload } from "@/lib/fin-service";
import type { SpringPage } from "@/lib/spring-page";

const PAGE_SIZE = 20;
const TABLE_PT = dashboardDataTablePt({ density: "default" });
const STATUS_TONES: Record<string, string> = {
  Ativo: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
  Inativo: "border-white/10 bg-white/10 text-white/50",
};

const emptyForm: FornecedorPayload = {
  nome: "",
  documento: "",
  email: "",
  telefone: "",
  ativo: true,
};

export function FornecedoresList() {
  const [page, setPage] = useState(0);
  const [busca, setBusca] = useState("");
  const [rows, setRows] = useState<Fornecedor[]>([]);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Fornecedor | null>(null);
  const [form, setForm] = useState<FornecedorPayload>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (background = false) => {
      const skipLoading = background || hasLoadedRef.current;
      if (skipLoading) setRefreshing(true);
      try {
        const data: SpringPage<Fornecedor> = await finService.listFornecedores(
          page,
          PAGE_SIZE,
          { q: busca.trim() || undefined },
          { skipLoading },
        );
        setRows(data.content ?? []);
        setTotal(data.totalElements ?? 0);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao carregar fornecedores.");
        setRows([]);
        setTotal(0);
      } finally {
        if (skipLoading) setRefreshing(false);
        hasLoadedRef.current = true;
      }
    },
    [page, busca],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (f: Fornecedor) => {
    setEditing(f);
    setForm({
      nome: f.nome,
      documento: f.documento ?? "",
      email: f.email ?? "",
      telefone: f.telefone ?? "",
      ativo: f.ativo,
    });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.nome.trim()) {
      toast.error("Informe o nome do fornecedor.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await finService.updateFornecedor(editing.id, form);
        toast.success("Fornecedor atualizado.");
      } else {
        await finService.createFornecedor(form);
        toast.success("Fornecedor cadastrado.");
      }
      setDialogOpen(false);
      await load(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar fornecedor.");
    } finally {
      setSaving(false);
    }
  };

  const onPage = (e: DataTablePageEvent) => {
    setPage((e.page ?? 0) as number);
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
            placeholder="Buscar nome ou documento"
            className={DASHBOARD_SEARCH_INPUT_COMPACT_CLASS}
          />
        </div>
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
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-blue-500"
        >
          <Plus size={14} />
          Novo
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
          onPage={onPage}
          loading={refreshing}
          dataKey="id"
          emptyMessage="Nenhum fornecedor."
          className={DASHBOARD_DATATABLE_CLASS}
          pt={TABLE_PT}
          rowHover
          onRowClick={(e) => openEdit(e.data as Fornecedor)}
        >
          <Column header="Nome" body={(r: Fornecedor) => dashboardCellText(r.nome)} />
          <Column
            header="Documento"
            body={(r: Fornecedor) => dashboardCellText(r.documento || "—")}
            style={{ width: "18%" }}
          />
          <Column
            header="Telefone"
            body={(r: Fornecedor) => dashboardCellText(r.telefone || "—")}
            style={{ width: "16%" }}
          />
          <Column
            header="Status"
            body={(r: Fornecedor) =>
              dashboardStatusBadge(r.ativo ? "Ativo" : "Inativo", STATUS_TONES)
            }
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
        header={editing ? "Editar fornecedor" : "Novo fornecedor"}
        visible={dialogOpen}
        onHide={() => setDialogOpen(false)}
        style={{ width: "28rem" }}
        modal
        dismissableMask
      >
        <div className="flex flex-col gap-3 pt-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Nome
            <InputText
              value={form.nome}
              onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Documento
            <InputText
              value={form.documento ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, documento: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            E-mail
            <InputText
              value={form.email ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">
            Telefone
            <InputText
              value={form.telefone ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
              className="mt-1 w-full"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-white/70">
            <input
              type="checkbox"
              checked={form.ativo !== false}
              onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
            />
            Ativo
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="mt-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50"
          >
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
