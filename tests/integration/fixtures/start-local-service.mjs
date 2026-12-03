import fs from "node:fs/promises";
import path from "node:path";

const dataDir = path.resolve("test-results/integration-data");
await fs.rm(dataDir, { recursive: true, force: true });
process.env.NODE_ENV = "test";
process.env.TIMETABLE_PORT = "3201";
process.env.TIMETABLE_DATA_DIR = dataDir;
process.env.TIMETABLE_ALLOWED_ORIGINS = "http://127.0.0.1:5174";
process.env.TIMETABLE_MOCK_SCHOOL_BASE_URL = "http://127.0.0.1:3202";
await import("../../../server/index.mjs");
