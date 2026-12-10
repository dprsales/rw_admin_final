/**
 * Prints one Branding and Marketing brief (Brand, Social, Happening Hyderabad) as a clean
 * A4 document. Built as its own page in a hidden frame so the admin theme, menu and buttons
 * never reach the paper. Empty fields are left out so the team only reads what was filled in.
 */

export type PrintField = { label: string; value?: string | null; full?: boolean };
export type PrintChips = { label: string; items?: string[] };
export type PrintAsset = { label: string; status: string };

export type PrintSection = {
  step: string;
  title: string;
  fields?: PrintField[];
  chips?: PrintChips[];
  assets?: { items?: PrintAsset[]; skipped?: boolean; skipReason?: string };
  /** Long free-text blocks (about, why, notes). */
  texts?: PrintField[];
};

export type PrintDoc = {
  kind: string; // e.g. "Brand consulting brief"
  title: string; // person's name
  subtitle: string; // project / brand
  meta: string[]; // chips under the title
  sections: PrintSection[];
};

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const clean = (value?: string | null): string => String(value ?? '').trim();

const STYLES = `
  @page { size: A4; margin: 16mm 14mm 18mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    font-size: 10.5pt; line-height: 1.5; color: #1b1b1b;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #b8923f; padding-bottom: 8px; }
  .brand { font-size: 13pt; font-weight: 600; letter-spacing: .02em; }
  .brand small { display: block; font-size: 8.5pt; font-weight: 400; letter-spacing: .14em; text-transform: uppercase; color: #7a6a45; }
  .doc { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .14em; color: #666; text-align: right; }
  .title { margin: 16px 0 4px; font-size: 20pt; font-weight: 600; line-height: 1.15; }
  .sub { font-size: 11.5pt; color: #444; margin-bottom: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 4px; }
  .chip { border: 1px solid #cdbf9c; background: #f7f2e6; color: #5a4a20; border-radius: 99px; padding: 2px 10px; font-size: 8.5pt; font-weight: 600; }
  .chip.pick { background: #fff; border-color: #bbb; color: #222; font-weight: 500; font-size: 9.5pt; }
  section { margin-top: 16px; }
  h2 { margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #ddd; font-size: 10pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #5a4a20; break-after: avoid; }
  h2 span { color: #b8923f; margin-right: 8px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; }
  .kv { padding: 5px 0; border-bottom: 1px dotted #ddd; break-inside: avoid; }
  .k { font-size: 8pt; text-transform: uppercase; letter-spacing: .08em; color: #777; }
  .v { font-size: 10.5pt; overflow-wrap: anywhere; word-break: break-word; white-space: pre-wrap; }
  .full { grid-column: 1 / -1; }
  .group { margin: 8px 0; break-inside: avoid; }
  .group .k { margin-bottom: 4px; }
  .box { border: 1px solid #ddd; background: #fafafa; border-radius: 4px; padding: 8px 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
  table.assets { width: 100%; border-collapse: collapse; margin-top: 6px; }
  table.assets th, table.assets td { padding: 4px 6px; border-bottom: 1px solid #eee; text-align: left; font-size: 10pt; }
  table.assets th { font-size: 8pt; text-transform: uppercase; letter-spacing: .08em; color: #777; }
  table.assets tr { break-inside: avoid; }
  td.have { color: #1d6b3a; font-weight: 700; }
  td.need { color: #9a5b00; font-weight: 700; }
  td.none { color: #999; }
  .counts { font-size: 9pt; color: #444; margin: 4px 0; }
  .foot { margin-top: 22px; padding-top: 8px; border-top: 1px solid #ddd; font-size: 8pt; color: #777; display: flex; justify-content: space-between; gap: 12px; }
`;

function renderSection(s: PrintSection): string {
  const fields = (s.fields || []).filter((f) => clean(f.value));
  const fieldHtml = fields.length
    ? `<div class="grid">${fields
        .map(
          (f) =>
            `<div class="kv${f.full ? ' full' : ''}"><div class="k">${esc(f.label)}</div><div class="v">${esc(clean(f.value))}</div></div>`,
        )
        .join('')}</div>`
    : '';

  const chipHtml = (s.chips || [])
    .map((c) => {
      const items = (c.items || []).map(clean).filter(Boolean);
      if (!items.length) return '';
      return `<div class="group"><div class="k">${esc(c.label)}</div><div class="chips">${items
        .map((i) => `<span class="chip pick">${esc(i)}</span>`)
        .join('')}</div></div>`;
    })
    .join('');

  const textHtml = (s.texts || [])
    .filter((t) => clean(t.value))
    .map(
      (t) =>
        `<div class="group"><div class="k">${esc(t.label)}</div><div class="box">${esc(clean(t.value))}</div></div>`,
    )
    .join('');

  let assetHtml = '';
  if (s.assets) {
    if (s.assets.skipped) {
      assetHtml = `<div class="group"><div class="k">Assets</div><div class="v">Skipped${
        clean(s.assets.skipReason) ? `: ${esc(clean(s.assets.skipReason))}` : ''
      }</div></div>`;
    } else if (s.assets.items?.length) {
      const items = s.assets.items;
      const have = items.filter((i) => i.status === 'have').length;
      const need = items.filter((i) => i.status === 'need').length;
      assetHtml = `<div class="counts">${have} have · ${need} need · ${items.length} total</div>
        <table class="assets"><tr><th>Asset</th><th>Status</th></tr>${items
          .map((i) => {
            const cls = i.status === 'have' ? 'have' : i.status === 'need' ? 'need' : 'none';
            const label = i.status === 'have' ? 'Have' : i.status === 'need' ? 'Need' : 'Not set';
            return `<tr><td>${esc(i.label)}</td><td class="${cls}">${label}</td></tr>`;
          })
          .join('')}</table>`;
    }
  }

  const body = fieldHtml + chipHtml + assetHtml + textHtml;
  if (!body.trim()) return '';
  return `<section><h2><span>${esc(s.step)}</span>${esc(s.title)}</h2>${body}</section>`;
}

export function buildBriefHtml(doc: PrintDoc): string {
  const printed = new Date().toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const chips = doc.meta
    .map(clean)
    .filter(Boolean)
    .map((c) => `<span class="chip">${esc(c)}</span>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>${esc(doc.title)} - ${esc(doc.kind)}</title>
<style>${STYLES}</style></head>
<body>
  <div class="top">
    <div class="brand">Rajiv Williams<small>Team RW · Branding &amp; Marketing</small></div>
    <div class="doc">${esc(doc.kind)}</div>
  </div>
  <div class="title">${esc(doc.title || 'Brief')}</div>
  <div class="sub">${esc(doc.subtitle)}</div>
  <div class="chips">${chips}</div>
  ${doc.sections.map(renderSection).join('')}
  <div class="foot"><span>Confidential. For the team only.</span><span>Printed ${esc(printed)}</span></div>
</body></html>`;
}

/** Opens the print dialog for this brief. */
export function printBrief(doc: PrintDoc): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);

  const w = frame.contentWindow;
  const d = frame.contentDocument || w?.document;
  if (!d || !w) {
    frame.remove();
    return;
  }
  d.open();
  d.write(buildBriefHtml(doc));
  d.close();

  w.addEventListener('afterprint', () => window.setTimeout(() => frame.remove(), 500));
  window.setTimeout(() => {
    w.focus();
    w.print();
  }, 150);
}
