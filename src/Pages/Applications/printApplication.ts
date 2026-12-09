import {
  Application,
  CHARACTER_PROMPTS,
  TRAIT_KEYS,
  formatApplicationDate,
  hasCharacterAnswers,
  hasHexacoScores,
  pctToNumber,
  traitBand,
} from './applicationShared';

/**
 * Prints one application as a clean A4 document, separate from the admin screen.
 * The document is built as its own HTML page inside a hidden frame, so none of the
 * admin chrome (menu, buttons, dark theme) can leak into the print and the layout does
 * not depend on the browser's "print this page" behaviour.
 */

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const clean = (value?: string | null): string => String(value ?? '').trim();

const row = (label: string, value?: string | null): string => {
  const v = clean(value);
  if (!v) return '';
  return `<div class="kv"><div class="k">${esc(label)}</div><div class="v">${esc(v)}</div></div>`;
};

const section = (title: string, body: string): string =>
  body.trim() ? `<section><h2>${esc(title)}</h2>${body}</section>` : '';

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
  .role { font-size: 11.5pt; color: #444; margin-bottom: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 4px; }
  .chip { border: 1px solid #cdbf9c; background: #f7f2e6; color: #5a4a20; border-radius: 99px; padding: 2px 10px; font-size: 8.5pt; font-weight: 600; }
  section { margin-top: 16px; }
  h2 { margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #ddd; font-size: 10pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #5a4a20; break-after: avoid; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; }
  .kv { padding: 5px 0; border-bottom: 1px dotted #ddd; break-inside: avoid; }
  .k { font-size: 8pt; text-transform: uppercase; letter-spacing: .08em; color: #777; }
  .v { font-size: 10.5pt; overflow-wrap: anywhere; word-break: break-word; }
  .full { grid-column: 1 / -1; }
  .qa { margin: 0 0 10px; break-inside: avoid; }
  .qa .q { font-size: 9pt; font-weight: 700; color: #5a4a20; margin-bottom: 2px; }
  .qa .a { white-space: pre-wrap; overflow-wrap: anywhere; }
  .box { border: 1px solid #ddd; background: #fafafa; border-radius: 4px; padding: 8px 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .overall { display: flex; align-items: baseline; gap: 12px; margin-bottom: 8px; }
  .overall .n { font-size: 24pt; font-weight: 600; color: #5a4a20; line-height: 1; }
  .overall .l { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .1em; color: #666; }
  table.traits { width: 100%; border-collapse: collapse; }
  table.traits td { padding: 5px 4px; border-bottom: 1px solid #eee; vertical-align: top; }
  table.traits tr { break-inside: avoid; }
  .tn { width: 34%; font-weight: 600; }
  .tb { width: 34%; }
  .bar { height: 7px; background: #e9e4d6; border-radius: 99px; overflow: hidden; margin-top: 6px; }
  .bar i { display: block; height: 100%; background: #b8923f; }
  .ts { width: 10%; text-align: right; font-weight: 700; color: #5a4a20; }
  .tag { font-size: 8.5pt; font-weight: 700; color: #5a4a20; }
  .note { font-size: 8.5pt; color: #666; margin-top: 8px; }
  .foot { margin-top: 22px; padding-top: 8px; border-top: 1px solid #ddd; font-size: 8pt; color: #777; display: flex; justify-content: space-between; gap: 12px; }
`;

export function buildApplicationHtml(a: Application): string {
  const experience =
    a.experienceLevel && a.experienceLevel !== 'Fresher' ? `${clean(a.experience)} · ${a.experienceLevel}` : clean(a.experience);
  const source =
    a.applicationSourceOther && a.applicationSource === 'Other'
      ? `${a.applicationSource} · ${a.applicationSourceOther}`
      : clean(a.applicationSource);
  const social = a.socialMediaSavvy === 'true' ? 'Yes' : a.socialMediaSavvy === 'false' ? 'No' : clean(a.socialMediaSavvy);
  const aiTools = (Array.isArray(a.aiTools) ? a.aiTools : []).join(', ');
  const consent = a.privacyConsent === 'true' ? 'Yes' : a.privacyConsent === 'false' ? 'No' : clean(a.privacyConsent);
  const refs = [
    [a.ref1Name, a.ref1Number, a.ref1Relationship],
    [a.ref2Name, a.ref2Number, a.ref2Relationship],
  ].map((r) => r.map(clean).filter(Boolean).join(' · '));

  const chips = [
    a.referenceNo ? `Ref ${a.referenceNo}` : '',
    a.jobTitle || '',
    `Applied ${formatApplicationDate(a.createdAt)}`,
    a.resumeFileName ? 'Resume attached' : 'No resume',
    hasHexacoScores(a) && a.hexacoOverall ? `HEXACO ${a.hexacoOverall}` : '',
  ]
    .filter(Boolean)
    .map((c) => `<span class="chip">${esc(c)}</span>`)
    .join('');

  const applicant = section(
    'Applicant',
    `<div class="grid">
      ${row('Email', a.email)}${row('Phone', a.number)}
      ${row('Current location', a.currentLocation)}${row('Application source', source)}
      ${row('Social media & AI', social)}${row('AI tools they use', aiTools)}
      ${row('Referred by', a.referredBy)}${row('Privacy consent', consent)}
      <div class="kv full"><div class="k">LinkedIn</div><div class="v">${esc(clean(a.linkedinUrl) || 'Not provided')}</div></div>
      <div class="kv full"><div class="k">Portfolio</div><div class="v">${esc(clean(a.portfolioUrl) || 'Not provided')}</div></div>
    </div>`,
  );

  const role = section(
    'Role & expectations',
    `<div class="grid">
      ${row('Role applied for', a.jobTitle)}${row('Experience', experience)}
      ${row('Sales or real estate experience', a.relevantExperience)}${row('Notice period', a.noticePeriod)}
      ${row('Current CTC', a.currentCtc)}${row('Expected CTC', a.expectedCtc)}
      ${row('Open to relocate', a.relocation)}${row('Preferred work mode', a.workMode)}
    </div>`,
  );

  const references = section(
    'Professional references',
    `<div class="grid">${row('Reference 1', refs[0])}${row('Reference 2', refs[1])}</div>`,
  );

  const character = hasCharacterAnswers(a)
    ? section(
        'Character & mindset',
        CHARACTER_PROMPTS.map((p) => {
          const answer = clean(a[p.field] as string);
          return answer ? `<div class="qa"><div class="q">${esc(p.label)}</div><div class="a">${esc(answer)}</div></div>` : '';
        }).join(''),
      )
    : '';

  const cover = section(
    'Cover letter / message',
    `<div class="box">${esc(clean(a.coverLetter).replace('Résumé attached.', 'Resume attached.') || 'No message provided.')}</div>`,
  );

  let hexaco = '';
  if (hasHexacoScores(a)) {
    const overallPct = pctToNumber(a.hexacoOverall);
    const verdict = overallPct >= 70 ? 'Strong match' : overallPct >= 45 ? 'Solid match' : 'Explore in interview';
    const rows = TRAIT_KEYS.map((t) => {
      const score = clean(a[t.field] as string);
      if (!score) return '';
      const band = traitBand(t.bandIndex, score);
      const pct = Math.min(100, Math.max(0, pctToNumber(score)));
      return `<tr>
        <td class="tn">${esc(t.label)}</td>
        <td class="tb"><div class="bar"><i style="width:${pct}%"></i></div></td>
        <td class="ts">${esc(score)}</td>
        <td>${band ? `<div class="tag">${esc(band.tag)}</div>` : ''}</td>
      </tr>`;
    }).join('');
    hexaco = section(
      'HEXACO scorecard (internal)',
      `${a.hexacoOverall ? `<div class="overall"><span class="n">${esc(a.hexacoOverall)}</span><span class="l">Overall trait match · ${esc(verdict)}</span></div>` : ''}
       <table class="traits">${rows}</table>
       <div class="note">A prompt for the interview, not a verdict. The applicant never sees these scores.</div>`,
    );
  }

  const printed = new Date().toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>${esc(a.name || 'Candidate')} - Application</title>
<style>${STYLES}</style></head>
<body>
  <div class="top">
    <div class="brand">Rajiv Williams<small>Team RW · Hiring</small></div>
    <div class="doc">Candidate application</div>
  </div>
  <div class="title">${esc(a.name || 'Candidate')}</div>
  <div class="role">${esc(a.jobTitle || 'General application')}</div>
  <div class="chips">${chips}</div>
  ${applicant}${role}${references}${character}${cover}${hexaco}
  <div class="foot"><span>Confidential. For the hiring team only.</span><span>Printed ${esc(printed)}</span></div>
</body></html>`;
}

/** Opens the print dialog for this application. Resolves once the dialog is requested. */
export function printApplication(a: Application): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);

  const doc = frame.contentDocument || frame.contentWindow?.document;
  if (!doc || !frame.contentWindow) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(buildApplicationHtml(a));
  doc.close();

  const cleanup = () => window.setTimeout(() => frame.remove(), 500);
  const win = frame.contentWindow;
  win.addEventListener('afterprint', cleanup);
  // Give the frame a tick to lay out before the dialog opens.
  window.setTimeout(() => {
    win.focus();
    win.print();
  }, 150);
}
