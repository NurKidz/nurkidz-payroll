// Small drawing helpers on top of pdf-lib (runs in the browser). Everything is measured from the TOP of the page, in points.
import { PDFDocument, PDFFont, PDFImage, PDFPage, StandardFonts, rgb } from 'pdf-lib';

export const C = {
  navy: rgb(0.043, 0.165, 0.235), teal: rgb(0.059, 0.298, 0.361), green: rgb(0.051, 0.58, 0.533), sky: rgb(0.055, 0.647, 0.914), skyBg: rgb(0.88, 0.957, 0.992),
  amber: rgb(0.851, 0.467, 0.024), amberBg: rgb(1, 0.953, 0.855), ink: rgb(0.09, 0.11, 0.15), grey: rgb(0.42, 0.46, 0.52), line: rgb(0.85, 0.88, 0.91),
  zebra: rgb(0.965, 0.976, 0.985), band: rgb(0.925, 0.953, 0.965), red: rgb(0.78, 0.13, 0.13), white: rgb(1, 1, 1), ok: rgb(0.09, 0.55, 0.3),
};
/** Standard PDF fonts only know Western characters: keep text safe so a name can never break the file. */
export const clean = (s: any) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[•]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
export const money = (n: any) => Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dash = (n: any) => (Math.abs(+n || 0) < 0.005 ? '-' : money(n));

type Font = 'r' | 'b' | 'i';
export interface TextOpt { size?: number; font?: Font; color?: any; align?: 'l' | 'r' | 'c'; w?: number }
export class Pdf {
  doc!: PDFDocument; r!: PDFFont; b!: PDFFont; i!: PDFFont; logo: PDFImage | null = null;
  static async create(logoBytes?: Uint8Array | null) {
    const p = new Pdf(); p.doc = await PDFDocument.create();
    p.r = await p.doc.embedFont(StandardFonts.Helvetica); p.b = await p.doc.embedFont(StandardFonts.HelveticaBold); p.i = await p.doc.embedFont(StandardFonts.HelveticaOblique);
    if (logoBytes) { try { p.logo = await p.doc.embedJpg(logoBytes); } catch { try { p.logo = await p.doc.embedPng(logoBytes); } catch { p.logo = null; } } }
    return p;
  }
  page(landscape = false) { return this.doc.addPage(landscape ? [841.89, 595.28] : [595.28, 841.89]); }
  font(f: Font) { return f === 'b' ? this.b : f === 'i' ? this.i : this.r; }
  width(s: string, size: number, f: Font = 'r') { return this.font(f).widthOfTextAtSize(clean(s), size); }
  /** Shorten text with ... so it never runs into the next column. */
  fit(s: string, max: number, size: number, f: Font = 'r') {
    let t = clean(s); if (this.width(t, size, f) <= max) return t;
    while (t.length > 1 && this.width(t + '...', size, f) > max) t = t.slice(0, -1); return t + '...';
  }
  text(pg: PDFPage, s: any, x: number, top: number, o: TextOpt = {}) {
    const size = o.size ?? 9, f = o.font ?? 'r', t = clean(s); if (!t) return;
    let px = x; if (o.w && o.align) { const tw = this.width(t, size, f); px = o.align === 'r' ? x + o.w - tw : o.align === 'c' ? x + (o.w - tw) / 2 : x; }
    pg.drawText(t, { x: px, y: pg.getHeight() - top - size * 0.8, size, font: this.font(f), color: o.color ?? C.ink });
  }
  rect(pg: PDFPage, x: number, top: number, w: number, h: number, fill?: any, border?: any, bw = 0.6) {
    pg.drawRectangle({ x, y: pg.getHeight() - top - h, width: w, height: h, color: fill, borderColor: border, borderWidth: border ? bw : 0 });
  }
  hline(pg: PDFPage, x1: number, x2: number, top: number, color: any = C.line, th = 0.6) { pg.drawLine({ start: { x: x1, y: pg.getHeight() - top }, end: { x: x2, y: pg.getHeight() - top }, thickness: th, color }); }
  image(pg: PDFPage, x: number, top: number, h: number) {
    if (!this.logo) return 0; const s = h / this.logo.height, w = this.logo.width * s;
    pg.drawImage(this.logo, { x, y: pg.getHeight() - top - h, width: w, height: h }); return w;
  }
  /** Page numbers and the confidential line on every page, written once the total is known. */
  footers(left: string) {
    const pages = this.doc.getPages(), n = pages.length;
    pages.forEach((pg, k) => { const W = pg.getWidth(), H = pg.getHeight(), m = 28;
      this.hline(pg, m, W - m, H - 30); this.text(pg, left, m, H - 24, { size: 7, color: C.grey });
      this.text(pg, `Page ${k + 1} of ${n}`, m, H - 24, { size: 7, color: C.grey, align: 'r', w: W - 2 * m }); });
  }
}
