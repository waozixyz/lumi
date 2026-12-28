export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanelRegion {
  x: number;
  width: number;
  top: number;
  height: number;
  below: boolean;
}

export function spotlightFocus(
  anchor: Rectangle,
  width: number,
  height: number
): Rectangle {
  const left = Math.max(0, anchor.x - 8),
    top = Math.max(0, anchor.y - 8);
  const right = Math.min(width, anchor.x + anchor.width + 8),
    bottom = Math.min(height, anchor.y + anchor.height + 8);
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top)
  };
}

export const spotlightSide = 82;

export function spotlightRegion(
  focus: Rectangle,
  width: number,
  height: number,
  side = 0,
  centered = false,
  title?: Rectangle
): PanelRegion {
  const panelWidth = Math.min(320 + side, width - 24);
  const x = Math.max(12, Math.min(width - panelWidth - 12, focus.x));
  const belowTop = focus.y + focus.height + 12;
  const below = height - 12 - belowTop,
    above = focus.y - 24;
  if (centered) {
    // Reserve the same space for the longest card on every step. Align the
    // top edges so shorter copy never moves Lumi or the close button.
    const card = panelWidth - side < 250 ? 226 : 190;
    const middle = Math.floor((height - card) / 2);
    const centerX = Math.floor((width - panelWidth) / 2);
    const beside = focus.x >= panelWidth + 24 && Math.max(above, below) < card;
    const useBelow = !beside && below > above;
    let start = useBelow ? belowTop : 12;
    let end = useBelow || beside ? height - 12 : focus.y - 12;
    // Keep the slide dots and caption together below the tour.
    if (title && title.y - 28 >= start + 160) {
      end = Math.min(end, title.y - 28);
    }
    if (useBelow && end - start >= 200) start += 40;
    const top = Math.max(start, Math.min(middle, end - card));
    return {
      x: beside ? Math.min(centerX, focus.x - panelWidth - 12) : centerX,
      width: panelWidth, top, height: Math.max(1, end - top), below: useBelow
    };
  }
  if (Math.max(below, above) < 160) {
    return { x, width: panelWidth, top: 12, height: height - 24, below: false };
  }
  if (below >= above) {
    return { x, width: panelWidth, top: belowTop, height: below, below: true };
  }
  return { x, width: panelWidth, top: 12, height: above, below: false };
}

export function spotlightRadius(focus: Rectangle, shape: "pill" | "rounded"): number {
  return Math.max(
    0,
    Math.min(
      shape === "pill" ? Math.min(focus.width, focus.height) / 2 : 16,
      focus.width / 2,
      focus.height / 2
    )
  );
}

// Trace counterclockwise so this contour cuts a hole in the clockwise backdrop.
export function spotlightOutline(box: Rectangle, shape: "pill" | "rounded"): string {
  const r = spotlightRadius(box, shape);
  const left = box.x, top = box.y;
  const right = left + box.width, bottom = top + box.height;
  const arc = `A${r} ${r} 0 0 0 `;
  return `M${left + r} ${top}${arc}${left} ${top + r}` +
    `V${bottom - r}${arc}${left + r} ${bottom}` +
    `H${right - r}${arc}${right} ${bottom - r}` +
    `V${top + r}${arc}${right - r} ${top}Z`;
}
