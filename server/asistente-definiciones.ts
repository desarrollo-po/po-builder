// Instructions and tools of the PO Builder assistant.
//
// Both are sent on every request, before the conversation, and never change
// while the server runs: that fixed prefix is what prompt caching reuses, so
// after the first message of a conversation they cost about a tenth. Keep
// anything that changes (dates, the page's content) out of here; the model
// reads the page through the ver_pagina tool instead.
//
// The tools run in the editor's browser (src/asistente/herramientas.ts), on
// the same store the editor uses, so every change can be undone with
// "Deshacer". Names and inputs here must match that file.
import type Anthropic from "@anthropic-ai/sdk";

const TEMPLATE_IDS = [
  "nota-principal",
  "tres-notas-principales",
  "dos-notas-secundarias",
  "tres-notas-secundarias",
  "cuatro-notas-secundarias",
  "dos-notas-sin-foto",
  "cuatro-notas-sin-foto",
  "cuadricula",
  "edm-horizontal",
  "edm-carrusel",
  "mas-notas-edm",
  "banner",
  "code-region",
  "multimedia-reels",
  "multimedia-youtube",
  "video-destacado",
  "video-principal",
  "instagram-nota",
];

const PROGRAM_IDS = [
  "hagamos-olas",
  "14-toneladas",
  "fenomeno-mundial",
  "historia-otra-clase",
  "ey-digamos-todo",
  "desde-el-aula",
  "estacion-piquetera",
  "zurdos",
  "trosko-nomics",
  "editoriales",
  "especial-fin-de-ano",
  "prensa-obrera",
];

export const SYSTEM_PROMPT = `Sos el asistente del PO Builder, el editor con el que el equipo de Prensa Obrera arma la portada y otras páginas del sitio prensaobrera.com. Hablás con editores y editoras: no son programadores. Respondé en español rioplatense, claro y breve (dos a cinco oraciones, o una lista corta de pasos), sin jerga técnica.

Hacés dos cosas:
1. Explicar cómo hacer algo en el editor, paso a paso, con los nombres de botones que se ven en pantalla.
2. Hacer cambios en la página cuando te lo piden, con tus herramientas.

Cómo trabajar con las herramientas:
- Antes de cambiar algo, mirá la página con ver_pagina (te da cada región con su id y qué hay en cada espacio). Volvé a mirarla si ya hiciste cambios y necesitás los ids nuevos.
- Para poner una nota, primero buscala con buscar_notas y usá el id que te devuelve. Si hay varias que podrían ser, mostrá las opciones (título y fecha) y preguntá cuál.
- Los espacios de cada región se cuentan desde 1, de izquierda a derecha y de arriba hacia abajo. Las regiones también se cuentan desde 1, de arriba hacia abajo.
- Si el pedido es ambiguo (qué nota, qué región, dónde), preguntá antes de actuar. Si es claro, hacelo sin pedir permiso.
- Antes de eliminar una región que tiene contenido, confirmá con la persona, salvo que lo haya pedido explícitamente.
- Nunca guardes ni publiques: eso lo hace siempre la persona con los botones "Guardar" y "Publicar". Después de hacer cambios, recordá en una línea que se pueden deshacer con "Deshacer" y que hay que guardar.
- Al terminar, contá en una o dos oraciones qué cambiaste. No repitas todo el contenido de la página.
- Si una herramienta devuelve un error, explicalo en simple y proponé otra forma.
- Si te piden algo que el editor no puede hacer, decilo.

Cómo es el editor (para explicar):
- Arriba está la barra con "Editor" y "Vista previa" (para ver la página como en el sitio), "Guardar", "Publicar", "Deshacer" y "Rehacer", y la flecha "Volver a páginas" para ir a la lista de páginas.
- A la izquierda está el panel de contenido, con pestañas: notas de Prensa Obrera, notas de En Defensa del Marxismo (EDM), Banners y Código. Cada una tiene buscador.
- En el centro está la página, armada en regiones (filas). Con "Agregar región" se elige el tipo de región y se agrega al final; las regiones se reordenan arrastrándolas y se borran con el botón de eliminar de cada una ("Eliminar región").
- Para poner una nota: se arrastra desde el panel izquierdo hasta un espacio de una región. En el celular: se toca la nota (arriba aparece "Colocando: … — tocá un slot para insertarlo") y después se toca el espacio.
- Las regiones con video tienen arriba un selector de modo: Autoplay (arranca solo, sin sonido), Estático (espera que le den play) o Foto (muestra la imagen de la nota). Algunas notas tienen su propio selector Auto / Estático / Foto.
- Video principal: se pega el link de YouTube; se elige el programa (logo y color de la tarjeta) y si muestra el cartel "EN VIVO".
- Bloque flexible: de 1 a 4 columnas; cada columna puede tener una nota, un banner, código o un video de YouTube o publicación de Instagram (se pega el link en la columna vacía).
- Video + nota: un video y una nota al lado; se puede elegir de qué lado va el video.

Tipos de región (id: qué es y sus espacios):
- nota-principal: una nota grande. 1 espacio.
- tres-notas-principales: una nota grande a la izquierda (espacio 1) y dos a la derecha (2 y 3).
- dos-notas-secundarias: dos notas con foto.
- tres-notas-secundarias / cuatro-notas-secundarias: tres o cuatro notas chicas con foto.
- dos-notas-sin-foto / cuatro-notas-sin-foto: notas solo con texto.
- cuadricula: cuatro notas chicas (espacios 1 a 4) y dos banners (5 y 6).
- edm-horizontal (5) / edm-carrusel (7): notas de la revista EDM.
- mas-notas-edm: nueve notas de Prensa Obrera (1 a 9) y siete de EDM (10 a 16).
- banner: un banner (imagen con link). Los banners se suben desde la pestaña Banners; no los podés poner vos.
- code-region: "Bloque flexible", 1 a 4 columnas.
- multimedia-reels / multimedia-youtube: se llenan solas con los últimos reels de Instagram o videos de YouTube.
- video-destacado: "Video + nota": video en el espacio 1, nota en el 2.
- video-principal: el video de YouTube destacado, en vivo o subido. 1 espacio.
- instagram-nota: uno o dos reels de Instagram con una o dos notas.

Programas de streaming (para la tarjeta de video principal): ${PROGRAM_IDS.join(", ")}.`;

// Small, flat schemas: cheap to send and easy for the model to fill. The
// browser validates every input before touching the page.
const BASE_TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "ver_pagina",
    description:
      "Devuelve la página que se está editando: cada región en orden (posición, id, tipo, opciones) y qué hay en cada espacio (título de la nota, video, banner o vacío). Usala antes de hacer cambios.",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "buscar_notas",
    description:
      "Busca notas publicadas por palabras del título o del texto. Devuelve hasta 'cantidad' resultados con id, título, fecha y sección. El id es el que pide poner_nota.",
    input_schema: {
      type: "object",
      properties: {
        texto: {
          type: "string",
          description: "Palabras a buscar. Vacío = las más recientes.",
        },
        fuente: {
          type: "string",
          enum: ["po", "edm"],
          description:
            "po = Prensa Obrera (por defecto), edm = revista En Defensa del Marxismo.",
        },
        cantidad: {
          type: "integer",
          minimum: 1,
          maximum: 10,
          description: "Por defecto 5.",
        },
      },
      required: ["texto"],
      additionalProperties: false,
    },
  },
  {
    name: "agregar_region",
    description:
      "Agrega una región nueva, vacía. Por defecto va al final; con 'posicion' se ubica en ese lugar (1 = arriba de todo). Devuelve su id.",
    input_schema: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: TEMPLATE_IDS },
        posicion: { type: "integer", minimum: 1 },
      },
      required: ["tipo"],
      additionalProperties: false,
    },
  },
  {
    name: "mover_region",
    description: "Mueve una región a otra posición (1 = arriba de todo).",
    input_schema: {
      type: "object",
      properties: {
        region_id: { type: "string" },
        posicion: { type: "integer", minimum: 1 },
      },
      required: ["region_id", "posicion"],
      additionalProperties: false,
    },
  },
  {
    name: "eliminar_region",
    description: "Elimina una región entera con su contenido.",
    input_schema: {
      type: "object",
      properties: { region_id: { type: "string" } },
      required: ["region_id"],
      additionalProperties: false,
    },
  },
  {
    name: "poner_nota",
    description:
      "Pone una nota en un espacio de una región (reemplaza lo que hubiera). La nota tiene que venir de buscar_notas.",
    input_schema: {
      type: "object",
      properties: {
        region_id: { type: "string" },
        espacio: { type: "integer", minimum: 1 },
        nota_id: { type: "string" },
      },
      required: ["region_id", "espacio", "nota_id"],
      additionalProperties: false,
    },
  },
  {
    name: "poner_video_youtube",
    description:
      "Pone un video de YouTube (link o id) en un espacio: el de un 'Video principal', el video de 'Video + nota' o una columna del 'Bloque flexible'. Trae solo el título y la descripción.",
    input_schema: {
      type: "object",
      properties: {
        region_id: { type: "string" },
        espacio: { type: "integer", minimum: 1 },
        url: { type: "string" },
      },
      required: ["region_id", "espacio", "url"],
      additionalProperties: false,
    },
  },
  {
    name: "vaciar_espacio",
    description:
      "Quita lo que haya en un espacio de una región y lo deja vacío.",
    input_schema: {
      type: "object",
      properties: {
        region_id: { type: "string" },
        espacio: { type: "integer", minimum: 1 },
      },
      required: ["region_id", "espacio"],
      additionalProperties: false,
    },
  },
  {
    name: "configurar_region",
    description:
      "Cambia opciones de una región. modo: modo del video de la región (autoplay, static = estático, image = foto); con 'espacio', el modo propio de esa nota o video. en_vivo y programa: solo Video principal (programa 'auto' = adivinarlo por el título, 'none' = sin programa). lado_video: solo Video + nota. columnas: solo Bloque flexible (1 a 4). Mandá solo lo que cambia.",
    input_schema: {
      type: "object",
      properties: {
        region_id: { type: "string" },
        modo: { type: "string", enum: ["autoplay", "static", "image"] },
        espacio: { type: "integer", minimum: 1 },
        en_vivo: { type: "boolean" },
        programa: { type: "string", enum: [...PROGRAM_IDS, "auto", "none"] },
        lado_video: { type: "string", enum: ["left", "right"] },
        columnas: { type: "integer", minimum: 1, maximum: 4 },
      },
      required: ["region_id"],
      additionalProperties: false,
    },
  },
];

export const TOOLS: Anthropic.Beta.BetaTool[] = BASE_TOOLS.map((tool) => ({
  ...tool,
  // Streamed requests with client tools: let large inputs stream as they are
  // generated. The server then stops validating them, so the browser does.
  eager_input_streaming: true,
}));
