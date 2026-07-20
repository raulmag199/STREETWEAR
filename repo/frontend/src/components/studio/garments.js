// Simple SVG path definitions for garment silhouettes.
// Coordinates are designed to fit inside a 480 x 560 viewBox.
// Each garment provides:
//  - path: main body outline (colored via `fill`)
//  - stroke color kept subtle so any base color still reads
//  - printableArea: {left, top, width, height} in canvas units
//    (Fabric.js coordinates, matches canvas size we render below)

export const CANVAS_W = 480;
export const CANVAS_H = 560;

export const PRINT_AREAS = {
  tshirt: {
    front: { left: 155, top: 200, width: 170, height: 210 },
    back: { left: 155, top: 180, width: 170, height: 230 },
  },
  longsleeve: {
    front: { left: 155, top: 200, width: 170, height: 210 },
    back: { left: 155, top: 180, width: 170, height: 230 },
  },
  hoodie: {
    front: { left: 160, top: 220, width: 160, height: 100 },
    back: { left: 155, top: 200, width: 170, height: 230 },
  },
  pants: {
    front: { left: 160, top: 260, width: 78, height: 200 },
    back: { left: 152, top: 240, width: 176, height: 130 },
  },
};

// SVG paths — clean, iconic technical-flat style. viewBox 480 x 560
export const GARMENTS = {
  tshirt: {
    name: "T-Shirt",
    front: {
      body:
        "M140,110 L200,110 Q240,148 280,110 L340,110 L420,175 L340,205 L336,505 Q240,522 144,505 L140,205 L60,175 Z",
      details: [
        // Sleeve seam left
        "M140,205 L60,175",
        // Sleeve seam right
        "M340,205 L420,175",
      ],
    },
    back: {
      body:
        "M140,110 L210,110 Q240,124 270,110 L340,110 L420,175 L340,205 L336,505 Q240,522 144,505 L140,205 L60,175 Z",
      details: [
        "M140,205 L60,175",
        "M340,205 L420,175",
        // Center back seam
        "M240,110 L240,505",
      ],
    },
  },
  longsleeve: {
    name: "Longsleeve",
    front: {
      body:
        "M140,110 L200,110 Q240,148 280,110 L340,110 L418,150 L418,470 L354,485 L340,208 L336,505 Q240,522 144,505 L140,208 L126,485 L62,470 L62,150 Z",
      details: [
        // Cuff lines
        "M62,470 L126,485",
        "M418,470 L354,485",
        // Sleeve inner seam
        "M340,208 L354,485",
        "M140,208 L126,485",
      ],
    },
    back: {
      body:
        "M140,110 L210,110 Q240,124 270,110 L340,110 L418,150 L418,470 L354,485 L340,208 L336,505 Q240,522 144,505 L140,208 L126,485 L62,470 L62,150 Z",
      details: [
        "M62,470 L126,485",
        "M418,470 L354,485",
        "M340,208 L354,485",
        "M140,208 L126,485",
        "M240,110 L240,505",
      ],
    },
  },
  hoodie: {
    name: "Hoodie",
    front: {
      body:
        "M140,110 L188,88 Q240,42 292,88 L340,110 L420,182 L340,210 L336,510 Q240,527 144,510 L140,210 L60,182 Z",
      details: [
        // Hood inner curve
        "M204,96 Q240,64 276,96 Q276,132 240,140 Q204,132 204,96 Z",
        // Sleeve seams
        "M140,210 L60,182",
        "M340,210 L420,182",
        // Kangaroo pocket (rounded trapezoid)
        "M165,340 L315,340 L328,420 L152,420 Z",
        // Pocket opening lines
        "M180,350 L180,410",
        "M300,350 L300,410",
      ],
    },
    back: {
      body:
        "M140,110 L188,88 Q240,42 292,88 L340,110 L420,182 L340,210 L336,510 Q240,527 144,510 L140,210 L60,182 Z",
      details: [
        // Hood back panel
        "M188,88 Q240,72 292,88 L288,150 Q240,158 192,150 Z",
        // Sleeve seams
        "M140,210 L60,182",
        "M340,210 L420,182",
        // Center back seam
        "M240,88 L240,510",
      ],
    },
  },
  pants: {
    name: "Pants",
    front: {
      body:
        "M172,100 L308,100 L318,244 L342,528 L266,528 L246,278 L240,278 L234,278 L214,528 L138,528 L162,244 Z",
      details: [
        // Waistband
        "M172,120 L308,120",
        // Center fly
        "M240,102 L240,180",
        // Left/right hip lines
        "M172,120 L162,244",
        "M308,120 L318,244",
        // Crotch V
        "M234,278 L240,258 L246,278",
      ],
    },
    back: {
      body:
        "M172,100 L308,100 L318,244 L342,528 L266,528 L246,278 L240,278 L234,278 L214,528 L138,528 L162,244 Z",
      details: [
        // Waistband
        "M172,120 L308,120",
        // Yoke line
        "M172,150 Q240,164 308,150",
        // Left back pocket
        "M190,190 L228,190 L228,224 L190,224 Z",
        // Right back pocket
        "M252,190 L290,190 L290,224 L252,224 Z",
        // Inseam vertical
        "M234,278 L240,258 L246,278",
      ],
    },
  },
};
