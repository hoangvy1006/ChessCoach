// Validates lesson data: FENs load, arrows use real squares, accepted moves are legal.
// Run with: node scripts/validate-lessons.ts
import { Chess } from 'chess.js';
import { LESSONS } from '../src/data/lessons.ts';

const files = 'abcdefgh';
const squares = new Set<string>();
for (const f of files) for (let r = 1; r <= 8; r++) squares.add(f + r);

const norm = (san: string) => san.replace(/[+#]/g, '');
let errors = 0;
let tasks = 0;

for (const lesson of LESSONS) {
  const ids = new Set<string>();
  for (const step of lesson.steps) {
    let g: Chess;
    try {
      g = new Chess(step.fen);
    } catch (e) {
      console.error(`[${lesson.id}] bad FEN: ${step.fen}`);
      errors++;
      continue;
    }
    for (const sq of step.highlights ?? []) {
      if (!squares.has(sq)) {
        console.error(`[${lesson.id}] bad highlight square ${sq}`);
        errors++;
      }
    }
    for (const a of [...(step.arrows ?? []), ...(step.task?.arrows ?? [])]) {
      if (!squares.has(a.from) || !squares.has(a.to)) {
        console.error(`[${lesson.id}] bad arrow ${a.from}->${a.to}`);
        errors++;
      }
    }
    if (step.task) {
      tasks++;
      if (!step.task.accept.length) {
        console.error(`[${lesson.id}] task has no accepted moves`);
        errors++;
      }
      for (const san of step.task.accept) {
        try {
          const c = new Chess(step.fen);
          const mv = c.move(san);
          const legal = g.moves();
          if (!legal.map(norm).includes(norm(mv.san))) {
            console.error(`[${lesson.id}] accepted move ${san} -> ${mv.san} not in legal list`);
            errors++;
          }
          if (ids.has(san)) console.warn(`[${lesson.id}] duplicate accept ${san}`);
          ids.add(san);
        } catch (e) {
          console.error(`[${lesson.id}] illegal accepted move "${san}" in ${step.fen}`);
          errors++;
        }
      }
    }
  }
  console.log(`${lesson.id}: ${lesson.steps.length} steps OK`);
}

console.log(`\n${LESSONS.length} lessons, ${tasks} tasks, ${errors} errors`);
process.exit(errors ? 1 : 0);
