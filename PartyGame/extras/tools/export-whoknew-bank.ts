// Writes the Who Knew question bank to a CSV for human review: npx tsx extras/tools/export-whoknew-bank.ts
import { writeFileSync } from 'node:fs';
import { BANK } from '../../game/shared/whoknew-bank';
const cols = ['keep?', 'notes', 'id', 'kind', 'ask', 'answers', 'tv label', 'when', 'audience'];
const esc = (x: unknown) => `"${String(x ?? '').replace(/"/g, '""')}"`;
const rows = BANK.map((q) => [
  '', '', q.id, q.kind, q.ask,
  q.kind === 'num' ? `${q.min}–${q.cap ?? q.max}${q.cap === undefined ? '' : '+'} ${q.unit ?? ''}` : q.kind === 'scale' ? `1 ${q.lo} / 10 ${q.hi}` : q.kind === 'choice' ? (q.options ?? []).join(' | ') : 'free text',
  q.short, q.later ? 'between rounds' : 'opening',
  [q.gens?.join('/'), q.era && 'mixed ages', q.city && 'needs city', q.mature && 'mature', q.na && `n/a: ${q.na}`].filter(Boolean).join('; '),
]);
writeFileSync('extras/whoknew-question-review.csv', '﻿' + [cols, ...rows].map((r) => r.map(esc).join(',')).join('\n'));
console.log(rows.length, 'questions');
