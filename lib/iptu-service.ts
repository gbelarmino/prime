import { apiFetch } from "./api-fetch";
import {
  getIptuCadastroUrl,
  getIptuDocumentoUrl,
  getIptuDocumentosUrl,
  getIptuExercicioPagarUrl,
  getIptuExercicioUrl,
  getIptuExerciciosUrl,
  getIptuImportarUrl,
  getIptuImovelUrl,
  getIptuListUrl,
  type IptuListFilters,
} from "./api-config";
import type { SpringPage } from "./spring-page";

export type IptuExercicioStatus = "ABERTO" | "PAGO";
export type IptuDocumentoTipo = "CARNE" | "GUIA" | "COMPROVANTE" | "OUTRO";

export type IptuListItem = {
  imovelId: number;
  empreendimento: string;
  quadra: string | null;
  lote: number | null;
  clienteNome: string | null;
  inscricaoIptu: string | null;
  latitude: number | null;
  longitude: number | null;
  totalEmAberto: number;
  anosAbertos: number;
  documentosCount: number;
};

export type IptuExercicio = {
  id: string;
  imovelId: number;
  ano: number;
  valorDebito: number;
  status: IptuExercicioStatus;
  dataPagamento: string | null;
  valorPago: number | null;
  observacao: string | null;
  atualizadoEm: string | null;
};

export type IptuDocumento = {
  id: string;
  imovelId: number;
  exercicioId: string | null;
  tipo: IptuDocumentoTipo;
  nomeOriginal: string;
  contentType: string | null;
  tamanhoBytes: number;
  criadoEm: string;
};

export type IptuDetalhe = {
  imovelId: number;
  empreendimento: string;
  quadra: string | null;
  lote: number | null;
  clienteNome: string | null;
  inscricaoIptu: string | null;
  latitude: number | null;
  longitude: number | null;
  totalEmAberto: number;
  exercicios: IptuExercicio[];
  documentos: IptuDocumento[];
};

export type IptuImportLinhaErro = {
  linha: number;
  lote: string;
  mensagem: string;
};

export type IptuImportResult = {
  lidos: number;
  atualizados: number;
  naoEncontrados: number;
  conflitosInscricao: number;
  erros: IptuImportLinhaErro[];
};

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
      else if (typeof body?.error === "string") message = body.error;
    } catch {
      // keep
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const iptuService = {
  async list(
    page = 0,
    size = 50,
    filters?: IptuListFilters,
    options?: { skipLoading?: boolean },
  ): Promise<SpringPage<IptuListItem>> {
    const url = getIptuListUrl(page, size, filters);
    const res = await apiFetch(url, { skipLoading: options?.skipLoading });
    return parseJson(res);
  },

  async detalhe(imovelId: number): Promise<IptuDetalhe> {
    const res = await apiFetch(getIptuImovelUrl(imovelId));
    return parseJson(res);
  },

  async atualizarCadastro(
    imovelId: number,
    payload: {
      inscricaoIptu?: string | null;
      latitude?: number | null;
      longitude?: number | null;
    },
  ): Promise<IptuDetalhe> {
    const res = await apiFetch(getIptuCadastroUrl(imovelId), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async upsertExercicio(payload: {
    imovelId: number;
    ano: number;
    valorDebito: number;
    status?: IptuExercicioStatus;
    dataPagamento?: string | null;
    valorPago?: number | null;
    observacao?: string | null;
  }): Promise<IptuExercicio> {
    const res = await apiFetch(getIptuExerciciosUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async atualizarExercicio(
    id: string,
    payload: {
      valorDebito: number;
      status?: IptuExercicioStatus;
      dataPagamento?: string | null;
      valorPago?: number | null;
      observacao?: string | null;
    },
  ): Promise<IptuExercicio> {
    const res = await apiFetch(getIptuExercicioUrl(id), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async pagar(
    id: string,
    payload?: {
      dataPagamento?: string | null;
      valorPago?: number | null;
      observacao?: string | null;
    },
  ): Promise<IptuExercicio> {
    const res = await apiFetch(getIptuExercicioPagarUrl(id), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload ?? {}),
    });
    return parseJson(res);
  },

  async uploadDocumento(
    imovelId: number,
    file: File,
    opts?: { tipo?: IptuDocumentoTipo; exercicioId?: string },
  ): Promise<IptuDocumento> {
    const form = new FormData();
    form.append("file", file);
    const params = new URLSearchParams();
    if (opts?.tipo) params.set("tipo", opts.tipo);
    if (opts?.exercicioId) params.set("exercicioId", opts.exercicioId);
    const qs = params.toString();
    const base = getIptuDocumentosUrl(imovelId);
    const url = qs ? `${base}?${qs}` : base;
    const res = await apiFetch(url, { method: "POST", body: form });
    return parseJson(res);
  },

  async downloadDocumento(id: string): Promise<Blob> {
    const res = await apiFetch(getIptuDocumentoUrl(id));
    if (!res.ok) {
      throw new Error(`Erro ao baixar documento (${res.status})`);
    }
    return res.blob();
  },

  async excluirDocumento(id: string): Promise<void> {
    const res = await apiFetch(getIptuDocumentoUrl(id), { method: "DELETE" });
    await parseJson(res);
  },

  async importar(empreendimento: string, file: File): Promise<IptuImportResult> {
    const form = new FormData();
    form.append("file", file);
    const url = `${getIptuImportarUrl()}?empreendimento=${encodeURIComponent(empreendimento)}`;
    const res = await apiFetch(url, { method: "POST", body: form });
    return parseJson(res);
  },
};
