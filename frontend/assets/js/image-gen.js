/**
 * Terra Tontine — Génération d'images PNG (reçus, échéanciers) côté client via canvas.
 * window.TerraImage.receipt({...}) et window.TerraImage.table({...}) déclenchent un téléchargement.
 */
(function () {
  const GREEN = '#4a7c59';
  const CREAM = '#faf6f0';
  const INK = '#2e3230';
  const MUTED = '#74796e';
  const LINE = '#c4c8bc';
  const SCALE = 2; // netteté (HiDPI)

  function newCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w * SCALE;
    c.height = h * SCALE;
    const ctx = c.getContext('2d');
    ctx.scale(SCALE, SCALE);
    return { c, ctx, w, h };
  }

  function header(ctx, w, title) {
    ctx.fillStyle = GREEN;
    ctx.fillRect(0, 0, w, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = "bold 22px Georgia, 'Literata', serif";
    ctx.fillText('🌱 Terra Tontine', 24, 34);
    ctx.font = "13px Arial, sans-serif";
    ctx.fillStyle = '#d8f0de';
    ctx.fillText(title, 24, 56);
  }

  function footer(ctx, w, h, text) {
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(24, h - 46);
    ctx.lineTo(w - 24, h - 46);
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.font = '11px Arial, sans-serif';
    const date = new Date().toLocaleString('fr-FR');
    ctx.fillText(text || 'Document généré par Terra Tontine', 24, h - 26);
    ctx.textAlign = 'right';
    ctx.fillText(date, w - 24, h - 26);
    ctx.textAlign = 'left';
  }

  function save(canvas, filename) {
    const w = canvas.width / SCALE;
    const h = canvas.height / SCALE;
    const base = filename.replace(/\.(png|jpe?g)$/i, '');
    const jspdf = window.jspdf;
    if (jspdf && jspdf.jsPDF) {
      const pdf = new jspdf.jsPDF({ unit: 'px', format: [w, h], orientation: w > h ? 'l' : 'p' });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, w, h);
      pdf.save(`${base}.pdf`);
    } else {
      // Repli : PNG si jsPDF absent
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${base}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }
  const download = save;

  /** Reçu : titre + lignes label/valeur. */
  function receipt({ title = 'Reçu', subtitle = '', rows = [], filename = 'recu-terra-tontine.png', note }) {
    const w = 600;
    const top = 95;
    const rowH = 38;
    const h = top + rows.length * rowH + 70;
    const { c, ctx } = newCanvas(w, h);

    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, w, h);
    header(ctx, w, title);

    let y = top;
    if (subtitle) {
      ctx.fillStyle = INK;
      ctx.font = "bold 16px Arial, sans-serif";
      ctx.fillText(subtitle, 24, y);
      y += 28;
    }
    rows.forEach((r) => {
      ctx.fillStyle = MUTED;
      ctx.font = '13px Arial, sans-serif';
      ctx.fillText(r.label, 24, y + 20);
      ctx.fillStyle = INK;
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(r.value), w - 24, y + 20);
      ctx.textAlign = 'left';
      ctx.strokeStyle = LINE;
      ctx.beginPath();
      ctx.moveTo(24, y + rowH - 4);
      ctx.lineTo(w - 24, y + rowH - 4);
      ctx.stroke();
      y += rowH;
    });

    footer(ctx, w, h, note);
    download(c, filename);
  }

  /** Tableau : colonnes + lignes (pour l'échéancier). */
  function table({ title = 'Échéancier', columns = [], rows = [], filename = 'echeancier-terra-tontine.png' }) {
    const w = 720;
    const top = 95;
    const rowH = 32;
    const h = top + (rows.length + 1) * rowH + 70;
    const { c, ctx } = newCanvas(w, h);

    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, w, h);
    header(ctx, w, title);

    const colW = (w - 48) / columns.length;
    let y = top;
    // En-tête de colonnes
    ctx.fillStyle = '#eae6de';
    ctx.fillRect(24, y, w - 48, rowH);
    ctx.fillStyle = GREEN;
    ctx.font = 'bold 12px Arial, sans-serif';
    columns.forEach((col, i) => ctx.fillText(String(col).toUpperCase(), 32 + i * colW, y + 21));
    y += rowH;

    // Lignes
    ctx.font = '13px Arial, sans-serif';
    rows.forEach((r, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f5f1ea';
        ctx.fillRect(24, y, w - 48, rowH);
      }
      ctx.fillStyle = INK;
      r.forEach((cell, i) => ctx.fillText(String(cell), 32 + i * colW, y + 21));
      y += rowH;
    });

    footer(ctx, w, h);
    download(c, filename);
  }

  window.TerraImage = { receipt, table, download };
})();
