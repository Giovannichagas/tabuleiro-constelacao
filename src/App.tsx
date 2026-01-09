import React, { useEffect, useMemo, useState } from "react";
import { Stage, Layer, Rect, Line, Text, Image as KonvaImage } from "react-konva";
import useImage from "use-image";

// ===================== Tipos =====================
type Side = "front" | "back";

type PieceKind =
  | "baby"
  | "dog"
  | "star"
  | "elder_man"
  | "elder_woman"
  | "woman"
  | "man"
  | "boy"
  | "girl";

type Piece = {
  id: string;
  kind: PieceKind;
  x: number; // centro
  y: number; // centro
  side: Side; // frente/fundo
};

// ===================== Config do tabuleiro (10x10) =====================
const COLS = 10;
const ROWS = 10;
const PADDING = 18;

// layout (sem scroll)
const PALETTE_W = 330; // painel esquerdo
const GAP = 14;
const TOPBAR_H = 64;
const PAGE_PADDING = 16;

// ===================== Helpers =====================
const uid = () => Math.random().toString(16).slice(2) + Date.now().toString(16);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function svgDataUri(svg: string) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeIcon(size: number, label: string, bg: string, fg = "#ffffff") {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.35)"/>
      </filter>
    </defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 3}" fill="${bg}" filter="url(#s)"/>
    <text x="50%" y="56%" text-anchor="middle" font-size="${Math.floor(size * 0.42)}"
          font-family="Arial, sans-serif" fill="${fg}">${label}</text>
  </svg>`;
  return svgDataUri(svg);
}

function getIcon(kind: PieceKind, size: number) {
  const map: Record<PieceKind, { title: string; label: string; bg: string; fg?: string }> = {
    baby: { title: "Bebê", label: "👶", bg: "#2E7DFF" },
    dog: { title: "Cachorro", label: "🐶", bg: "#9C6B3D" },
    star: { title: "Estrela", label: "★", bg: "#F2B705", fg: "#1B1B1B" },
    elder_man: { title: "Idoso", label: "👴", bg: "#6B7280" },
    elder_woman: { title: "Idosa", label: "👵", bg: "#8B5CF6" },
    woman: { title: "Mulher", label: "♀", bg: "#E11D48" },
    man: { title: "Homem", label: "♂", bg: "#0EA5E9" },
    boy: { title: "Criança (M)", label: "👦", bg: "#22C55E" },
    girl: { title: "Criança (F)", label: "👧", bg: "#F97316" },
  };
  const it = map[kind];
  return { title: it.title, src: makeIcon(size, it.label, it.bg, it.fg ?? "#ffffff") };
}

// snap para o centro do quadrante mais próximo
function snapToGrid(x: number, y: number, cell: number) {
  const gx = Math.round((x - PADDING - cell / 2) / cell);
  const gy = Math.round((y - PADDING - cell / 2) / cell);

  const cx = clamp(gx, 0, COLS - 1);
  const cy = clamp(gy, 0, ROWS - 1);

  return {
    x: PADDING + cx * cell + cell / 2,
    y: PADDING + cy * cell + cell / 2,
  };
}

// ===================== Piece component =====================
function PieceNode({
  piece,
  selected,
  pieceSize,
  onSelect,
  onMove,
}: {
  piece: Piece;
  selected: boolean;
  pieceSize: number;
  onSelect: () => void;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const icon = useMemo(() => getIcon(piece.kind, pieceSize), [piece.kind, pieceSize]);
  const [img] = useImage(icon.src);

  return (
    <>
      {selected && (
        <Rect
          x={piece.x - pieceSize / 2 - 8}
          y={piece.y - pieceSize / 2 - 8}
          width={pieceSize + 16}
          height={pieceSize + 16}
          cornerRadius={14}
          stroke="#00C853"
          strokeWidth={2}
        />
      )}

      <KonvaImage
        image={img as any}
        x={piece.x}
        y={piece.y}
        width={pieceSize}
        height={pieceSize}
        offsetX={pieceSize / 2}
        offsetY={pieceSize / 2}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onMove(piece.id, e.target.x(), e.target.y())}
      />
    </>
  );
}

const iconMap: Record<PieceKind, true> = {
  baby: true,
  dog: true,
  star: true,
  elder_man: true,
  elder_woman: true,
  woman: true,
  man: true,
  boy: true,
  girl: true,
};

export default function App() {
  const [side, setSide] = useState<Side>("front");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);

  // viewport responsivo
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1200,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // === calcula área disponível SEM scroll ===
  const mainH = Math.max(420, viewport.h - TOPBAR_H - PAGE_PADDING * 2);
  const availableW = Math.max(520, viewport.w - PALETTE_W - GAP - PAGE_PADDING * 2);
  const availableH = Math.max(420, mainH);

  // 10x10 precisa célula menor
  const cell = Math.max(52, Math.floor(Math.min(availableW / COLS, availableH / ROWS)));

  const stageW = PADDING * 2 + COLS * cell;
  const stageH = PADDING * 2 + ROWS * cell;

  const pieceSize = clamp(Math.floor(cell * 0.62), 34, 70);

  const visiblePieces = useMemo(() => pieces.filter((p) => p.side === side), [pieces, side]);
  const selectedPiece = useMemo(() => pieces.find((p) => p.id === selectedId) ?? null, [pieces, selectedId]);

  function addPiece(kind: PieceKind) {
    const center = snapToGrid(stageW / 2, stageH / 2, cell);
    const p: Piece = { id: uid(), kind, x: center.x, y: center.y, side };
    setPieces((prev) => [p, ...prev]);
    setSelectedId(p.id);
  }

  function movePiece(id: string, x: number, y: number) {
    const snapped = snapToGrid(x, y, cell);
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, x: snapped.x, y: snapped.y } : p)));
  }

  function removeSelected() {
    if (!selectedId) return;
    setPieces((prev) => prev.filter((p) => p.id !== selectedId));
    setSelectedId(null);
  }

  function moveSelectedToOtherSide() {
    if (!selectedPiece) return;
    const other: Side = selectedPiece.side === "front" ? "back" : "front";
    setPieces((prev) => prev.map((p) => (p.id === selectedPiece.id ? { ...p, side: other } : p)));
    setSelectedId(null);
  }

  const boardBg = side === "front" ? "#101418" : "#14121A";
  const labelColor = "rgba(255,255,255,0.35)";

  // letras A,B,C,D nos cantos de cada quadrante
  const cornerLabels = useMemo(() => {
    const list: { r: number; c: number; x: number; y: number }[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        list.push({ r, c, x: PADDING + c * cell, y: PADDING + r * cell });
      }
    }
    return list;
  }, [cell]);

  return (
    <div style={styles.page}>
      <div style={styles.topbar}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>Tabuleiro – Constelação (Web)</h2>
          <span style={styles.badge}>{side === "front" ? "FRENTE" : "FUNDO"}</span>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setSide("front")} style={styles.btn}>Frente</button>
          <button onClick={() => setSide("back")} style={styles.btn}>Fundo</button>
        </div>
      </div>

      <div style={{ ...styles.main, height: mainH }}>
        {/* Paleta */}
        <div style={{ ...styles.palette, height: "100%" }}>
          <div style={{ fontWeight: 800, marginBottom: 10 }}>Peças</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {(Object.keys(iconMap) as PieceKind[]).map((k) => (
              <button key={k} onClick={() => addPiece(k)} style={styles.pieceBtn}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{getIcon(k, 56).title}</span>
              </button>
            ))}
          </div>

          <div style={{ marginTop: 14, fontWeight: 800 }}>Selecionado</div>
          <div style={{ marginTop: 6, opacity: 0.9 }}>
            {selectedPiece ? getIcon(selectedPiece.kind, 56).title : "Nenhum"}
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button onClick={removeSelected} style={styles.btnDanger} disabled={!selectedId}>
              Remover
            </button>
            <button onClick={moveSelectedToOtherSide} style={styles.btnGhost} disabled={!selectedId}>
              Mover p/ outra face
            </button>
          </div>

          <div style={{ marginTop: 14, fontSize: 12, opacity: 0.75 }}>
            Dica: arraste e solte. As peças encaixam no quadrante mais próximo.
          </div>
        </div>

        {/* Tabuleiro */}
        <div style={{ ...styles.boardWrap, height: "100%" }}>
          <Stage width={stageW} height={stageH} style={{ borderRadius: 16 }}>
            <Layer>
              <Rect x={0} y={0} width={stageW} height={stageH} fill={boardBg} />

              {/* grid linhas */}
              {Array.from({ length: COLS + 1 }).map((_, i) => {
                const x = PADDING + i * cell;
                return (
                  <Line
                    key={"v" + i}
                    points={[x, PADDING, x, PADDING + ROWS * cell]}
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth={1}
                  />
                );
              })}
              {Array.from({ length: ROWS + 1 }).map((_, i) => {
                const y = PADDING + i * cell;
                return (
                  <Line
                    key={"h" + i}
                    points={[PADDING, y, PADDING + COLS * cell, y]}
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth={1}
                  />
                );
              })}

              {/* ABCD em cada quadrante */}
              {cornerLabels.map(({ r, c, x, y }) => {
                const pad = 6;
                const font = 11;

                const topLeft = { x: x + pad, y: y + 4 };
                const topRight = { x: x + cell - 18, y: y + 4 };
                const bottomLeft = { x: x + pad, y: y + cell - 16 };
                const bottomRight = { x: x + cell - 18, y: y + cell - 16 };

                return (
                  <React.Fragment key={`${r}-${c}`}>
                    <Text text="A" x={topLeft.x} y={topLeft.y} fontSize={font} fill={labelColor} />
                    <Text text="B" x={topRight.x} y={topRight.y} fontSize={font} fill={labelColor} />
                    <Text text="C" x={bottomLeft.x} y={bottomLeft.y} fontSize={font} fill={labelColor} />
                    <Text text="D" x={bottomRight.x} y={bottomRight.y} fontSize={font} fill={labelColor} />
                  </React.Fragment>
                );
              })}
            </Layer>

            <Layer>
              {visiblePieces.map((p) => (
                <PieceNode
                  key={p.id}
                  piece={p}
                  selected={p.id === selectedId}
                  pieceSize={pieceSize}
                  onSelect={() => setSelectedId(p.id)}
                  onMove={movePiece}
                />
              ))}
            </Layer>
          </Stage>
        </div>
      </div>
    </div>
  );
}

// ===================== estilos web =====================
const styles: Record<string, React.CSSProperties> = {
  page: {
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
    padding: PAGE_PADDING,
    background: "#0b0f12",
    color: "#fff",
    height: "100vh",
    overflow: "hidden", // ✅ sem scroll
    boxSizing: "border-box",
  },
  topbar: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
    marginBottom: 10,
    flexWrap: "wrap",
    height: TOPBAR_H,
  },
  badge: {
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(255,255,255,0.10)",
    border: "1px solid rgba(255,255,255,0.14)",
    fontWeight: 800,
    fontSize: 12,
  },
  main: {
    display: "grid",
    gridTemplateColumns: `${PALETTE_W}px 1fr`,
    gap: GAP,
    alignItems: "stretch",
  },
  palette: {
    padding: 14,
    borderRadius: 16,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    overflow: "hidden", // sem scroll
  },
  boardWrap: {
    padding: 14,
    borderRadius: 16,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    width: "100%",
    overflow: "hidden", // ✅ sem scroll
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  btn: {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(74,182,37,0.85)",
    color: "#fff",
    fontWeight: 900,
    cursor: "pointer",
  },
  btnGhost: {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.06)",
    color: "#fff",
    fontWeight: 900,
    cursor: "pointer",
  },
  btnDanger: {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,77,77,0.25)",
    color: "#fff",
    fontWeight: 900,
    cursor: "pointer",
  },
  pieceBtn: {
    padding: "10px 10px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    color: "#fff",
    cursor: "pointer",
    textAlign: "left",
  },
};
