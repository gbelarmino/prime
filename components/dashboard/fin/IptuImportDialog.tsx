"use client";

import { useEffect, useRef, useState } from "react";
import { Dropdown } from "primereact/dropdown";
import { toast } from "sonner";
import { DashboardDialog } from "@/components/dashboard/DashboardDialog";
import { dashboardDialogPt } from "@/lib/dashboard-dialog";
import { DASHBOARD_FORM_INPUT_CLASS } from "@/lib/dashboard-calendar";
import { finService } from "@/lib/fin-service";
import { iptuService, type IptuImportResult } from "@/lib/iptu-service";

const FORM_LABEL_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-white/35";

const DIALOG_PT = dashboardDialogPt({
  header: {
    className:
      "border-b border-white/[0.06] bg-transparent px-6 py-5 font-[family-name:var(--font-playfair)] text-xl font-semibold text-white",
  },
  content: { className: "bg-transparent overflow-visible px-6 py-6" },
  footer: { className: "border-t border-white/[0.06] bg-transparent px-6 py-5" },
});

const DROPDOWN_PT = {
  input: { className: DASHBOARD_FORM_INPUT_CLASS },
  panel: { className: "border-white/10 bg-[#071C33] shadow-2xl" },
  item: { className: "text-white/90" },
};

type Props = {
  visible: boolean;
  onHide: () => void;
  onImported: () => void;
};

export function IptuImportDialog({ visible, onHide, onImported }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [empreendimentos, setEmpreendimentos] = useState<string[]>([]);
  const [empreendimento, setEmpreendimento] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<IptuImportResult | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFile(null);
    setResult(null);
    void finService.listEmpreendimentos({ skipLoading: true }).then(setEmpreendimentos).catch(() => {
      toast.error("Não foi possível carregar empreendimentos.");
    });
  }, [visible]);

  const handleImport = async () => {
    if (!empreendimento?.trim()) {
      toast.error("Selecione o empreendimento.");
      return;
    }
    if (!file) {
      toast.error("Selecione o arquivo Excel (.xlsx).");
      return;
    }
    setSaving(true);
    try {
      const res = await iptuService.importar(empreendimento.trim(), file);
      setResult(res);
      toast.success(
        `Importação: ${res.atualizados} atualizados, ${res.naoEncontrados} não encontrados.`,
      );
      onImported();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na importação.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardDialog
      visible={visible}
      onHide={onHide}
      header="Importar planilha IPTU"
      style={{ width: "min(560px, 96vw)" }}
      pt={DIALOG_PT}
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onHide}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60 hover:bg-white/5"
          >
            Fechar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleImport()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {saving ? "Importando…" : "Importar"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label className={FORM_LABEL_CLASS}>Empreendimento</label>
          <Dropdown
            value={empreendimento}
            options={empreendimentos.map((e) => ({ label: e, value: e }))}
            onChange={(e) => setEmpreendimento(e.value)}
            placeholder="Selecione"
            filter
            className="w-full"
            pt={DROPDOWN_PT}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className={FORM_LABEL_CLASS}>Arquivo .xlsx</label>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setResult(null);
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-6 text-left text-sm text-white/60 hover:border-blue-500/40 hover:bg-white/[0.05]"
          >
            {file ? (
              <span className="text-white/85">{file.name}</span>
            ) : (
              "Clique para escolher a planilha Inscrição-IPTU"
            )}
          </button>
        </div>

        {result && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/70">
            <p>
              Lidos: <strong className="text-white">{result.lidos}</strong> · Atualizados:{" "}
              <strong className="text-emerald-300">{result.atualizados}</strong> · Não
              encontrados: <strong className="text-amber-300">{result.naoEncontrados}</strong> ·
              Conflitos inscrição:{" "}
              <strong className="text-rose-300">{result.conflitosInscricao}</strong>
            </p>
            {result.erros.length > 0 && (
              <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs text-white/50">
                {result.erros.slice(0, 40).map((err, i) => (
                  <li key={`${err.linha}-${i}`}>
                    Linha {err.linha} ({err.lote}): {err.mensagem}
                  </li>
                ))}
                {result.erros.length > 40 && (
                  <li>… e mais {result.erros.length - 40} erros</li>
                )}
              </ul>
            )}
          </div>
        )}
      </div>
    </DashboardDialog>
  );
}
