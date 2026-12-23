/** supporting.test.ts — clock sync, QR packing, teacher codes, CSV, .ics, checklist, streaks. */
import { describe, expect, it } from 'vitest';
import { bestOffset, offsetFromPing, toLocalTime } from '../../src/pairing/clockSync';
import { minifySdp, packQr, unpackQr } from '../../src/pairing/qrSignal';
import {
  CODE_ALPHABET,
  generateClassCode,
  normalizeClassCode,
  normalizeInitials,
} from '../../src/teacher/classStore';
import { classResultsCsv, csvCell, toCsv } from '../../src/teacher/exportCsv';
import { checklistPass } from '../../src/teacher/checklist';
import { buildRefresherIcs, icsEscape, icsTimestamp } from '../../src/schedule/ics';
import { weekStreak } from '../../src/ui/screens/progressLogic';

describe('clockSync', () => {
  it('offset = t_phone − midpoint of the round trip', () => {
    expect(offsetFromPing({ sendT: 1000, remoteT: 5050, recvT: 1100 })).toBe(4000);
  });
  it('keeps the ping with the smallest round trip', () => {
    const best = bestOffset([
      { sendT: 0, remoteT: 4100, recvT: 300 }, // rtt 300, offset 3950
      { sendT: 1000, remoteT: 5010, recvT: 1020 }, // rtt 20, offset 4000
    ]);
    expect(best).toEqual({ offsetMs: 4000, rttMs: 20 });
    expect(toLocalTime(9000, 4000)).toBe(5000);
  });
  it('no pings → null', () => expect(bestOffset([])).toBeNull());
});

describe('qrSignal', () => {
  it('round-trips an SDP through pack/unpack', () => {
    const sdp =
      'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\na=candidate:1 1 udp 1 192.168.1.5 5000 typ host\r\n';
    const packed = packQr('offer', sdp);
    expect(unpackQr(packed)).toEqual({ kind: 'offer', payload: sdp });
  });
  it('rejects foreign QR codes', () => expect(unpackQr('https://example.com')).toBeNull());
  it('minifySdp drops TCP candidates and extmaps', () => {
    const out = minifySdp(
      'v=0\na=extmap:1 x\na=candidate:1 1 TCP 1 1.2.3.4 9 typ host tcptype active\na=candidate:2 1 udp 1 1.2.3.4 5 typ host\n',
    );
    expect(out).not.toMatch(/extmap|TCP/);
    expect(out).toMatch(/udp/);
  });
});

describe('classStore', () => {
  it('codes are 6 unambiguous characters with a dash', () => {
    let i = 0;
    const code = generateClassCode(() => (i++ % 10) / 10);
    expect(code).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect([...code.replace('-', '')].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(CODE_ALPHABET).not.toMatch(/[O0I1LS5Z2B8]/);
  });
  it.each([
    ['k7m4qx', 'K7M-4QX'],
    ['K7M-4QX', 'K7M-4QX'],
    ['K7M-4Q', null],
    ['K0M-4QX', null],
  ])('normalizeClassCode(%s)', (input, out) => expect(normalizeClassCode(input)).toBe(out));
  it('initials: letters only, max 3, never names', () => {
    expect(normalizeInitials('m.j. smith')).toBe('MJS');
    expect(normalizeInitials('123')).toBeNull();
  });
});

describe('exportCsv', () => {
  it('quotes commas and quotes, and neutralises formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(toCsv([[1, 'x']])).toBe('1,x\r\n');
  });
  it('class CSV says "Needs practice", never "Fail"', () => {
    const csv = classResultsCsv([
      {
        classCode: 'K7M-4QX',
        initials: 'MJ',
        testedAt: 0,
        sessionId: 'x',
        checklist: { sceneSafe: true },
        pass: false,
        score: 61,
      },
    ]);
    expect(csv).toContain('Needs practice');
    expect(csv).not.toMatch(/fail/i);
    expect(csv.split('\r\n')[0]).toContain('initials');
  });
});

describe('checklistPass', () => {
  it('needs every manual step AND passing compressions', () => {
    const all = { sceneSafe: true, checkResponse: true, call911Aed: true };
    expect(checklistPass(all, true)).toBe(true);
    expect(checklistPass(all, false)).toBe(false);
    expect(checklistPass({ ...all, call911Aed: false }, true)).toBe(false);
  });
});

describe('ics', () => {
  it('formats UTC timestamps and escapes text', () => {
    expect(icsTimestamp(Date.UTC(2027, 0, 15, 18, 30))).toBe('20270115T183000Z');
    expect(icsEscape('a, b; c')).toBe('a\\, b\\; c');
  });
  it('builds a valid single-event calendar with CRLF endings', () => {
    const ics = buildRefresherIcs(Date.UTC(2027, 0, 15, 18, 30), 'https://example.test', 0);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART:20270115T183000Z');
    expect(ics).toContain('DTEND:20270115T184000Z');
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
});

describe('weekStreak', () => {
  it('counts consecutive weeks back from this or last week', () => {
    const now = Date.UTC(2027, 1, 10); // a Wednesday
    const week = 7 * 86400000;
    expect(weekStreak([now, now - week, now - 2 * week], now)).toBe(3);
    expect(weekStreak([now - week, now - 2 * week], now)).toBe(2);
    expect(weekStreak([now - 3 * week], now)).toBe(0);
  });
});
