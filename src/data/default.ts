import type { TimetableData } from "../models";

export function emptyTimetableData(): TimetableData {
  return {
    schemaVersion: 1,
    semester: {
      name: "2026 秋季学期",
      startDate: "2026-09-07",
      totalWeeks: 20,
      periodsPerDay: 10,
    },
    courses: [],
  };
}
