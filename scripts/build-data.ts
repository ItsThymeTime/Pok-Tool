// Stub until Phase 0 Task 7: creates the output folder the app build expects.
import { mkdirSync } from 'node:fs';

mkdirSync('public/data', { recursive: true });
