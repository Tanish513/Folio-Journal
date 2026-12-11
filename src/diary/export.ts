import type { DecryptedDiaryEntry } from './types';
import { formatDurationMmSs } from './browse';

// ---- Pure Zero-Dependency PKZIP (STORE / CRC-32) Builder ----

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  path: string;
  data: Uint8Array;
}

export function buildZipArchive(files: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const data = file.data;
    const checksum = crc32(data);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0, true); // Mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let cursor = 0;
  for (const p of localParts) {
    result.set(p, cursor);
    cursor += p.length;
  }
  for (const p of centralParts) {
    result.set(p, cursor);
    cursor += p.length;
  }
  result.set(eocd, cursor);
  return result;
}

function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; ext: string } | null {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const base64 = match[2];
  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  } else {
    const bin = atob(base64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  }
  let ext = 'bin';
  if (mime.includes('webp')) ext = 'webp';
  else if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg';
  else if (mime.includes('png')) ext = 'png';
  else if (mime.includes('webm')) ext = 'webm';
  else if (mime.includes('ogg')) ext = 'ogg';
  else if (mime.includes('mp4') || mime.includes('m4a')) ext = 'm4a';
  return { bytes, ext };
}

function slugifyTitle(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'entry';
}

export function exportDiaryToZipBytes(entries: DecryptedDiaryEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const zipFiles: ZipEntryInput[] = [];
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
  );

  zipFiles.push({
    path: 'README.txt',
    data: encoder.encode(
      `Folio Diary Export\nExported: ${new Date().toISOString()}\nEntries: ${sorted.length}\n\nEach entry is stored as a Markdown document in entries/ with its associated photos, sketches, and voice recordings in media/.\n`
    ),
  });

  const usedPaths = new Set<string>();

  for (const entry of sorted) {
    const baseSlug = `${entry.date}-${slugifyTitle(entry.title)}`;
    let mdPath = `entries/${baseSlug}.md`;
    let suffix = 2;
    while (usedPaths.has(mdPath)) {
      mdPath = `entries/${baseSlug}-${suffix}.md`;
      suffix += 1;
    }
    usedPaths.add(mdPath);

    const lines: string[] = [
      `# ${entry.title || 'Untitled Entry'}`,
      '',
      `- **Date:** ${entry.date}`,
      `- **Author:** ${entry.ownerName}`,
      `- **Visibility:** ${
        entry.visibility === 'private'
          ? 'Only me'
          : entry.recipientNames.length > 0
            ? `Shared with ${entry.recipientNames.join(', ')}`
            : 'Shared'
      }`,
      '',
    ];

    let mediaIndex = 0;
    for (const block of entry.blocks) {
      if (block.type === 'text') {
        lines.push(block.content, '');
      } else if (block.type === 'photo') {
        mediaIndex += 1;
        const decoded = decodeDataUrl(block.dataUrl);
        if (decoded) {
          const mediaPath = `media/${entry.id}-photo-${mediaIndex}.${decoded.ext}`;
          zipFiles.push({ path: mediaPath, data: decoded.bytes });
          lines.push(`![${block.caption || 'Photo'}](../${mediaPath})`);
          if (block.caption) lines.push(`*${block.caption}*`);
          lines.push('');
        }
      } else if (block.type === 'sketch') {
        mediaIndex += 1;
        const decoded = decodeDataUrl(block.dataUrl);
        if (decoded) {
          const mediaPath = `media/${entry.id}-sketch-${mediaIndex}.${decoded.ext}`;
          zipFiles.push({ path: mediaPath, data: decoded.bytes });
          lines.push(`![${block.caption || 'Sketch'}](../${mediaPath})`);
          if (block.caption) lines.push(`*${block.caption}*`);
          lines.push('');
        }
      } else if (block.type === 'voice') {
        mediaIndex += 1;
        const decoded = decodeDataUrl(block.dataUrl);
        if (decoded) {
          const mediaPath = `media/${entry.id}-voice-${mediaIndex}.${decoded.ext}`;
          zipFiles.push({ path: mediaPath, data: decoded.bytes });
          lines.push(
            `[Voice note (${formatDurationMmSs(block.durationSec)})${block.label ? ` — ${block.label}` : ''}](../${mediaPath})`,
            ''
          );
        }
      }
    }

    if (entry.replies.length > 0) {
      lines.push('---', '', '### Replies', '');
      for (const r of entry.replies) {
        lines.push(`- **${r.authorName}:** ${r.text}`);
      }
      lines.push('');
    }

    zipFiles.push({
      path: mdPath,
      data: encoder.encode(lines.join('\n')),
    });
  }

  return buildZipArchive(zipFiles);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSafeRichTextToPrintHtml(content: string): string {
  const lines = content.split('\n');
  const out: string[] = [];
  let inList = false;

  const formatInline = (text: string) => {
    const escaped = escapeHtml(text);
    return escaped
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${formatInline(trimmed.slice(2))}</li>`);
      continue;
    }
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
    if (!trimmed) continue;
    if (trimmed.startsWith('## ')) {
      out.push(`<h3>${formatInline(trimmed.slice(3))}</h3>`);
    } else if (trimmed.startsWith('> ')) {
      out.push(`<blockquote>${formatInline(trimmed.slice(2))}</blockquote>`);
    } else {
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

function isSafeMediaDataUrl(url: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function buildPrintableDiaryHtml(entries: DecryptedDiaryEntry[]): string {
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
  );

  const articles = sorted
    .map((entry) => {
      const blocksHtml = entry.blocks
        .map((block) => {
          if (block.type === 'text') {
            return `<div class="block-text">${renderSafeRichTextToPrintHtml(block.content)}</div>`;
          }
          if (block.type === 'photo' && isSafeMediaDataUrl(block.dataUrl)) {
            return `<figure><img src="${block.dataUrl}" alt="${escapeHtml(block.caption || 'Diary photo')}" />${
              block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''
            }</figure>`;
          }
          if (block.type === 'sketch' && isSafeMediaDataUrl(block.dataUrl)) {
            return `<figure><img src="${block.dataUrl}" alt="${escapeHtml(block.caption || 'Diary sketch')}" />${
              block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''
            }</figure>`;
          }
          if (block.type === 'voice') {
            return `<p class="voice-note">Voice note (${escapeHtml(formatDurationMmSs(block.durationSec))})${
              block.label ? ` — ${escapeHtml(block.label)}` : ''
            } (audio included in ZIP archive)</p>`;
          }
          return '';
        })
        .join('\n');

      return `<article class="entry">
        <div class="dateline">${escapeHtml(entry.date)} · ${escapeHtml(entry.ownerName)}${
          entry.visibility !== 'private' ? ' · Shared' : ' · Private'
        }</div>
        <h2>${escapeHtml(entry.title || 'Untitled Entry')}</h2>
        ${blocksHtml}
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Folio Diary — Printable Edition</title>
  <style>
    @page { margin: 22mm 20mm; }
    body { font-family: Georgia, "Times New Roman", serif; color: #171614; background: #fff; line-height: 1.72; max-width: 680px; margin: 0 auto; padding: 24px; }
    header { border-bottom: 1.5px solid #171614; padding-bottom: 16px; margin-bottom: 32px; }
    header h1 { font-size: 28px; margin: 0 0 6px; font-weight: 500; }
    header p { font-family: ui-monospace, monospace; font-size: 11px; color: #555; margin: 0; }
    article.entry { page-break-inside: avoid; border-bottom: 1px solid #d4cfc6; padding-bottom: 28px; margin-bottom: 32px; }
    .dateline { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: #5c5850; margin-bottom: 6px; }
    h2 { font-size: 24px; font-weight: 500; margin: 0 0 14px; line-height: 1.2; }
    h3 { font-size: 18px; font-weight: 600; margin: 18px 0 8px; }
    p { margin: 0 0 12px; font-size: 15px; }
    blockquote { margin: 14px 0; padding: 4px 16px; border-left: 2px solid #171614; font-style: italic; color: #3a3731; }
    ul { margin: 10px 0 14px 20px; padding: 0; }
    li { margin-bottom: 4px; font-size: 15px; }
    figure { margin: 16px 0; }
    figure img { max-width: 100%; height: auto; border: 1px solid #d4cfc6; display: block; }
    figcaption { font-size: 12px; color: #5c5850; margin-top: 6px; font-style: italic; }
    .voice-note { font-family: ui-monospace, monospace; font-size: 12px; color: #4a4640; border: 1px solid #d4cfc6; padding: 8px 12px; }
  </style>
</head>
<body>
  <header>
    <h1>Folio Diary</h1>
    <p>Exported ${escapeHtml(new Date().toLocaleDateString('en-US', { dateStyle: 'long' }))} · ${sorted.length} ${sorted.length === 1 ? 'entry' : 'entries'}</p>
  </header>
  ${articles}
</body>
</html>`;
}

/**
 * Triggers printable PDF dialog via a hidden same-origin iframe (avoids window.open popup blocks).
 */
export function triggerPrintableDiaryPdf(entries: DecryptedDiaryEntry[]): void {
  const html = buildPrintableDiaryHtml(entries);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2000);
    }, 250);
  }
}

export function triggerZipDownload(entries: DecryptedDiaryEntry[]): void {
  const zipBytes = exportDiaryToZipBytes(entries);
  const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `folio-diary-export-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
