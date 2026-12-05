// Free local mode of the assistant: no AI, no cost. Used when the dev
// server has no Claude key (or there is no server at all).
//
// It recognizes:
//   - how-to questions ("¿cómo agrego una nota?"), answered from a guide
//     written for this editor (GUIDE);
//   - simple requests with recognizable phrases ("agregá una nota principal
//     arriba", "buscá notas sobre la CGT", "poné la primera en la región 2"),
//     carried out with the same tools the AI uses (herramientas.ts), so they
//     show up in the editor at once and "Deshacer" reverts them.
// Anything else gets the list of things it understands.
import { useLayoutStore } from "../store/layoutStore";
import { runTool, TOOL_LABELS } from "./herramientas";

export type LogAction = (line: { text: string; error?: boolean }) => void;

interface PageRegion {
  posicion: number;
  id: string;
  tipo: string;
  nombre: string;
  opciones?: Record<string, unknown>;
  espacios: string[];
}

// Memory between messages: the last search (for "poné la primera") and a
// deletion waiting for a yes.
let lastResults: { id: string; titulo: string; fecha?: string }[] = [];
let pendingDelete: { id: string; nombre: string; posicion: number } | null =
  null;

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ORDINALS: Record<string, number> = {
  primera: 1,
  primero: 1,
  segunda: 2,
  segundo: 2,
  tercera: 3,
  tercero: 3,
  cuarta: 4,
  cuarto: 4,
  quinta: 5,
  quinto: 5,
  sexta: 6,
  sexto: 6,
  septima: 7,
  octava: 8,
  novena: 9,
  decima: 10,
};
const NUMBER_WORDS: Record<string, number> = {
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
};

function toNumber(word: string | undefined): number | undefined {
  if (!word) return undefined;
  if (/^\d+$/.test(word)) return Number(word);
  return ORDINALS[word] ?? NUMBER_WORDS[word];
}

const NUM =
  "(\\d+|primer[ao]?|segund[ao]|tercer[ao]?|cuart[ao]|quint[ao]|sext[ao]|septima|octava|novena|decima|ultima|uno|una|dos|tres|cuatro|cinco|seis)";

async function call(
  name: string,
  input: Record<string, unknown>,
  log: LogAction,
): Promise<unknown> {
  const result = await runTool(name, input);
  log({
    text: result.isError
      ? `${TOOL_LABELS[name]}: ${result.content}`
      : TOOL_LABELS[name],
    error: result.isError,
  });
  if (result.isError) throw new Error(result.content);
  return JSON.parse(result.content) as unknown;
}

async function page(log: LogAction): Promise<PageRegion[]> {
  const data = (await call("ver_pagina", {}, log)) as {
    regiones: PageRegion[];
  };
  return data.regiones;
}

// "región 3", "la tercera región", "la última", "región 3" as written by the user.
function regionNumber(text: string, count: number): number | undefined {
  const m =
    text.match(
      new RegExp(`(?:region|seccion|fila)\\s+(?:numero\\s+)?${NUM}`),
    ) ?? text.match(new RegExp(`(?:la\\s+)?${NUM}\\s+(?:region|seccion|fila)`));
  if (!m) return undefined;
  return m[1] === "ultima" ? count : toNumber(m[1]);
}

function slotNumber(text: string): number | undefined {
  const m = text.match(
    new RegExp(`(?:espacio|lugar|slot|columna|hueco)\\s+${NUM}`),
  );
  return m ? toNumber(m[1]) : undefined;
}

async function pickRegion(text: string, log: LogAction): Promise<PageRegion> {
  const regions = await page(log);
  if (regions.length === 0)
    throw new Error("La página todavía no tiene regiones.");
  const n = regionNumber(text, regions.length);
  if (!n)
    throw new Error(
      'Decime en qué región: por ejemplo "región 2" (se cuentan de arriba hacia abajo).',
    );
  const region = regions[n - 1];
  if (!region)
    throw new Error(
      `La página tiene ${regions.length} regiones; no existe la región ${n}.`,
    );
  return region;
}

// Region types by the words people use, most specific first.
const TEMPLATES: [RegExp, string][] = [
  [/video\s*(\+|y|mas|con)\s*(una\s+)?nota|video destacado/, "video-destacado"],
  [/(reel|reels|instagram)\s*(\+|y|mas|con)\s*(una\s+)?nota/, "instagram-nota"],
  [/video principal|en vivo|streaming|vivo/, "video-principal"],
  [/(tres|3) notas principales/, "tres-notas-principales"],
  [/nota principal|nota grande/, "nota-principal"],
  [/(cuatro|4) notas( secundarias)? sin foto/, "cuatro-notas-sin-foto"],
  [/(dos|2) notas( secundarias)? sin foto/, "dos-notas-sin-foto"],
  [/(dos|2) notas( secundarias)?/, "dos-notas-secundarias"],
  [/(tres|3) notas( secundarias)?/, "tres-notas-secundarias"],
  [/(cuatro|4) notas( secundarias)?/, "cuatro-notas-secundarias"],
  [/cuadricula/, "cuadricula"],
  [/carrusel/, "edm-carrusel"],
  [/mas notas edm/, "mas-notas-edm"],
  [/edm/, "edm-horizontal"],
  [/bloque flexible|flexible|codigo/, "code-region"],
  [/reels|instagram/, "multimedia-reels"],
  [/youtube|programas/, "multimedia-youtube"],
  [/banner/, "banner"],
];

function positionFrom(text: string): number | undefined {
  if (
    /arriba|al (principio|inicio|comienzo)|primer lugar|de primera/.test(text)
  )
    return 1;
  const m = text.match(/(?:posicion|lugar|puesto)\s+(\d+)/);
  return m ? Number(m[1]) : undefined;
}

const MODES: [RegExp, string, string][] = [
  [/autoplay|automatico|solo/, "autoplay", "Autoplay"],
  [/estatico|sin autoplay|quieto/, "static", "Estático"],
  [/foto|imagen/, "image", "Foto"],
];

// ---------- How-to guide ----------

const GUIDE: [RegExp, string][] = [
  [
    /(agrego|agregar|pongo|poner|coloco|colocar|meto|sumo).*(nota|articulo)|(nota|articulo).*(agrego|pongo|coloco)/,
    'Para poner una nota: buscala en el panel de la izquierda (pestaña de notas de Prensa Obrera o EDM) y arrastrala hasta un espacio de una región. En el celular: tocá la nota (arriba aparece "Colocando…") y después tocá el espacio.\n\nTambién te la pongo yo: decime "buscá notas sobre …" y después "poné la primera en la región 2".',
  ],
  [
    /(agrego|agregar|creo|crear|sumo|nueva).*(region|seccion|fila|bloque)/,
    'Tocá "Agregar región" (abajo a la derecha), elegí el tipo y se agrega al final de la página. Después la podés mover arrastrándola.\n\nO pedímelo: "agregá una nota principal arriba".',
  ],
  [
    /(muevo|mover|reordeno|reordenar|ordeno|subo|subir|bajo|bajar|cambio de lugar)/,
    'Arrastrá la región desde su barra hasta el lugar nuevo.\n\nO pedímelo: "mové la región 3 arriba" o "mové la región 2 a la posición 4".',
  ],
  [
    /(elimino|eliminar|borro|borrar|saco|sacar|quito|quitar)/,
    'Cada región tiene su botón "Eliminar región". Para sacar solo una nota, vaciá ese espacio. Si te equivocás, "Deshacer" lo recupera.\n\nTambién puedo hacerlo: "eliminá la región 3" o "vaciá el espacio 2 de la región 1".',
  ],
  [
    /(guardo|guardar|publico|publicar|subir al sitio|salga en el sitio)/,
    'Arriba están "Guardar" (guarda el borrador) y "Publicar" (lo que ve la gente en el sitio). Eso lo hacés siempre vos: yo nunca guardo ni publico.',
  ],
  [
    /vista previa|como se ve|como queda|previsualizar/,
    'Arriba, cambiá de "Editor" a "Vista previa" para ver la página como en el sitio.',
  ],
  [
    /(deshago|deshacer|volver atras|me equivoque|revertir)/,
    'Usá "Deshacer" arriba (y "Rehacer" para volver a aplicarlo). También funciona con lo que hago yo. Si me decís "deshacé", lo hago.',
  ],
  [
    /autoplay|estatico|modo.*video|video.*modo/,
    'Las regiones con video tienen arriba un selector: Autoplay (arranca solo, sin sonido), Estático (espera que le den play) o Foto (muestra la imagen). Algunas notas tienen su propio selector Auto / Estático / Foto.\n\nO pedímelo: "poné autoplay en la región 2".',
  ],
  [
    /video principal|en vivo|streaming|programa/,
    'Agregá una región "Video principal", pegá el link de YouTube y elegí el programa (logo y color) y si muestra el cartel "EN VIVO".\n\nO pedímelo: "agregá un video principal arriba" y después "poné https://youtu.be/… en la región 1".',
  ],
  [
    /bloque flexible|columnas|codigo/,
    "El Bloque flexible tiene de 1 a 4 columnas; en cada una va una nota, un banner, código o un video de YouTube o Instagram (pegando el link en la columna vacía).",
  ],
  [
    /banner/,
    'Los banners se suben desde la pestaña Banners del panel izquierdo y se arrastran a una región "Banner", a la Cuadrícula o al Bloque flexible.',
  ],
  [
    /instagram|reel/,
    'Para Instagram: la región de Reels se llena sola con los últimos; en el Bloque flexible pegás el link de la publicación en una columna vacía; "Video de Instagram + Nota" combina un reel con notas.',
  ],
  [
    /celular|movil|telefono/,
    'En el celular, abajo cambiás entre "Contenido" y "Página". Tocás una nota y después el espacio donde va.',
  ],
  [
    /edm|defensa del marxismo|revista/,
    'Las notas de la revista En Defensa del Marxismo están en su pestaña del panel izquierdo; las regiones EDM (horizontal, carrusel, "Más notas EDM") están pensadas para ellas.',
  ],
];

const HELP = `Estoy en modo local (sin IA): entiendo frases como estas.

Para hacer:
• "¿Qué hay en la página?"
• "Agregá una nota principal arriba" (o: video + nota, 3 notas principales, bloque flexible, video principal…)
• "Buscá notas sobre la CGT" y después "poné la primera en la región 2"
• "Mové la región 3 arriba"
• "Poné autoplay en la región 2"
• "Poné https://youtu.be/… en la región 1"
• "Vaciá el espacio 2 de la región 1" · "Eliminá la región 4" · "Deshacé"

Para aprender: "¿Cómo agrego una nota?", "¿cómo publico?", "¿cómo cambio el modo del video?"…`;

// ---------- Main ----------

export async function responderLocal(
  raw: string,
  log: LogAction,
): Promise<string> {
  const text = norm(raw);
  try {
    // A deletion waiting for confirmation.
    if (pendingDelete) {
      const pending = pendingDelete;
      pendingDelete = null;
      if (
        /^(si|sí|dale|ok|confirmo|confirmar|eliminala|borrala|de una)\b/.test(
          text,
        )
      ) {
        await call("eliminar_region", { region_id: pending.id }, log);
        return `Listo, eliminé la región ${pending.posicion} (${pending.nombre}). Si fue un error, tocá "Deshacer".`;
      }
      if (/^(no|cancela|mejor no|dejala)\b/.test(text))
        return "Ok, no la elimino.";
    }

    if (
      /^(hola|buenas|buen dia|buenas tardes|buenas noches|che|hey|holis)\b/.test(
        text,
      ) &&
      text.split(" ").length <= 4
    ) {
      return `¡Hola! Te ayudo a armar la página.\n\n${HELP}`;
    }
    if (
      /(que (podes|sabes|puedes) hacer|ayuda|que entendes|comandos|opciones)$/.test(
        text,
      ) ||
      text === "ayuda"
    )
      return HELP;

    const isQuestion =
      /^(como|donde|que es|para que|puedo|se puede|hay forma)\b/.test(text);

    if (!isQuestion) {
      // Undo.
      if (/^(deshace|deshacelo|deshaz|volve atras|revertilo|undo)/.test(text)) {
        useLayoutStore.getState().undo();
        log({ text: "Deshizo el último cambio" });
        return "Listo, deshice el último cambio.";
      }

      // What's on the page.
      if (
        /que hay|ver (la )?pagina|mostrame la pagina|como esta la pagina|regiones tiene|resumen/.test(
          text,
        )
      ) {
        const regions = await page(log);
        if (regions.length === 0)
          return 'La página está vacía. Probá: "agregá una nota principal".';
        return `La página tiene ${regions.length} región(es):\n\n${regions
          .map(
            (r) =>
              `${r.posicion}. ${r.nombre}\n   ${r.espacios.map((s) => s.replace(/^(\d+): /, "espacio $1: ")).join("\n   ")}`,
          )
          .join("\n")}`;
      }

      // Search notes.
      const search = text.match(
        /^(?:busca|buscame|buscar|encontra|encontrame)\s+(?:(?:la|las|una|unas)\s+)?(?:notas?|articulos?)?\s*(?:de\s+edm\s+)?(?:sobre|de|del|acerca de|con)?\s*(.*)$/,
      );
      if (search) {
        const fuente = /\bedm\b|revista/.test(text) ? "edm" : "po";
        const query = search[1]
          .replace(/\b(de )?edm\b/, "")
          .trim()
          .replace(/^(la|el|los|las|un|una)\s+/, "");
        const data = (await call(
          "buscar_notas",
          { texto: query, fuente, cantidad: 5 },
          log,
        )) as {
          resultados: { id: string; titulo: string; fecha?: string }[];
        };
        lastResults = data.resultados;
        if (lastResults.length === 0)
          return `No encontré notas${query ? ` sobre "${query}"` : ""}. Probá con otras palabras.`;
        return `Encontré estas${query ? ` sobre "${query}"` : " (las más recientes)"}:\n\n${lastResults
          .map(
            (r, i) => `${i + 1}. ${r.titulo}${r.fecha ? ` (${r.fecha})` : ""}`,
          )
          .join("\n")}\n\nDecime, por ejemplo: "poné la 1 en la región 2".`;
      }

      // YouTube link into a region.
      const youtube = raw.match(
        /(https?:\/\/)?(www\.)?(youtube\.com\/\S+|youtu\.be\/\S+)/i,
      );
      if (youtube) {
        const region = await pickRegion(text, log);
        const espacio = slotNumber(text) ?? 1;
        const data = (await call(
          "poner_video_youtube",
          { region_id: region.id, espacio, url: youtube[0] },
          log,
        )) as { video: string };
        return `Listo, puse el video "${data.video}" en la región ${region.posicion}. Recordá guardar.`;
      }

      // Put a found note somewhere.
      const put = text.match(
        new RegExp(
          `^(?:pone|poneme|pon|coloca|mete|agrega)(?:la|las)?\\s+(?:la\\s+)?(?:nota\\s+)?(?:numero\\s+)?${NUM}\\b`,
        ),
      );
      if (put && /region|seccion|fila/.test(text)) {
        if (lastResults.length === 0)
          return 'Primero buscá la nota: por ejemplo "buscá notas sobre la CGT".';
        const n = put[1] === "ultima" ? lastResults.length : toNumber(put[1]);
        const note = n ? lastResults[n - 1] : undefined;
        if (!note)
          return `De la última búsqueda hay ${lastResults.length} resultados; elegí entre 1 y ${lastResults.length}.`;
        const region = await pickRegion(text.slice(put[0].length), log);
        let espacio = slotNumber(text);
        if (!espacio) {
          const empty = region.espacios.findIndex((s) => s.endsWith("vacío"));
          espacio = empty >= 0 ? empty + 1 : 1;
        }
        await call(
          "poner_nota",
          { region_id: region.id, espacio, nota_id: note.id },
          log,
        );
        return `Listo, puse "${note.titulo}" en la región ${region.posicion}, espacio ${espacio}. Recordá guardar.`;
      }

      // Add a region.
      if (
        /^(agrega|agregame|agregar|suma|sumale|crea|crear|pone|poneme|inserta|nueva)\b/.test(
          text,
        ) &&
        !/en (la )?(region|seccion|fila)\s/.test(text)
      ) {
        const match = TEMPLATES.find(([re]) => re.test(text));
        if (match) {
          const posicion = positionFrom(text);
          const data = (await call(
            "agregar_region",
            { tipo: match[1], ...(posicion ? { posicion } : {}) },
            log,
          )) as { posicion: number };
          return `Listo, agregué la región en la posición ${data.posicion}. Ahora podés llenarla (arrastrando notas o pidiéndomelo). Si no era lo que querías, tocá "Deshacer".`;
        }
        if (/region|seccion|bloque|fila/.test(text)) {
          return "¿Qué tipo de región? Por ejemplo: nota principal, 3 notas principales, 2/3/4 notas secundarias, cuadrícula, banner, bloque flexible, video + nota, video principal, reels, YouTube o EDM.";
        }
      }

      // Move a region.
      if (/^(move|mueve|subi|baja|lleva|pasa)/.test(text)) {
        const regions = await page(log);
        const from = regionNumber(text, regions.length);
        if (!from || !regions[from - 1])
          return '¿Qué región muevo? Por ejemplo: "mové la región 3 arriba".';
        const to = /abajo|al final|ultimo lugar/.test(text)
          ? regions.length
          : (positionFrom(text.replace(/region\s+\S+/, "")) ?? undefined);
        if (!to)
          return '¿A dónde la muevo? Decime "arriba", "al final" o "a la posición 2".';
        await call(
          "mover_region",
          { region_id: regions[from - 1].id, posicion: to },
          log,
        );
        return `Listo, moví la región ${from} a la posición ${Math.min(to, regions.length)}.`;
      }

      // Empty a slot.
      if (/^(vacia|vaciar|limpia|saca la nota|quita la nota)/.test(text)) {
        const region = await pickRegion(text, log);
        const espacio = slotNumber(text);
        if (!espacio)
          return '¿Qué espacio vacío? Por ejemplo: "vaciá el espacio 2 de la región 1".';
        await call("vaciar_espacio", { region_id: region.id, espacio }, log);
        return `Listo, vacié el espacio ${espacio} de la región ${region.posicion}.`;
      }

      // Delete a region (asks first).
      if (
        /^(elimina|eliminar|borra|borrar|saca|quita)\b/.test(text) &&
        /region|seccion|fila/.test(text)
      ) {
        const region = await pickRegion(text, log);
        const hasContent = region.espacios.some((s) => !s.endsWith("vacío"));
        if (!hasContent) {
          await call("eliminar_region", { region_id: region.id }, log);
          return `Listo, eliminé la región ${region.posicion} (estaba vacía).`;
        }
        pendingDelete = {
          id: region.id,
          nombre: region.nombre,
          posicion: region.posicion,
        };
        return `La región ${region.posicion} (${region.nombre}) tiene contenido. ¿La elimino? Respondé "sí" o "no".`;
      }

      // Video mode.
      const mode = MODES.find(([re]) => re.test(text));
      if (
        mode &&
        /region|seccion|fila/.test(text) &&
        /^(pone|poneme|cambia|cambiale|activa|deja|usa|que sea)/.test(text)
      ) {
        const region = await pickRegion(text, log);
        const espacio = slotNumber(text);
        await call(
          "configurar_region",
          {
            region_id: region.id,
            modo: mode[1],
            ...(espacio ? { espacio } : {}),
          },
          log,
        );
        return `Listo, la región ${region.posicion}${espacio ? ` (espacio ${espacio})` : ""} quedó en ${mode[2]}.`;
      }

      // "EN VIVO" tag.
      if (
        /en vivo/.test(text) &&
        /region|seccion|fila/.test(text) &&
        /^(activa|pone|saca|quita|desactiva)/.test(text)
      ) {
        const region = await pickRegion(text, log);
        const on = /^(activa|pone)/.test(text);
        await call(
          "configurar_region",
          { region_id: region.id, en_vivo: on },
          log,
        );
        return `Listo, ${on ? "activé" : "saqué"} el cartel EN VIVO de la región ${region.posicion}.`;
      }
    }

    // How-to.
    const answer = GUIDE.find(([re]) => re.test(text));
    if (answer) return answer[1];

    return `No te entendí 🤖 (estoy en modo local, sin IA).\n\n${HELP}`;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}
