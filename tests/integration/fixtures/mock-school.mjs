import http from "node:http";

const port = Number(process.env.MOCK_SCHOOL_PORT || 3202);
let mode = "normal";

function json(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function body(req) {
  let value = "";
  for await (const chunk of req) value += chunk;
  return value ? JSON.parse(value) : {};
}

function timetableHtml() {
  const semester = mode === "mismatch" ? "2025-2026-2" : "2026 秋季学期";
  return `<!doctype html><html><body>
  <select id="xnxq01id"><option selected>${semester}</option></select>
  <table id="kbtable">
    <tr><th>节次</th><th>星期一</th><th>星期二</th></tr>
    <tr><th>第一大节</th>
      <td><input type="hidden" name="jx0415zbdiv_1" value="fixture-1-1"><div class="kbcontent1">离散数学<br><font title="周次(节次)">1-15(单周)</font></div></td>
      <td><input type="hidden" name="jx0415zbdiv_1" value="fixture-2-1"><div class="kbcontent1">编译原理<br><font title="周次(节次)">2-4,8-10(周)</font></div></td>
    </tr>
  </table>
  <table id="dataList">
    <tr><th>序号</th><th>课程号</th><th>课序号</th><th>课程名称</th><th>教师</th><th>时间</th><th>学分</th><th>地点</th><th>课程属性</th><th>选课阶段</th></tr>
    <tr><td>1</td><td>M001</td><td>0</td><td>离散数学</td><td>模拟教师甲</td><td>星期一(01-02小节)</td><td>2</td><td>模拟楼 101</td><td>必修</td><td>预置</td></tr>
    <tr><td>2</td><td>M002</td><td>0</td><td>编译原理</td><td>模拟教师乙</td><td>星期二(06-07小节)</td><td>2</td><td>模拟楼 202</td><td>必修</td><td>预置</td></tr>
  </table></body></html>`;
}

function examHtml() {
  return `<!doctype html><html><body><table id="dataList">
  <tr><th>序号</th><th>考试场次</th><th>课程编号</th><th>课程名称</th><th>考试时间</th><th>考场</th><th>座位号</th></tr>
  <tr><td>1</td><td>MOCK-001</td><td>M001</td><td>离散数学期末考试</td><td>2026-12-18 09:00-11:00</td><td>模拟楼 A203</td><td>18</td></tr>
  </table></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  if (req.method === "GET" && url.pathname === "/health") {
    json(res, 200, { ok: true, mode });
    return;
  }
  if (req.method === "POST" && url.pathname === "/__control") {
    const payload = await body(req);
    mode = String(payload.mode || "normal");
    json(res, 200, { ok: true, mode });
    return;
  }
  if (req.method === "POST" && url.pathname === "/login") {
    const payload = await body(req);
    if (
      payload.username !== "mock-student" ||
      payload.password !== "mock-password"
    ) {
      json(res, 401, { ok: false, message: "invalid fixture credentials" });
      return;
    }
    json(res, 200, { ok: true });
    return;
  }
  if (req.method === "GET" && url.pathname === "/timetable") {
    if (mode === "timetable-failure") {
      json(res, 503, { ok: false, message: "fixture timetable failure" });
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(timetableHtml());
    return;
  }
  if (req.method === "GET" && url.pathname === "/exams") {
    if (mode === "exam-failure") {
      json(res, 503, { ok: false, message: "fixture exam failure" });
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(examHtml());
    return;
  }
  json(res, 404, { ok: false });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Mock school boundary listening on http://127.0.0.1:${port}`);
});
