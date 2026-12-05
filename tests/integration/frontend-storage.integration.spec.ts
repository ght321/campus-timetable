import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEY } from "../../src/services/storage";
import { timetableFixture } from "../fixtures/timetable";

async function addCourse(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "新增课程", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "新增课程" });
  await dialog.getByLabel("课程名称", { exact: true }).fill(name);
  await dialog.getByLabel("任课教师", { exact: true }).fill("集成测试教师");
  await dialog.getByLabel("教学地点", { exact: true }).fill("测试楼 301");
  await dialog.getByLabel("星期", { exact: true }).selectOption("7");
  await dialog.getByRole("button", { name: "保存课程", exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-21T12:00:00+08:00"));
});

test("form, domain service, storage, search, semester and JSON import work together", async ({
  page,
}) => {
  await page.goto("/");
  await addCourse(page, "集成测试课程");
  await expect(page.getByRole("status")).toContainText("已整体保存");
  await page.reload();
  await page.getByLabel("课程名称搜索").fill("集成测试");
  await expect(page.locator(".list-course")).toHaveCount(1);
  await page.locator(".list-course").click();
  await page.getByRole("button", { name: "编辑课程", exact: true }).click();
  await page
    .getByLabel("课程名称", { exact: true })
    .fill("集成测试课程（已编辑）");
  await page.getByRole("button", { name: "保存课程", exact: true }).click();
  await page.reload();
  await expect(
    page.locator(".list-course").filter({ hasText: "集成测试课程（已编辑）" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "个人信息", exact: true }).click();
  await page.getByLabel("设置学期第一天").fill("2026-08-24");
  await expect(page.getByText(/对应第 9 教学周/)).toBeVisible();
  await page.getByRole("button", { name: "课程", exact: true }).click();
  await expect(page.getByLabel("跳转教学周")).toHaveValue("9");

  const imported = timetableFixture();
  imported.semester.name = "集成导入学期";
  imported.courses = [
    {
      ...imported.courses[0],
      id: "integration-imported",
      name: "JSON 集成课程",
    },
  ];
  await page.getByLabel("选择课表JSON").setInputFiles({
    name: "integration.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported)),
  });
  await expect(page.getByRole("dialog", { name: "导入预览" })).toContainText(
    "JSON 集成课程",
  );
  await page.getByRole("button", { name: "确认替换（含冲突课程）" }).click();
  await page.reload();
  const importedCourse = page
    .locator(".list-course")
    .filter({ hasText: "JSON 集成课程" });
  await expect(importedCourse).toBeVisible();
  const stored = await page.evaluate((key) => {
    return JSON.parse(localStorage.getItem(key) || "{}");
  }, STORAGE_KEY);
  expect(stored.semester.name).toBe("集成导入学期");
  expect(stored.courses).toHaveLength(1);

  await importedCourse.click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "删除课程", exact: true }).click();
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) || "{}").courses,
      STORAGE_KEY,
    ),
  ).toEqual([]);
});

test("corrupt timetable and failed exam cache writes preserve stored data", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem("corrupt-seeded")) {
      localStorage.setItem(key, "broken");
      sessionStorage.setItem("corrupt-seeded", "1");
    }
  }, STORAGE_KEY);
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("本地数据损坏");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY),
  ).toBe("broken");
  await expect(page.locator(".list-course")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "重置本地课表" }).click();
  await expect(page.getByRole("status")).toContainText("已整体保存");
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) || "{}").courses,
      STORAGE_KEY,
    ),
  ).toEqual([]);

  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "campus-exams:v1") {
        throw new DOMException("quota", "QuotaExceededError");
      }
      return original.call(this, key, value);
    };
  });
  await page.reload();
  await page.getByRole("button", { name: "考试", exact: true }).click();
  await page.getByRole("button", { name: "+ 手动添加" }).click();
  await page.getByLabel("考试名称").fill("不应仅显示未保存考试");
  await page.getByLabel("考试日期").fill("2026-12-20");
  await page.getByRole("button", { name: "保存考试", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("无法保存");
  await expect(page.getByText("不应仅显示未保存考试")).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("campus-exams:v1")),
  ).toBeNull();
});
