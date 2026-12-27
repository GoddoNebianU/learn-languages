import { resolve } from "node:path";

// Both src/ and the compiled dist/ live one level below apps/server.
export const coursesDir =
  Bun.env.COURSES_DIR ?? resolve(import.meta.dir, "../../../courses");
