/**
 * Paints the desk mat: off-white paper, a big red sun, ink mountains and an
 * original brush-style samurai standing with a raised katana. Drawn once on a
 * canvas, so there are no image assets.
 *
 * The canvas maps onto the mat with x = left to right and y = back to front.
 */
export function paintSamuraiMat(c: HTMLCanvasElement) {
  const W = (c.width = 2048);
  const H = (c.height = 614);
  const g = c.getContext("2d")!;
  let seed = 11;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // paper
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(120,110,90,${r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2);
  }

  const cx = 1420; // where the samurai stands (left of the mouse)
  const ground = H - 70;

  // red sun behind him
  g.fillStyle = "#d7262e";
  g.beginPath();
  g.arc(cx + 40, 230, 175, 0, Math.PI * 2);
  g.fill();

  // ink mountains along the left and a mist line
  const ridge = (y0: number, amp: number, alpha: number, x0: number, x1: number) => {
    g.fillStyle = `rgba(22,22,26,${alpha})`;
    g.beginPath();
    g.moveTo(x0, H);
    for (let x = x0; x <= x1; x += 16) {
      const k = (x - x0) / (x1 - x0);
      const peak = Math.sin(k * Math.PI * 3.2 + y0) * 0.5 + Math.sin(k * Math.PI * 7.1) * 0.2;
      // rise from the bottom edge at both ends so there are no hard cut-offs
      const env = Math.sin(k * Math.PI);
      g.lineTo(x, H - (H - y0 + amp * Math.max(0, peak + 0.4)) * Math.pow(env, 0.5));
    }
    g.lineTo(x1, H);
    g.closePath();
    g.fill();
  };
  ridge(470, 260, 0.08, 0, 1250);
  ridge(520, 180, 0.14, 120, 1100);
  ridge(575, 120, 0.22, 0, 900);

  // flying birds
  g.strokeStyle = "rgba(20,20,24,0.75)";
  g.lineWidth = 3;
  g.lineCap = "round";
  [
    [1020, 120, 18],
    [1075, 95, 14],
    [1110, 140, 11],
    [980, 160, 9],
  ].forEach(([x, y, s]) => {
    g.beginPath();
    g.moveTo(x - s, y);
    g.quadraticCurveTo(x - s / 2, y - s / 2, x, y);
    g.quadraticCurveTo(x + s / 2, y - s / 2, x + s, y);
    g.stroke();
  });

  // ---- the samurai, in solid ink ----
  const ink = "#121214";
  g.fillStyle = ink;
  const poly = (pts: number[][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };

  // wide-stance hakama legs
  poly([
    [cx - 60, 345],
    [cx + 60, 345],
    [cx + 150, ground],
    [cx + 60, ground],
    [cx + 5, 430],
    [cx - 55, ground],
    [cx - 150, ground],
  ]);
  // feet
  poly([[cx - 160, ground], [cx - 95, ground], [cx - 92, ground + 14], [cx - 170, ground + 14]]);
  poly([[cx + 95, ground], [cx + 160, ground], [cx + 172, ground + 14], [cx + 92, ground + 14]]);
  // armour skirt plates
  for (let i = -2; i <= 2; i++) {
    poly([
      [cx + i * 30 - 16, 300],
      [cx + i * 30 + 16, 300],
      [cx + i * 38 + 22, 370],
      [cx + i * 38 - 22, 370],
    ]);
  }
  // torso
  poly([
    [cx - 70, 175],
    [cx + 70, 175],
    [cx + 58, 305],
    [cx - 58, 305],
  ]);
  // big shoulder plates
  poly([[cx - 72, 170], [cx - 140, 190], [cx - 150, 265], [cx - 80, 245]]);
  poly([[cx + 72, 170], [cx + 140, 190], [cx + 150, 265], [cx + 80, 245]]);
  // arms raised to the right, hands together on the hilt
  poly([[cx + 90, 190], [cx + 125, 205], [cx + 205, 135], [cx + 185, 112]]);
  poly([[cx - 90, 195], [cx - 60, 220], [cx + 190, 128], [cx + 175, 105]]);
  g.beginPath();
  g.arc(cx + 195, 118, 22, 0, Math.PI * 2);
  g.fill();
  // head and helmet with a flared neck guard
  g.beginPath();
  g.arc(cx, 140, 38, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(cx, 118, 52, 40, 0, Math.PI, 0);
  g.fill();
  poly([[cx - 50, 118], [cx + 50, 118], [cx + 82, 160], [cx - 82, 160]]);
  // two curved horns rising from the helmet front, in red
  g.strokeStyle = "#d7262e";
  g.lineWidth = 10;
  g.lineCap = "round";
  [-1, 1].forEach((sd) => {
    g.beginPath();
    g.moveTo(cx + sd * 8, 98);
    g.quadraticCurveTo(cx + sd * 70, 90, cx + sd * 78, 22);
    g.stroke();
  });
  g.fillStyle = "#d7262e";
  g.beginPath();
  g.arc(cx, 100, 10, 0, Math.PI * 2);
  g.fill();
  // eye slit, cut out of the mask
  g.fillStyle = "#f4f1ea";
  g.fillRect(cx - 22, 134, 44, 5);
  // belt and lacing marks on the armour
  g.fillStyle = "#d7262e";
  g.fillRect(cx - 60, 292, 120, 12);
  g.strokeStyle = "rgba(244,241,234,0.55)";
  g.lineWidth = 3;
  for (let y = 200; y < 290; y += 18) {
    g.beginPath();
    g.moveTo(cx - 58, y);
    g.lineTo(cx + 58, y);
    g.stroke();
  }

  // katana: long, slightly curved blade raised over his head
  g.strokeStyle = ink;
  g.lineCap = "round";
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(cx + 175, 140);
  g.lineTo(cx + 215, 96);
  g.stroke();
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx + 215, 96);
  g.quadraticCurveTo(cx + 300, 0, cx + 420, -10);
  g.stroke();
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(cx + 205, 112);
  g.lineTo(cx + 228, 84);
  g.stroke();

  // dry-brush flecks around the figure
  g.fillStyle = "rgba(18,18,20,0.55)";
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = 150 + r() * 120;
    g.fillRect(cx + Math.cos(a) * d, 300 + Math.sin(a) * d * 0.9, 2 + r() * 6, 1 + r() * 2);
  }
  // ground stroke
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(cx - 330, ground + 12);
  g.quadraticCurveTo(cx, ground + 2, cx + 340, ground + 16);
  g.quadraticCurveTo(cx, ground + 26, cx - 330, ground + 12);
  g.fill();

  // red seal stamp in the corner
  g.fillStyle = "#c8202a";
  g.fillRect(1900, 420, 64, 96);
  g.fillStyle = "#f4f1ea";
  g.fillRect(1912, 434, 40, 6);
  g.fillRect(1929, 434, 6, 70);
  g.fillRect(1912, 470, 40, 6);
  g.fillRect(1912, 498, 40, 6);

  // thin border stitched round the edge
  g.strokeStyle = "#1c1c20";
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
}
