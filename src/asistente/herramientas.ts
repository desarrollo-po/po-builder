// The assistant's tools, run here in the browser on the editor's own store:
// every change goes through the same actions the editor uses, so it shows up
// at once and "Deshacer" reverts it. Names and inputs match
// server/asistente-definiciones.ts.
//
// Inputs come from the model (and stream in, unvalidated by the API), so each
// tool checks them first; a problem goes back as an error the model can read
// and fix.
import { useLayoutStore } from "../store/layoutStore";
import { poArticles, edmArticles } from "../sources";
import type { PoArticleItem } from "../sources/po-articles";
import type { EdmArticleItem } from "../sources/edm-articles";
import { TEMPLATE_SPECS } from "../types/layout";
import type {
  ArticleBlock,
  Block,
  MediaMode,
  Region,
  StreamingProgramId,
  TemplateId,
} from "../types/layout";
import { extractYoutubeId } from "../lib/youtube";
import { fetchYoutubeVideoDetails } from "../sources/multimedia-feed";

export class ToolError extends Error {}

type Input = Record<string, unknown>;

// Notes found by buscar_notas, by id, so poner_nota can build the block
// from the same data the side panel would drag in.
const foundNotes = new Map<string, ArticleBlock["snapshot"]>();

function str(input: Input, key: string, required = true): string | undefined {
  const value = input[key];
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string" || (required && !value.trim()))
    throw new ToolError(`Falta "${key}" (texto).`);
  return value;
}

function int(input: Input, key: string, required = true): number | undefined {
  const value = input[key];
  if (value === undefined && !required) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new ToolError(`"${key}" tiene que ser un número entero desde 1.`);
  }
  return value;
}

function regions(): Region[] {
  const layout = useLayoutStore.getState().layout;
  if (!layout)
    throw new ToolError("No hay ninguna página abierta en el editor.");
  return layout.layout;
}

function findRegion(id: string): { region: Region; index: number } {
  const list = regions();
  const index = list.findIndex((r) => r.id === id);
  if (index < 0)
    throw new ToolError(
      `No hay una región con id "${id}". Mirá la página de nuevo con ver_pagina.`,
    );
  return { region: list[index], index };
}

function slotIndex(region: Region, espacio: number): number {
  const count =
    region.template === "code-region"
      ? (region.codeColumns ?? 1)
      : TEMPLATE_SPECS[region.template].slotsCount;
  if (espacio > count)
    throw new ToolError(
      `Esa región tiene ${count} espacio(s); no existe el espacio ${espacio}.`,
    );
  return espacio - 1;
}

function describeBlock(block: Block | null): string {
  if (!block) return "vacío";
  switch (block.type) {
    case "article":
      return `nota${block.snapshot.source === "edm" ? " EDM" : ""}: "${block.snapshot.title}"${block.mediaMode ? ` (modo ${block.mediaMode})` : ""}`;
    case "multimedia":
      return `${block.platform === "youtube" ? "video de YouTube" : "Instagram"}: "${block.title}"`;
    case "banner":
      return "banner";
    case "code":
      return "código HTML";
  }
}

function verPagina() {
  const list = regions();
  return {
    titulo: useLayoutStore.getState().layout?.title,
    regiones: list.map((r, i) => {
      const count =
        r.template === "code-region"
          ? (r.codeColumns ?? 1)
          : TEMPLATE_SPECS[r.template].slotsCount;
      const opciones: Record<string, unknown> = {};
      if (r.mediaMode) opciones.modo = r.mediaMode;
      if (r.template === "video-principal") {
        opciones.en_vivo = !!r.liveBadge;
        opciones.programa = r.program ?? "auto";
      }
      if (r.template === "video-destacado")
        opciones.lado_video = r.videoSide ?? "left";
      if (r.template === "code-region") opciones.columnas = count;
      return {
        posicion: i + 1,
        id: r.id,
        tipo: r.template,
        nombre: TEMPLATE_SPECS[r.template].label,
        ...(Object.keys(opciones).length ? { opciones } : {}),
        espacios: Array.from(
          { length: count },
          (_, s) => `${s + 1}: ${describeBlock(r.blocks[s] ?? null)}`,
        ),
      };
    }),
  };
}

async function buscarNotas(input: Input) {
  const texto = str(input, "texto", false) ?? "";
  const fuente = input.fuente === "edm" ? "edm" : "po";
  const cantidad = Math.min(int(input, "cantidad", false) ?? 5, 10);
  const page =
    fuente === "edm"
      ? await edmArticles.fetchPage(texto, null, cantidad)
      : await poArticles.fetchPage(texto, null, cantidad);
  const items = page.items as (PoArticleItem | EdmArticleItem)[];
  for (const item of items) foundNotes.set(item.id, item.snapshot);
  if (items.length === 0)
    return { resultados: [], nota: "No encontré notas con esas palabras." };
  return {
    resultados: items.map((item) => ({
      id: item.id,
      titulo: item.snapshot.title,
      fecha: item.snapshot.publishedAt?.slice(0, 10),
      seccion: item.snapshot.categoryName ?? undefined,
    })),
  };
}

function moveTo(regionId: string, posicion: number) {
  const ids = regions().map((r) => r.id);
  const from = ids.indexOf(regionId);
  const to = Math.min(posicion, ids.length) - 1;
  if (from === to) return;
  ids.splice(from, 1);
  ids.splice(to, 0, regionId);
  useLayoutStore.getState().reorderRegions(ids);
}

function agregarRegion(input: Input) {
  const tipo = str(input, "tipo") as TemplateId;
  if (!(tipo in TEMPLATE_SPECS))
    throw new ToolError(`No existe el tipo de región "${tipo}".`);
  const posicion = int(input, "posicion", false);
  useLayoutStore.getState().addRegion(tipo);
  const list = regions();
  const added = list[list.length - 1];
  if (posicion) moveTo(added.id, posicion);
  return {
    ok: true,
    region_id: added.id,
    posicion: regions().findIndex((r) => r.id === added.id) + 1,
  };
}

function moverRegion(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  moveTo(region.id, int(input, "posicion")!);
  return {
    ok: true,
    posicion: regions().findIndex((r) => r.id === region.id) + 1,
  };
}

function eliminarRegion(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  useLayoutStore.getState().deleteRegion(region.id);
  return { ok: true };
}

function ponerNota(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  const index = slotIndex(region, int(input, "espacio")!);
  const notaId = str(input, "nota_id")!;
  const snapshot = foundNotes.get(notaId);
  if (!snapshot)
    throw new ToolError(
      "No conozco esa nota: buscala primero con buscar_notas y usá su id.",
    );
  useLayoutStore.getState().setSlotBlock(region.id, index, {
    type: "article",
    articleId: notaId,
    snapshot,
  });
  return { ok: true, puesta: snapshot.title };
}

async function ponerVideoYoutube(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  const index = slotIndex(region, int(input, "espacio")!);
  const raw = str(input, "url")!.trim();
  const videoId =
    extractYoutubeId(raw) ?? (/^[\w-]{11}$/.test(raw) ? raw : null);
  if (!videoId) throw new ToolError("No reconozco ese link de YouTube.");
  const details = await fetchYoutubeVideoDetails(videoId);
  const title = details.title ?? "Video de YouTube";
  useLayoutStore.getState().setSlotBlock(region.id, index, {
    type: "multimedia",
    platform: "youtube",
    url: `https://www.youtube.com/watch?v=${videoId}`,
    videoId,
    title,
    description: details.description,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  });
  return { ok: true, video: title };
}

function vaciarEspacio(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  useLayoutStore
    .getState()
    .clearSlot(region.id, slotIndex(region, int(input, "espacio")!));
  return { ok: true };
}

const MODES: MediaMode[] = ["autoplay", "static", "image"];

function configurarRegion(input: Input) {
  const { region } = findRegion(str(input, "region_id")!);
  const store = useLayoutStore.getState();
  const hechos: string[] = [];

  if (input.modo !== undefined) {
    const modo = input.modo as MediaMode;
    if (!MODES.includes(modo))
      throw new ToolError(`Modo inválido: ${String(input.modo)}.`);
    const espacio = int(input, "espacio", false);
    if (espacio) {
      const block = region.blocks[slotIndex(region, espacio)];
      if (
        !block ||
        (block.type !== "article" &&
          !(block.type === "multimedia" && block.platform === "youtube"))
      ) {
        throw new ToolError(
          "Ese espacio no tiene una nota ni un video de YouTube para cambiarle el modo.",
        );
      }
      store.setSlotMediaMode(region.id, espacio - 1, modo);
      hechos.push(`modo del espacio ${espacio}: ${modo}`);
    } else {
      store.setRegionMediaMode(region.id, modo);
      hechos.push(`modo de la región: ${modo}`);
    }
  }
  if (input.en_vivo !== undefined || input.programa !== undefined) {
    if (region.template !== "video-principal")
      throw new ToolError("en_vivo y programa son solo para Video principal.");
    if (typeof input.en_vivo === "boolean") {
      store.setRegionLiveBadge(region.id, input.en_vivo);
      hechos.push(`en vivo: ${input.en_vivo ? "sí" : "no"}`);
    }
    if (input.programa !== undefined) {
      const programa = str(input, "programa")!;
      store.setRegionProgram(
        region.id,
        programa === "auto"
          ? undefined
          : (programa as StreamingProgramId | "none"),
      );
      hechos.push(`programa: ${programa}`);
    }
  }
  if (input.lado_video !== undefined) {
    if (region.template !== "video-destacado")
      throw new ToolError("lado_video es solo para Video + nota.");
    if (input.lado_video !== "left" && input.lado_video !== "right")
      throw new ToolError("lado_video: left o right.");
    store.setRegionVideoSide(region.id, input.lado_video);
    hechos.push(
      `video a la ${input.lado_video === "left" ? "izquierda" : "derecha"}`,
    );
  }
  if (input.columnas !== undefined) {
    if (region.template !== "code-region")
      throw new ToolError("columnas es solo para el Bloque flexible.");
    const columnas = int(input, "columnas")!;
    if (columnas > 4)
      throw new ToolError("El Bloque flexible tiene de 1 a 4 columnas.");
    store.setCodeColumns(region.id, columnas);
    hechos.push(`${columnas} columna(s)`);
  }
  if (hechos.length === 0)
    throw new ToolError("No mandaste ninguna opción para cambiar.");
  return { ok: true, cambios: hechos };
}

const TOOLS: Record<string, (input: Input) => unknown> = {
  ver_pagina: verPagina,
  buscar_notas: buscarNotas,
  agregar_region: agregarRegion,
  mover_region: moverRegion,
  eliminar_region: eliminarRegion,
  poner_nota: ponerNota,
  poner_video_youtube: ponerVideoYoutube,
  vaciar_espacio: vaciarEspacio,
  configurar_region: configurarRegion,
};

// Short line for the chat, so the editor sees what the assistant is doing.
export const TOOL_LABELS: Record<string, string> = {
  ver_pagina: "Miró la página",
  buscar_notas: "Buscó notas",
  agregar_region: "Agregó una región",
  mover_region: "Movió una región",
  eliminar_region: "Eliminó una región",
  poner_nota: "Puso una nota",
  poner_video_youtube: "Puso un video",
  vaciar_espacio: "Vació un espacio",
  configurar_region: "Cambió opciones",
};

export async function runTool(
  name: string,
  rawInput: unknown,
): Promise<{ content: string; isError: boolean }> {
  const tool = TOOLS[name];
  if (!tool)
    return { content: `No existe la herramienta "${name}".`, isError: true };
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      content:
        "La entrada de la herramienta llegó incompleta; volvé a intentarlo.",
      isError: true,
    };
  }
  try {
    return {
      content: JSON.stringify(await tool(rawInput as Input)),
      isError: false,
    };
  } catch (err) {
    const message =
      err instanceof ToolError
        ? err.message
        : `Falló: ${err instanceof Error ? err.message : String(err)}`;
    return { content: message, isError: true };
  }
}
