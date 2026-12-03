# Campus Timetable 最终测试报告

执行日期：2026-11-30（Asia/Shanghai）

测试基线：`origin/master@a0fdc10`，PR1–PR5 已合并

工作分支：`codex/final-integration`，本轮未提交、未推送

## 测试目标

最终验证课程、学期、统计、JSON、浏览器持久化、考试和本地教务同步可以共同工作，并确认正式产品行为为“首次打开空课表”。测试不得读取个人浏览器数据，不得使用真实学生账号，也不得连接真实学校服务。

## 工具与环境

| 项目                      | 实际环境                                     |
| ------------------------- | -------------------------------------------- |
| 操作系统                  | Windows，PowerShell                          |
| Node.js / npm             | 22.23.2 / 10.8.2                             |
| React / TypeScript / Vite | 19.3.1 / 6.0.3 / 8.3.4                       |
| Vitest / Playwright       | 5.0.5 / 1.64.1                               |
| 浏览器                    | Playwright Chromium；桌面及 390×844 移动视口 |
| 集成前端                  | `127.0.0.1:5174`                             |
| 本地 API                  | `127.0.0.1:3201`，独立测试缓存目录           |
| Mock 学校边界             | `127.0.0.1:3202`，仅 `NODE_ENV=test` 启用    |

Vitest 用于确定性的日期、单双周、冲突、CRUD、校验、存储和转换逻辑。Playwright E2E 操作真实 UI、文件上传下载、刷新及移动布局。Playwright Integration 同时启动 Vite、本地 Node API 和 Mock 学校服务，验证真实 HTTP 状态、解析器、文件缓存、前端合并和 `localStorage`。

## 集成测试架构

```mermaid
flowchart LR
  P[隔离 Chromium] -->|表单与 fetch| V[Vite React :5174]
  V -->|HTTP + Origin + 请求令牌| B[本地 Node API :3201]
  B -->|登录请求与 HTML| M[Mock 学校边界 :3202]
  M --> B
  B --> R[真实课表/考试解析器]
  R --> F[独立 JSON 缓存]
  B --> V
  V --> L[隔离 localStorage]
```

Mock 只位于外部学校系统边界。本地 API、安全检查、课表与考试解析器、课程转换、合并、持久化和页面显示均运行实际代码。直接用 `page.route()` 返回前端 JSON 的用例只作为快速 UI 回归，不作为完整前后端集成结论。

## 重点用例

### 空课表与浏览器数据

- localStorage 没有课程 key 时返回默认学期和空课程数组，并且不自动写入 Fixture。
- 空课表统计为 0，课表和课程管理区域显示明确空状态。
- 新增第一门课程后写入存储，刷新仍存在；编辑和搜索正常。
- 删除最后一门课程后仍保存合法空数组，刷新不会恢复示例课程。
- JSON 导入可从空课表填充课程，导出内容可重新解析，旧格式仍可转换。
- 已有合法课程完整保留，不执行初始化覆盖。
- 损坏存储临时回退为空课表但不覆盖损坏原文；确认“重置本地课表”后写入合法空数据。
- 课程或考试写入抛出容量错误时，旧状态保持不变并显示错误。
- 冲突、单双周、统计和移动布局所需课程全部由 `tests/fixtures` 或用例显式构造。

### 本地服务与同步

- 非白名单 Origin 返回 403；无请求令牌的修改请求返回 401；错误 JSON 返回 400。
- 本地服务从 Mock 学校读取脱敏 HTML，并由真实解析器处理单周、非连续周段和考试。
- 同步前显式放入 1 条手动课程；同步 3 条学校课程后总数为 4，手动课程仍存在。
- 重复同步后课程仍为 4 条且 ID 序列完全一致。
- 学校返回 503 时本地 API 返回 422，浏览器课表原字符串不变。
- 学校学期与当前学期不匹配时显示两者，取消后数据不变。
- 考试缓存写入失败不会在页面假报成功。

## 实际结果

| 命令                                | 结果                                                   |
| ----------------------------------- | ------------------------------------------------------ |
| `npm ci`                            | PASS；按锁文件安装 52 个包，审计 53 个包，0 个报告漏洞 |
| `npm run typecheck`                 | PASS                                                   |
| `npm run lint`                      | PASS，0 警告、0 错误                                   |
| `npm run format:check`              | PASS                                                   |
| `npm run build`                     | PASS，43 个模块                                        |
| `npm test`                          | PASS，3 个文件、64/64 用例                             |
| `npm run test:integration`          | PASS，5/5 场景                                         |
| `npm run test:e2e`                  | PASS，13/13 场景                                       |
| `node server/parser-smoke-test.mjs` | PASS                                                   |
| `git diff --check`                  | PASS                                                   |

测试产物：

- E2E HTML：`playwright-report/e2e/index.html`
- 集成 HTML：`playwright-report/integration/index.html`
- E2E JUnit：`test-results/e2e-junit.xml`
- 集成 JUnit：`test-results/integration-junit.xml`
- 失败 Trace：`test-results/**/trace.zip`，仅失败时保留

执行环境同时设置 `NO_COLOR` 与 `FORCE_COLOR`，Node 会打印颜色变量警告，但不影响退出码或断言。错误 JSON 用例会让本地服务按预期打印一条不含请求正文的错误日志。

## 本轮变更与测试调整

- 删除生产 `demoData()` 和 `src/data/demo.ts`，新增 `emptyTimetableData()`。
- 删除顶部“恢复演示数据”，替换为确认式“重置本地课表”。
- 新用户、损坏存储回退和禁止存储三条初始化路径统一为空课表。
- 8 条课程迁移到 `tests/fixtures/timetable.ts`，只供冲突、统计、周导航和移动布局测试显式使用。
- 单元测试由“首次加载 8 条”替换为“首次为空”，并新增已有合法课程不被初始化覆盖的断言。
- E2E 新增首次为空、保存第一门、刷新、删除最后一门和恢复空状态的完整场景。
- 损坏恢复测试改为验证临时空课表、原文未覆盖和显式重置成功。
- 集成同步测试显式种入 1 条手动课程，验证同步保留、重复同步稳定和失败不覆盖。

没有删除 CRUD、持久化、冲突、恢复或同步场景，没有跳过测试，也没有降低断言要求。

## 已修复的合并问题复核

- 学校同步只替换学校来源课程，手动和 JSON 课程保留。
- 学校课程 ID 由课程、时段和周段稳定生成。
- NJUST 课表解析保留单周、双周标记，非连续周段拆分。
- 考试缓存写入成功后才更新页面。
- 本地 API 使用精确 Origin 白名单和进程内修改令牌。
- 学期设置、统计、CRUD、JSON、移动布局及 PR3/PR4 能力均有通过用例。
- 已提交的临时补丁目录和三份大型服务备份已从最终差异中删除。

## 未覆盖范围

- 未获得真实学生账号授权，因此未验证真实 NJUST 登录、验证码、CAS ticket、课表或考试页面。
- 未验证学校真实“无考试”响应；当前空结果保留旧缓存并要求人工确认。
- 未覆盖 Firefox、Safari、真实手机、完整屏幕阅读器和不同 Edge 版本。
- 未做多标签并发、500 条极限、磁盘满、长时间运行或性能压测。
- 不支持云同步、多用户、多学期并存和节假日调课。
- 请求令牌不以对抗已控制本机账户的恶意程序为安全边界。
- 学校官方旧 HTTP SSO 交接风险只适合在授权、可信网络中人工评估。

## 复现

```powershell
npm ci
npx playwright install chromium
npm run typecheck
npm run lint
npm run format:check
npm run build
npm test
npm run test:integration
npm run test:e2e
node server/parser-smoke-test.mjs
git diff --check
```

结论：在无需真实学校授权即可验证的范围内，项目满足课程设计技术交付标准。Mock 集成通过不能表述为真实 NJUST 登录成功，真实学校环境仍需本人最终验收。
