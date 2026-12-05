import { describe, expect, it } from "vitest";
import { emptyTimetableData } from "../../src/data/default";
import { convertLegacyCourses } from "../../src/features/sync/adapter";

describe("school timetable adapter", () => {
  it("preserves parity, splits discontinuous ranges and creates stable school IDs", () => {
    const semester = emptyTimetableData().semester;
    const legacy = [
      {
        id: "school-1",
        name: "离散数学",
        teacher: "测试教师",
        room: "测试楼 101",
        day: 1,
        start: 1,
        end: 2,
        weeks: "1-15单周",
      },
      {
        id: "school-2",
        name: "编译原理",
        teacher: "测试教师",
        room: "测试楼 202",
        day: 2,
        start: 6,
        end: 7,
        weeks: "2-4,8-10周",
      },
    ];

    const first = convertLegacyCourses(legacy, semester);
    const second = convertLegacyCourses(legacy, semester);
    expect(first).toHaveLength(3);
    expect(first.map((course) => course.id)).toEqual(
      second.map((course) => course.id),
    );
    expect(first[0]).toMatchObject({
      parity: "odd",
      startWeek: 1,
      endWeek: 15,
      source: "school",
    });
    expect(
      first.slice(1).map((course) => [course.startWeek, course.endWeek]),
    ).toEqual([
      [2, 4],
      [8, 10],
    ]);
  });

  it("rejects ambiguous parity instead of guessing", () => {
    expect(() =>
      convertLegacyCourses(
        [
          {
            name: "异常课程",
            teacher: "测试教师",
            room: "测试楼",
            day: 1,
            start: 1,
            end: 2,
            weeks: "1-16单周、双周",
          },
        ],
        emptyTimetableData().semester,
      ),
    ).toThrow("无法唯一识别");
  });
});
