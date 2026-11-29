/**
 * ============================================================================
 * SUIVI RAPIDE DU POURCENTAGE DE GRATTAGE (ZÉRO GPU READBACK / ZERO getImageData)
 * ============================================================================
 * Remplace getImageData() sur un canvas Retina complet (qui bloque le thread GPU
 * d'iOS Safari plusieurs millisecondes par geste) par une grille binaire compacte
 * en RAM CPU (5 KB) mise à jour en O(aire du pinceau).
 */

export function createScratchMask(viewportWidth, viewportHeight, cols = 64, rows = 80) {
    const safeW = Math.max(1, Number(viewportWidth) || 1);
    const safeH = Math.max(1, Number(viewportHeight) || 1);
    const gridCols = Math.max(8, Math.round(cols));
    const gridRows = Math.max(8, Math.round(rows));
    const totalCells = gridCols * gridRows;
    const cells = new Uint8Array(totalCells);
    let clearedCells = 0;

    function markCircle(cx, cy, radius) {
        if (radius <= 0) return;
        const scaleX = gridCols / safeW;
        const scaleY = gridRows / safeH;

        const minCol = Math.max(0, Math.floor((cx - radius) * scaleX));
        const maxCol = Math.min(gridCols - 1, Math.ceil((cx + radius) * scaleX));
        const minRow = Math.max(0, Math.floor((cy - radius) * scaleY));
        const maxRow = Math.min(gridRows - 1, Math.ceil((cy + radius) * scaleY));
        const rSq = radius * radius;

        for (let r = minRow; r <= maxRow; r++) {
            const cellY = (r + 0.5) / scaleY;
            const dy = cellY - cy;
            const dySq = dy * dy;
            const rowOffset = r * gridCols;
            for (let c = minCol; c <= maxCol; c++) {
                const idx = rowOffset + c;
                if (cells[idx] === 1) continue;
                const cellX = (c + 0.5) / scaleX;
                const dx = cellX - cx;
                if (dx * dx + dySq <= rSq) {
                    cells[idx] = 1;
                    clearedCells++;
                }
            }
        }
    }

    function markStroke(x1, y1, x2, y2, radius) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) {
            markCircle(x2, y2, radius);
            return;
        }
        const step = Math.max(2, radius * 0.45);
        const steps = Math.ceil(dist / step);
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            markCircle(x1 + dx * t, y1 + dy * t, radius);
        }
    }

    function getClearedRatio() {
        return clearedCells / totalCells;
    }

    function reset() {
        cells.fill(0);
        clearedCells = 0;
    }

    return {
        markCircle,
        markStroke,
        getClearedRatio,
        reset,
        totalCells
    };
}
