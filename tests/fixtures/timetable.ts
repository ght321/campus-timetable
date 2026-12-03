import type { Course, TimetableData } from "../../src/models";
import { emptyTimetableData } from "../../src/data/default";

export function timetableFixture(): TimetableData {
  return {
    ...emptyTimetableData(),
    courses: [
      ["高等数学", "张老师", "教 2-101", 1, 1, 2, 1, 16, "blue"],
      ["大学英语", "李老师", "外语楼 203", 1, 3, 4, 1, 16, "green"],
      ["数据结构", "王老师", "教 3-205", 2, 1, 2, 1, 16, "purple"],
      ["线性代数", "陈老师", "教 1-302", 2, 5, 6, 1, 16, "orange"],
      ["大学物理", "赵老师", "理学院 102", 3, 3, 4, 2, 15, "blue"],
      ["程序设计", "刘老师", "计算机楼 301", 4, 5, 6, 1, 16, "purple"],
      ["体育", "周老师", "校体育场", 5, 1, 2, 1, 16, "green"],
      ["形势与政策", "孙老师", "学术报告厅", 5, 7, 8, 1, 8, "orange"],
    ].map((row, index) => ({
      id: `fixture-${index + 1}`,
      name: String(row[0]),
      teacher: String(row[1]),
      room: String(row[2]),
      day: Number(row[3]),
      start: Number(row[4]),
      end: Number(row[5]),
      startWeek: Number(row[6]),
      endWeek: Number(row[7]),
      parity: "all",
      color: row[8] as Course["color"],
    })),
  };
}
