# Campus Timetable 校园课表

Campus Timetable 是一个课程设计项目，由 React 前端和可选的本地 Node.js 同步服务组成。用户无需登录教务系统即可在浏览器中管理个人课表；需要时可启动本地服务，从南京理工大学教务页面同步课程和考试。

首次打开默认是空课表，不会自动写入示例课程，也不会覆盖已有的浏览器数据。

## 功能概览

- 课程新增、详情、编辑、删除、搜索和刷新恢复。
- 教学周切换、单双周、跨年周次、冲突检测与冲突确认。
- 学期名称、第一天、总周数、每日节次设置。
- 本周课程数、课时、上课天数、繁忙星期和全学期统计；空课表显示为 0。
- JSON 导入预览、导出备份和旧版 `{school, week, courses}` 格式转换。
- 浏览器存储损坏保护，以及显式“重置本地课表”能力。
- 响应式桌面和移动端布局。
- 本地教务同步、课表/考试 HTML 解析与考试缓存。
- 手动考试新增、搜索、筛选和删除。
- 同步只替换学校来源课程，保留手动或 JSON 导入课程；稳定 ID 避免重复同步堆积。
- 本地 API 绑定回环地址，使用 Origin 白名单和进程内请求令牌保护修改请求。

## 技术栈

- 前端：React 19、TypeScript 6、Vite 8。
- 本地服务：Node.js `http`、文件系统、Playwright Core。
- 真实认证运行时：本机 Microsoft Edge，由 Playwright 驱动学校官方页面。
- 测试与质量：Vitest、Playwright、OXLint、Prettier。
- 数据：浏览器 `localStorage` 和本地 JSON 缓存；没有远程数据库。

## 项目架构与目录

```text
React 页面
  ├─ 手动课程、学期、JSON、考试 ──> localStorage
  └─ 教务同步请求 ──HTTP──> 本地 Node 服务
                              ├─ 正式模式：学校页面 + Edge 会话
                              ├─ 测试模式：隔离 Mock 学校边界
                              └─ data/*.json 本地缓存
```

```text
src/
  components/          课表、课程、数据工具和通用组件
  data/default.ts      空课表和默认学期配置
  features/            courses、semester、statistics、sync、exams
  hooks/               课表状态和本地日期
  services/            浏览器存储、导入导出、本地服务客户端
  utils/               日期、ID、课表规则和运行时校验
server/
  index.mjs            本地 HTTP 服务和认证流程
  njust-parser.mjs      课表与登录页面解析器
  njust-exam-parser.mjs 考试页面解析器
tests/
  fixtures/            测试显式使用的脱敏课程数据
  unit/                Vitest 单元测试
  integration/         前端 + 本地服务 + Mock 学校集成测试
  e2e/                 Chromium UI 回归
docs/                  架构、测试、演示和协作记录
examples/              可手动导入的新旧 JSON 样例
```

## 环境要求

- Node.js 22.12.0 或更高版本。
- npm 10 或兼容版本。
- 现代 Chromium 浏览器。
- 真实学校认证模式需要 Windows 和已安装的 Microsoft Edge。
- 首次运行 Playwright 测试时执行 `npx playwright install chromium`。

## 安装和启动

安装锁定依赖：

```powershell
npm ci
```

启动前端：

```powershell
npm run dev
```

默认访问 `http://localhost:5173`。首次打开为空课表，可通过以下方式添加数据：

1. 点击“新增课程”并填写表单。
2. 点击“导入 JSON”，预览后确认导入；可使用 `examples/` 中的脱敏样例。
3. 启动本地同步服务后，从“个人信息”登录并同步教务课表。

“重置本地课表”会在确认后清空全部课程并恢复默认学期设置。已有合法 `localStorage` 课程在普通启动时原样保留，不会因初始化被覆盖。

## 教务同步服务

另开一个 PowerShell 窗口：

```powershell
npm run sync
```

服务默认监听 `http://127.0.0.1:3001`。前端进入“个人信息”后可检查服务状态，输入教务账号和密码，并按学校页面要求处理可能出现的验证码。

同步流程会先读取课表，再复用同一会话查询考试。确认框会说明学校学期、将替换的学校课程数和保留的手动课程数。考试页只读取缓存，打开页面不会再次查询学校。

可配置环境变量：

- `TIMETABLE_PORT`：本地服务端口。
- `TIMETABLE_DATA_DIR`：服务缓存目录。
- `TIMETABLE_ALLOWED_ORIGINS`：允许访问 API 的前端 Origin。
- `TIMETABLE_MOCK_SCHOOL_BASE_URL`：仅在 `NODE_ENV=test` 下启用，并且只接受回环地址。

本轮自动化没有使用真实学生账号，也没有连接真实学校服务。Mock 环境验证的是前端、本地 HTTP API、解析器、合并和缓存之间的集成，不等同于真实 NJUST 登录成功。真实登录、验证码、课表和考试页面仍需本人在授权且可信的网络中人工验收。

## 数据存储与隐私

浏览器数据：

- `campus-timetable:v1`：学期和课程。
- `campus-exams:v1`：手动考试及学校考试缓存。

本地服务数据：

- `data/timetable.json`：最近一次成功解析的学校课表。
- `data/exams.json`：最近一次成功解析的学校考试。

`data/`、测试报告产物、构建目录和环境文件均被 Git 忽略。账号和密码只在登录期间存在于 Node 进程内存和后台 Edge 会话，不写入课表或考试文件，也不应打印到日志。

课表、教室、考试和座位信息属于个人数据。不要提交真实缓存、JSON 导出、Cookie、CAS ticket、Trace 或包含个人信息的截图。在公共设备上使用后，应关闭登录会话并清理站点数据。

若课程存储损坏，页面临时显示空课表但不覆盖损坏原文；可先从开发者工具备份原值，再执行“重置本地课表”或导入 JSON。写入失败时旧数据保持不变并显示错误。

## 自动化测试

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run build
npm test
npm run test:integration
npm run test:e2e
node server/parser-smoke-test.mjs
```

- `npm test`：日期、单双周、冲突、CRUD、校验、存储、统计和同步转换器单元测试。
- `npm run test:integration`：自动启动 Vite、本地 Node API 和 Mock 学校服务，验证真实 HTTP 状态、HTML 解析、合并和存储。
- `npm run test:e2e`：在隔离 Chromium 上验证课程、学期、JSON、恢复、考试和移动布局。

测试不会读取用户个人浏览器。HTML 报告位于 `playwright-report/e2e` 和 `playwright-report/integration`，JUnit 报告位于 `test-results/`，失败 Trace 保存在对应测试产物目录。

2026-11-30 最终复验：64 个单元测试、5 个三服务集成测试和 13 个 Chromium E2E 场景全部通过；类型检查、lint、格式检查、生产构建、解析器 smoke test 和 `git diff --check` 通过。详见 [测试报告](docs/TEST_REPORT.md)。

## 已知限制

- 真实 NJUST 登录、验证码、课表和考试页面未在本轮自动化中验收；学校页面变化可能导致解析失效。
- 学校返回空考试列表时按异常处理并保留旧缓存，需要人工确认是否确实无考试。
- 仅验证 Chromium 和模拟移动视口；Firefox、Safari、真机和完整无障碍审计未覆盖。
- 只有单浏览器本地数据，不支持云同步、多用户、多学期并存或多标签并发合并。
- 官方 SSO 交接可能使用学校提供的旧 HTTP 入口；服务不会通过 HTTP 提交账号密码，但应在可信网络中使用。
- Origin 白名单和请求令牌降低跨站误调用风险，不能对抗已控制本机用户账户的恶意程序。

## 团队协作与开发

- 数据模型变更需同步更新校验、导入导出、测试和文档。
- 解析器测试只能使用模拟或脱敏 HTML，不得提交账号、Cookie、Token、CAS ticket 或真实学生数据。
- UI 层直接 Mock API 的用例只作为快速回归；完整同步结论以三服务集成测试为准。
- 测试所需课程必须在 `tests/fixtures` 或用例内显式构造，生产代码不提供隐式演示课程。
- 不通过删除测试、跳过测试或弱化断言制造通过结果。
- 提交前运行类型、lint、格式、构建、单元、集成及 E2E 测试。

更多记录： [架构](docs/ARCHITECTURE.md) · [测试报告](docs/TEST_REPORT.md) · [演示流程](docs/DEMO.md) · [协作说明](docs/CONTRIBUTIONS.md)
