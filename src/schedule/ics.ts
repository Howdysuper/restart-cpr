/**
 * ics.ts
 * Purpose: build a standard calendar file (.ics, RFC 5545) for the next refresher, so the
 * reminder works on every phone even where web notifications do not (iOS Safari tabs).
 * Input: the due time. Output: the file text, and a helper that downloads it.
 * Serves: F6. Playbook §18.5 "Output".
 */

/** RFC 5545 UTC timestamp: 20270115T183000Z */
export function icsTimestamp(epochMs: number): string {
  return new Date(epochMs)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Escape text per RFC 5545 §3.3.11 (backslash, comma, semicolon, newline). */
export function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/([,;])/g, '\\$1')
    .replace(/\n/g, '\\n');
}

/** Length of the refresher event in the calendar. */
const REFRESHER_MINUTES = 10;

/**
 * Build the .ics text for one refresher.
 * @param dueAt      epoch ms of the refresher
 * @param appUrl     link back into ReStart (opens Practice)
 * @param nowMs      creation time (injectable for tests)
 */
export function buildRefresherIcs(dueAt: number, appUrl: string, nowMs = Date.now()): string {
  const start = icsTimestamp(dueAt);
  const end = icsTimestamp(dueAt + REFRESHER_MINUTES * 60 * 1000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ReStart//CPR practice coach//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:restart-${dueAt}@restart.local`,
    `DTSTAMP:${icsTimestamp(nowMs)}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icsEscape('ReStart: 2-minute CPR refresher')}`,
    `DESCRIPTION:${icsEscape(`Keep your CPR skill fresh. Open ReStart: ${appUrl}`)}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape('Time for a 2-minute CPR refresher')}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  // RFC 5545 requires CRLF line endings.
  return lines.join('\r\n') + '\r\n';
}

/** Trigger a browser download of any text file. */
export function downloadText(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
