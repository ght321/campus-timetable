import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { STORAGE_KEY } from "../../src/services/storage";
import { emptyTimetableData } from "../../src/data/default";

const bridge = "http://127.0.0.1:3201";
const school = "http://127.0.0.1:3202";
const origin = "http://127.0.0.1:5174";

async function token(request: APIRequestContext): Promise<string> {
  const response = await request.get(`${bridge}/api/health`, {
    headers: { Origin: origin },
  });
  expect(response.status()).toBe(200);
  const payload = await response.json();
  expect(payload).toMatchObject({
    ok: true,
    mode: "isolated-mock-school-boundary",
  });
  return payload.requestToken;
}

async function setSchoolMode(
  request: APIRequestContext,
  mode: string,
): Promise<void> {
  const response = await request.post(`${school}/__control`, {
    data: { mode },
  });
  expect(response.ok()).toBe(true);
}

async function resetSession(request: APIRequestContext): Promise<void> {
  const requestToken = await token(request);
  const response = await request.post(`${bridge}/api/auth/close`, {
    headers: { Origin: origin, "X-Campus-Token": requestToken },
  });
  expect(response.ok()).toBe(true);
  await setSchoolMode(request, "normal");
}

async function loginAndAccept(page: Page): Promise<void> {
  const manual = {
    ...emptyTimetableData(),
    courses: [
      {
        id: "manual-existing",
        name: "用户手动课程",
        teacher: "用户教师",
        room: "用户教室",
        day: 3,
        start: 3,
        end: 4,
        startWeek: 1,
        endWeek: 16,
        parity: "all" as const,
        color: "blue" as const,
        source: "manual" as const,
      },
    ],
  };
  await page.addInitScript(
    ({ key, data }) => {
      if (!sessionStorage.getItem("manual-fixture-seeded")) {
        localStorage.setItem(key, JSON.stringify(data));
        sessionStorage.setItem("manual-fixture-seeded", "1");
      }
    },
    { key: STORAGE_KEY, data: manual },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "个人信息", exact: true }).click();
  await expect(page.getByText("本机服务在线")).toBeVisible();
  await page.getByLabel("教务系统账号").fill("mock-student");
  await page.getByLabel("教务系统密码").fill("mock-password");
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("保留 1 条手动或 JSON 导入课程");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "登录并同步课表和考试" }).click();
  await expect(page.locator(".real-sync-message")).toContainText(
    "同步完成：课表 3 条，考试 1 场",
  );
}

test.beforeEach(async ({ request }) => {
  await resetSession(request);
});

test("local API enforces origin, request token and JSON validation", async ({
  request,
}) => {
  const forbidden = await request.get(`${bridge}/api/health`, {
    headers: { Origin: "http://evil.example" },
  });
  expect(forbidden.status()).toBe(403);
  expect(await forbidden.json()).toMatchObject({ ok: false });

  const unauthorized = await request.post(`${bridge}/api/sync`, {
    headers: { Origin: origin },
    data: { courses: [{ name: "不应保存" }] },
  });
  expect(unauthorized.status()).toBe(401);

  const requestToken = await token(request);
  const malformed = await request.fetch(`${bridge}/api/sync`, {
    method: "POST",
    headers: {
      Origin: origin,
      "X-Campus-Token": requestToken,
      "Content-Type": "application/json",
    },
    data: Buffer.from("{bad"),
  });
  expect(malformed.status()).toBe(400);
  expect(await malformed.json()).toMatchObject({
    ok: false,
    message: "请求不是有效的 JSON",
  });
});

test("frontend, local HTTP API and parsers synchronize without replacing manual data", async ({
  page,
  request,
}) => {
  await loginAndAccept(page);

  const first = await page.evaluate((key) => {
    return JSON.parse(localStorage.getItem(key) || "{}");
  }, STORAGE_KEY);
  expect(first.courses).toHaveLength(4);
  expect(
    first.courses.filter(
      (course: { source?: string }) => course.source === "school",
    ),
  ).toHaveLength(3);
  expect(
    first.courses.filter(
      (course: { id: string }) => course.id === "manual-existing",
    ),
  ).toHaveLength(1);
  expect(
    first.courses.filter(
      (course: { name: string }) => course.name === "编译原理",
    ),
  ).toHaveLength(2);
  expect(
    first.courses.find(
      (course: { name: string }) => course.name === "离散数学",
    ),
  ).toMatchObject({
    parity: "odd",
    start: 1,
    end: 2,
  });

  await page.getByRole("button", { name: "考试", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "离散数学期末考试" }),
  ).toBeVisible();
  await expect(page.getByText("模拟楼 A203")).toBeVisible();

  await page.getByRole("button", { name: "个人信息", exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  const examsResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/exams"),
  );
  await page.getByRole("button", { name: "同步课表和考试" }).click();
  expect((await examsResponse).status()).toBe(200);
  const second = await page.evaluate((key) => {
    return JSON.parse(localStorage.getItem(key) || "{}");
  }, STORAGE_KEY);
  expect(second.courses).toHaveLength(4);
  expect(second.courses.map((course: { id: string }) => course.id)).toEqual(
    first.courses.map((course: { id: string }) => course.id),
  );

  await setSchoolMode(request, "timetable-failure");
  const beforeFailure = await page.evaluate(
    (key) => localStorage.getItem(key),
    STORAGE_KEY,
  );
  const failedResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/scan"),
  );
  await page.getByRole("button", { name: "同步课表和考试" }).click();
  expect((await failedResponse).status()).toBe(422);
  await expect(page.locator(".real-sync-message")).toContainText(
    "刷新课表失败",
  );
  expect(
    await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY),
  ).toBe(beforeFailure);
});

test("semester mismatch requires confirmation and cancellation keeps timetable intact", async ({
  page,
  request,
}) => {
  await setSchoolMode(request, "mismatch");
  await page.goto("/");
  const before = await page.evaluate(
    (key) => localStorage.getItem(key),
    STORAGE_KEY,
  );
  await page.getByRole("button", { name: "个人信息", exact: true }).click();
  await expect(page.getByText("本机服务在线")).toBeVisible();
  await page.getByLabel("教务系统账号").fill("mock-student");
  await page.getByLabel("教务系统密码").fill("mock-password");
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("项目当前学期为「2026 秋季学期」");
    expect(dialog.message()).toContain("学校返回学期为「2025-2026-2」");
    await dialog.dismiss();
  });
  await page.getByRole("button", { name: "登录并同步课表和考试" }).click();
  await expect(page.locator(".real-sync-message")).toContainText("已取消导入");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY),
  ).toBe(before);
});
