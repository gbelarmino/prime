"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { DashboardDialog } from "@/components/dashboard/DashboardDialog";
import { dashboardDialogPt } from "@/lib/dashboard-dialog";
import { DASHBOARD_FORM_INPUT_CLASS } from "@/lib/dashboard-calendar";
import {
  DASHBOARD_DATATABLE_INSET_SHELL_CLASS,
  dashboardCellMono,
  dashboardCellText,
  dashboardDataTablePt,
  dashboardStatusBadge,
} from "@/lib/dashboard-datatable";
import {
  iptuService,
  type IptuDetalhe,
  type IptuDocumentoTipo,
  type IptuExercicio,
} from "@/lib/iptu-service";
import { cn } from "@/lib/utils";

const FORM_LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-white/35";

const DIALOG_PT = dashboardDialogPt({
  header: {
    className:
      "border-b border-white/[0.06] bg-transparent px-6 py-5 font-[family-name:var(--font-playfair)] text-xl font-semibold text-white",
  },
  content: { className: "bg-transparent overflow-y-auto px-6 py-6 max-h-[75vh]" },
  footer: { className: "border-t border-white/[0.06] bg-transparent px-6 py-5" },
});

const DROPDOWN_PT = {
  input: { className: DASHBOARD_FORM_INPUT_CLASS },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

const TABLE_PT = dashboardDataTablePt({ density: "compact", paginator: false });

const DOC_TIPOS: { label: string; value: IptuDocumentoTipo }[] = [
  { label: "Carnê", value: "CARNE" },
  { label: "Guia", value: "GUIA" },
  { label: "Comprovante", value: "COMPROVANTE" },
  { label: "Outro", value: "OUTRO" },
];

function formatMoney(v: number | null | undefined): string {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function loteLabel(d: IptuDetalhe | null): string {
  if (!d) return "IPTU";
  const q = d.quadra ?? "—";
  const l = d.lote != null ? String(d.lote).padStart(2, "0") : "—";
  const base = `${d.empreendimento} · ${q}/${l}`;
  return d.clienteNome ? `${base} · ${d.clienteNome}` : base;
}

type Props = {
  imovelId: number | null;
  visible: boolean;
  onHide: () => void;
  onChanged: () => void;
};

export function IptuDetalheDialog({ imovelId, visible, onHide, onChanged }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [detalhe, setDetalhe] = useState<IptuDetalhe | null>(null);
  const [inscricao, setInscricao] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [novoAno, setNovoAno] = useState<number | null>(new Date().getFullYear());
  const [novoValor, setNovoValor] = useState<number | null>(null);
  const [docTipo, setDocTipo] = useState<IptuDocumentoTipo>("OUTRO");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (imovelId == null) return;
    try {
      const d = await iptuService.detalhe(imovelId);
      setDetalhe(d);
      setInscricao(d.inscricaoIptu ?? "");
      setLatitude(d.latitude);
      setLongitude(d.longitude);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar IPTU.");
      setDetalhe(null);
    }
  }, [imovelId]);

  useEffect(() => {
    if (visible && imovelId != null) {
      void load();
    }
  }, [visible, imovelId, load]);

  const saveCadastro = async () => {
    if (imovelId == null) return;
    setSaving(true);
    try {
      const d = await iptuService.atualizarCadastro(imovelId, {
        inscricaoIptu: inscricao.trim() || null,
        latitude,
        longitude,
      });
      setDetalhe(d);
      toast.success("Cadastro IPTU atualizado.");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar cadastro.");
    } finally {
      setSaving(false);
    }
  };

  const addExercicio = async () => {
    if (imovelId == null || novoAno == null || novoValor == null) {
      toast.error("Informe ano e valor do débito.");
      return;
    }
    setSaving(true);
    try {
      await iptuService.upsertExercicio({
        imovelId,
        ano: novoAno,
        valorDebito: novoValor,
      });
      toast.success(`Exercício ${novoAno} lançado.`);
      setNovoValor(null);
      await load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao lançar exercício.");
    } finally {
      setSaving(false);
    }
  };

  const saveExercicioValor = async (ex: IptuExercicio, valor: number | null) => {
    if (valor == null) return;
    try {
      await iptuService.atualizarExercicio(ex.id, {
        valorDebito: valor,
        status: valor <= 0 ? "PAGO" : ex.status,
        dataPagamento: ex.dataPagamento,
        valorPago: ex.valorPago,
        observacao: ex.observacao,
      });
      await load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar exercício.");
    }
  };

  const marcarPago = async (ex: IptuExercicio) => {
    try {
      await iptuService.pagar(ex.id, { valorPago: ex.valorDebito });
      toast.success(`Exercício ${ex.ano} marcado como pago.`);
      await load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao marcar pagamento.");
    }
  };

  const uploadDoc = async (file: File) => {
    if (imovelId == null) return;
    try {
      await iptuService.uploadDocumento(imovelId, file, { tipo: docTipo });
      toast.success("Documento anexado.");
      await load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no upload.");
    }
  };

  const downloadDoc = async (id: string, nome: string) => {
    try {
      const blob = await iptuService.downloadDocumento(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no download.");
    }
  };

  const deleteDoc = async (id: string) => {
    try {
      await iptuService.excluirDocumento(id);
      toast.success("Documento removido.");
      await load();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao remover.");
    }
  };

  return (
    <DashboardDialog
      visible={visible}
      onHide={onHide}
      header={loteLabel(detalhe)}
      style={{ width: "min(920px, 96vw)" }}
      pt={DIALOG_PT}
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onHide}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60 hover:bg-white/5"
          >
            Fechar
          </button>
        </div>
      }
    >
      {!detalhe ? (
        <p className="text-sm text-white/40">Carregando…</p>
      ) : (
        <div className="flex flex-col gap-8">
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-2 sm:col-span-1">
              <label className={FORM_LABEL_CLASS}>Inscrição IPTU</label>
              <InputText
                value={inscricao}
                onChange={(e) => setInscricao(e.target.value)}
                className={DASHBOARD_FORM_INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className={FORM_LABEL_CLASS}>Latitude</label>
              <InputNumber
                value={latitude}
                onValueChange={(e) => setLatitude(e.value ?? null)}
                maxFractionDigits={9}
                className="w-full"
                inputClassName={DASHBOARD_FORM_INPUT_CLASS}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className={FORM_LABEL_CLASS}>Longitude</label>
              <InputNumber
                value={longitude}
                onValueChange={(e) => setLongitude(e.value ?? null)}
                maxFractionDigits={9}
                className="w-full"
                inputClassName={DASHBOARD_FORM_INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveCadastro()}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/15 disabled:opacity-50"
              >
                Salvar cadastro
              </button>
              <span className="ml-4 text-xs text-white/40">
                Total em aberto: {formatMoney(detalhe.totalEmAberto)}
              </span>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-white">
              Exercícios
            </h3>
            <div className={DASHBOARD_DATATABLE_INSET_SHELL_CLASS}>
              <DataTable value={detalhe.exercicios} pt={TABLE_PT} emptyMessage="Nenhum exercício lançado.">
                <Column
                  field="ano"
                  header="Ano"
                  body={(row: IptuExercicio) => dashboardCellMono(String(row.ano))}
                  style={{ width: "5rem" }}
                />
                <Column
                  header="Valor"
                  body={(row: IptuExercicio) => (
                    <InputNumber
                      value={row.valorDebito}
                      mode="currency"
                      currency="BRL"
                      locale="pt-BR"
                      onValueChange={(e) => {
                        if (e.value != null && e.value !== row.valorDebito) {
                          void saveExercicioValor(row, e.value);
                        }
                      }}
                      inputClassName="bg-transparent border border-white/10 rounded-lg px-2 py-1 text-xs text-white w-28"
                    />
                  )}
                />
                <Column
                  header="Status"
                  body={(row: IptuExercicio) =>
                    dashboardStatusBadge(row.status, {
                      PAGO: "border-emerald-500/25 bg-emerald-500/15 text-emerald-300",
                      ABERTO: "border-amber-500/25 bg-amber-500/15 text-amber-300",
                    })
                  }
                />
                <Column
                  header="Pagamento"
                  body={(row: IptuExercicio) =>
                    dashboardCellText(row.dataPagamento ?? "—")
                  }
                />
                <Column
                  header=""
                  body={(row: IptuExercicio) =>
                    row.status === "ABERTO" ? (
                      <button
                        type="button"
                        onClick={() => void marcarPago(row)}
                        className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 hover:text-emerald-300"
                      >
                        Marcar pago
                      </button>
                    ) : null
                  }
                  style={{ width: "7rem" }}
                />
              </DataTable>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-2">
                <label className={FORM_LABEL_CLASS}>Novo ano</label>
                <InputNumber
                  value={novoAno}
                  onValueChange={(e) => setNovoAno(e.value ?? null)}
                  useGrouping={false}
                  className="w-28"
                  inputClassName={DASHBOARD_FORM_INPUT_CLASS}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className={FORM_LABEL_CLASS}>Valor</label>
                <InputNumber
                  value={novoValor}
                  onValueChange={(e) => setNovoValor(e.value ?? null)}
                  mode="currency"
                  currency="BRL"
                  locale="pt-BR"
                  className="w-40"
                  inputClassName={DASHBOARD_FORM_INPUT_CLASS}
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void addExercicio()}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Lançar
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-white">
              Documentos
            </h3>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-2">
                <label className={FORM_LABEL_CLASS}>Tipo</label>
                <Dropdown
                  value={docTipo}
                  options={DOC_TIPOS}
                  onChange={(e) => setDocTipo(e.value)}
                  className="w-44"
                  pt={DROPDOWN_PT}
                />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadDoc(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/5"
              >
                <Upload className="h-3.5 w-3.5" />
                Anexar PDF/imagem
              </button>
            </div>

            <ul className="space-y-2">
              {detalhe.documentos.length === 0 && (
                <li className="text-sm text-white/35">Nenhum documento anexado.</li>
              )}
              {detalhe.documentos.map((doc) => (
                <li
                  key={doc.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm text-white/85">{doc.nomeOriginal}</p>
                    <p className="text-[10px] uppercase tracking-wider text-white/35">
                      {doc.tipo}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="Baixar"
                      onClick={() => void downloadDoc(doc.id, doc.nomeOriginal)}
                      className="rounded-lg p-2 text-white/50 hover:bg-white/5 hover:text-white"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Excluir"
                      onClick={() => void deleteDoc(doc.id)}
                      className="rounded-lg p-2 text-rose-400/70 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </DashboardDialog>
  );
}
