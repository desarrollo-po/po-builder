// The assistant's face: a small pixel-art desk robot (big rounded white head
// with a dark screen for a face, large glowing eyes, a little body with
// stubby arms), drawn from a character grid, one SVG rect per pixel with
// crisp edges so it stays sharp at any size. No background: it stands on a
// soft shadow. It floats, looks around, blinks, and moves its mouth while it
// "talks". Animations stop for people who ask for reduced motion.

// 20 x 22. Each character is a color from PALETTE; "." is empty.
const GRID = [
  // Red cap, visor to the side (the yellow "PO" is drawn on top, at half
  // the pixel size, see PO_LETTERS).
  "......DDDDDDDD......",
  ".....DRRRRRRRRD.....",
  "....DRRRRRRRRRRDDD..",
  "....DDDDDDDDDDDDDDD.",
  // Head.
  "...owwwwwwwwwwwwo...",
  "..owwsssssssssswwo..",
  ".owwsssssssssssswwo.",
  ".owssseesssseessswo.",
  ".owssekeessekeesswo.",
  ".owsseeeesseeeesswo.",
  ".owsseeeesseeeesswo.",
  ".owssseesssseessswo.",
  ".owwcssssmmsssscwwo.",
  "..owwsssssssssswwo..",
  "...oggggggggggggo...",
  "....oooooooooooo....",
  "......oooooooo......",
  "....ooowwwwwwooo....",
  "...owwowwrrwwowwo...",
  "...owwowwwwwwowwo...",
  "....ooowggggwooo....",
  "......oooooooo......",
];

const PALETTE: Record<string, string> = {
  o: "#2c2f3a", // outline
  w: "#f6f7fa", // white shell
  g: "#d5d9e2", // shell shade
  s: "#10131b", // face screen
  e: "#6fe3ff", // eyes
  k: "#ffffff", // eye shine
  c: "#ff8db4", // cheeks
  m: "#6fe3ff", // mouth
  r: "#c8102e", // PO red
  R: "#d4122f", // cap
  D: "#8c0a1d", // cap outline and shade
  Y: "#ffd21f", // cap letters (PO_LETTERS)
};

const CSS = `
@keyframes px-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-0.6px); } }
@keyframes px-shadow { 0%, 100% { transform: scaleX(1); opacity: .32; } 50% { transform: scaleX(.86); opacity: .2; } }
@keyframes px-blink { 0%, 90%, 100% { transform: scaleY(1); } 93% { transform: scaleY(0.12); } }
@keyframes px-look { 0%, 30%, 100% { transform: translateX(0); } 40%, 55% { transform: translateX(-1px); } 65%, 80% { transform: translateX(1px); } }
@keyframes px-talk { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(2); } }
.px-body { animation: px-float 2.6s ease-in-out infinite; }
.px-shadow { transform-box: fill-box; transform-origin: center; animation: px-shadow 2.6s ease-in-out infinite; }
.px-look { animation: px-look 7s steps(1, end) infinite; }
.px-eyes { transform-box: fill-box; transform-origin: center; animation: px-blink 4.2s infinite; }
.px-mouth { transform-box: fill-box; transform-origin: center top; }
.px-talking .px-mouth { animation: px-talk 0.26s steps(2, end) infinite; }
@media (prefers-reduced-motion: reduce) { .px-body, .px-shadow, .px-look, .px-eyes, .px-talking .px-mouth { animation: none; } }
`;

// "PO" on the cap, 3 x 4 letters at half the robot's pixel size.
const PO_LETTERS = ["###.###", "#.#.#.#", "###.#.#", "#...###"];
const LETTER_PX = 0.5;
const LETTERS_X = 8.25;
const LETTERS_Y = 1;

function pixels(chars: string) {
  const out: { x: number; y: number }[] = [];
  GRID.forEach((row, y) =>
    [...row].forEach((c, x) => chars.includes(c) && out.push({ x, y })),
  );
  return out;
}

function Pixels({ chars, fill }: { chars: string; fill: string }) {
  return (
    <g fill={fill}>
      {pixels(chars).map((p) => (
        <rect
          key={`${p.x}-${p.y}`}
          x={p.x}
          y={p.y}
          width="1.03"
          height="1.03"
        />
      ))}
    </g>
  );
}

export default function PixelRobot({
  size = 64,
  talking = false,
}: {
  size?: number;
  talking?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 20 22.6"
      width={size}
      height={size * 1.13}
      shapeRendering="crispEdges"
      className={`block overflow-visible ${talking ? "px-talking" : ""}`}
      aria-hidden="true"
    >
      <style>{CSS}</style>
      <ellipse
        className="px-shadow"
        cx="10"
        cy="21.8"
        rx="5.5"
        ry="0.7"
        fill="#000"
        shapeRendering="auto"
      />
      <g className="px-body">
        {/* The screen also goes under the eyes and mouth, so nothing shows
            through when they move. */}
        <Pixels chars="sekm" fill={PALETTE.s} />
        {(["o", "w", "g", "c", "r", "R", "D"] as const).map((c) => (
          <Pixels key={c} chars={c} fill={PALETTE[c]} />
        ))}
        <g fill={PALETTE.Y}>
          {PO_LETTERS.flatMap((row, y) =>
            [...row].map((c, x) =>
              c === "#" ? (
                <rect
                  key={`po-${x}-${y}`}
                  x={LETTERS_X + x * LETTER_PX}
                  y={LETTERS_Y + y * LETTER_PX}
                  width={LETTER_PX + 0.02}
                  height={LETTER_PX + 0.02}
                />
              ) : null,
            ),
          )}
        </g>
        <g className="px-look">
          <g className="px-eyes">
            <Pixels chars="e" fill={PALETTE.e} />
            <Pixels chars="k" fill={PALETTE.k} />
          </g>
        </g>
        <g className="px-mouth">
          <Pixels chars="m" fill={PALETTE.m} />
        </g>
      </g>
    </svg>
  );
}
