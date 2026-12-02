"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DataTable, type DataTablePageEvent } from "primereact/datatable";
import { Column } from "primereact/column";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { Eye, RefreshCw, Upload } from "lucide-react";
import { DashboardDataTableShell } from "@/components/dashboard/DashboardDataTableShell";
import { IptuDetalheDialog } from "@/components/dashboard/fin/IptuDetalheDialog";
import { IptuImportDialog } from "@/components/dashboard/fin/IptuImportDialog";
import {
  DASHBOARD_DATATABLE_CLASS,
  dashboardCellMono,
  dashboardCellText,
  dashboardDataTablePt,
} from "@/lib/dashboard-datatable";
import { finService } from "@/lib/fin-service";
import { iptuService, type IptuListItem } from "@/lib/iptu-service";
import { springPageDisplayRange, type SpringPage } from "@/lib/spring-page";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const TABLE_PT = dashboardDataTablePt({ density: "default" });

const FILTER_INPUT_CLASS =
  "bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white/70 focus:outline-none focus:border-blue-500/50 transition-all min-w-[160px] [color-scheme:dark]";

const DROPDOWN_PT = {
  input: { className: FILTER_INPUT_CLASS },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

type StatusFiltro = "ABERTO" | "PAGO" | "";

const STATUS_OPTIONS: { label: string; value: StatusFiltro }[] = [
  { label: "Todos", value: "" },
  { label: "Com débitos em aberto", value: "ABERTO" },
  { label: "Sem débitos em aberto", value: "PAGO" },
];

function formatMoney(v: number | null | undefined): string {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function loteCell(row: IptuListItem): string {
  const q = row.quadra ?? "—";
  const l = row.lote != null ? String(row.lote).padStart(2, "0") : "—";
  return `${q}/${l}`;
}

export function IptuList() {
  const hasLoadedRef = useRef(false);
  const [page, setPage] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [pageData, setPageData] = useState<SpringPage<IptuListItem> | null>(null);
  const [empreendimentos, setEmpreendimentos] = useState<string[]>([]);
  const [empreendimento, setEmpreendimento] = useState<string | null>(null);
  const [quadra, setQuadra] = useState("");
  const [clienteNome, setClienteNome] = useState("");
  const [status, setStatus] = useState<StatusFiltro>("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(
    async (background = false) => {
      const skipLoading = background || hasLoadedRef.current;
      if (skipLoading) setRefreshing(true);
      try {
        const data = await iptuService.list(
          page,
          PAGE_SIZE,
          {
            empreendimento: empreendimento ?? undefined,
            quadra: quadra.trim() || undefined,
            clienteNome: clienteNome.trim() || undefined,
            status: status === "ABERTO" || status === "PAGO" ? status : undefined,
          },
          { skipLoading },
        );
        setPageData(data);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao carregar IPTU.");
        setPageData(null);
      } finally {
        if (skipLoading) setRefreshing(false);
        hasLoadedRef.current = true;
      }
    },
    [page, empreendimento, quadra, clienteNome, status],
  );

  useEffect(() => {
    void finService.listEmpreendimentos({ skipLoading: true }).then(setEmpreendimentos).catch(() => {
      /* silent */
    });
  }, []);

  useEffect(() => {
    void load(hasLoadedRef.current);
  }, [load]);

  const onPage = (e: DataTablePageEvent) => {
    setPage(e.page ?? 0);
  };

  const range = pageData ? springPageDisplayRange(pageData) : null;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4">
        <div className="flex flex-wrap items-center gap-3">
          <Dropdown
            value={empreendimento}
            options={empreendimentos.map((e) => ({ label: e, value: e }))}
            onChange={(e) => {
              setPage(0);
              setEmpreendimento(e.value);
            }}
            placeholder="Empreendimento"
            showClear
            filter
            className="min-w-[220px]"
            pt={DROPDOWN_PT}
          />
          <input
            value={quadra}
            onChange={(e) => {
              setPage(0);
              setQuadra(e.target.value);
            }}
            placeholder="Quadra"
            className={FILTER_INPUT_CLASS}
          />
          <input
            value={clienteNome}
            onChange={(e) => {
              setPage(0);
              setClienteNome(e.target.value);
            }}
            placeholder="Cliente"
            className={cn(FILTER_INPUT_CLASS, "min-w-[220px]")}
          />
          <Dropdown
            value={status}
            options={STATUS_OPTIONS}
            optionLabel="label"
            optionValue="value"
            onChange={(e) => {
              setPage(0);
              const next = e.value;
              setStatus(next === "ABERTO" || next === "PAGO" ? next : "");
            }}
            className="min-w-[200px]"
            pt={DROPDOWN_PT}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/5"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar Excel
          </button>
          <button
            type="button"
            onClick={() => void load(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-white/50 hover:bg-white/5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            Atualizar
          </button>
        </div>
      </div>

      <DashboardDataTableShell>
        <DataTable
          value={pageData?.content ?? []}
          lazy
          paginator
          rows={PAGE_SIZE}
          first={page * PAGE_SIZE}
          totalRecords={pageData?.totalElements ?? 0}
          onPage={onPage}
          className={DASHBOARD_DATATABLE_CLASS}
          pt={TABLE_PT}
          emptyMessage="Nenhum lote encontrado."
        >
          <Column
            header="Empreendimento"
            body={(row: IptuListItem) => dashboardCellText(row.empreendimento)}
          />
          <Column
            header="Lote"
            body={(row: IptuListItem) => dashboardCellMono(loteCell(row))}
            style={{ width: "6rem" }}
          />
          <Column
            header="Cliente"
            body={(row: IptuListItem) => dashboardCellText(row.clienteNome ?? "—")}
          />
          <Column
            header="Inscrição"
            body={(row: IptuListItem) => dashboardCellMono(row.inscricaoIptu ?? "—")}
          />
          <Column
            header="Em aberto"
            body={(row: IptuListItem) => dashboardCellText(formatMoney(row.totalEmAberto))}
          />
          <Column
            header="Anos abertos"
            body={(row: IptuListItem) => (
              <span
                className={cn(
                  "inline-flex rounded-lg border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  row.anosAbertos > 0
                    ? "border-amber-500/25 bg-amber-500/15 text-amber-300"
                    : "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
                )}
              >
                {row.anosAbertos}
              </span>
            )}
            style={{ width: "8rem" }}
          />
          <Column
            header="Docs"
            body={(row: IptuListItem) => dashboardCellMono(String(row.documentosCount))}
            style={{ width: "4rem" }}
          />
          <Column
            header=""
            body={(row: IptuListItem) => (
              <button
                type="button"
                onClick={() => setSelectedId(row.imovelId)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-300 hover:bg-blue-500/10"
              >
                <Eye className="h-3.5 w-3.5" />
                Abrir
              </button>
            )}
            style={{ width: "6rem" }}
          />
        </DataTable>
      </DashboardDataTableShell>

      {range && pageData && (
        <p className="mt-3 px-4 text-xs text-white/35">
          Exibindo {range.from}–{range.to} de {pageData.totalElements}
        </p>
      )}

      <IptuDetalheDialog
        imovelId={selectedId}
        visible={selectedId != null}
        onHide={() => setSelectedId(null)}
        onChanged={() => void load(true)}
      />

      <IptuImportDialog
        visible={importOpen}
        onHide={() => setImportOpen(false)}
        onImported={() => void load(true)}
      />
    </>
  );
}
