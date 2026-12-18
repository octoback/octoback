import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  getReleaseBump,
  getNextVersion,
  newChangelogSection,
  release,
} from "./release.mjs";

test("发布类型按 feat、perf/fix 的优先级计算", () => {
  assert.equal(
    getReleaseBump(["fix: 修复问题", "feat(api): 新增接口"]),
    "minor",
  );
  assert.equal(getReleaseBump(["perf: 优化构建", "fix!: 修复问题"]), "patch");
  assert.equal(getReleaseBump(["docs: 更新文档", "chore: 调整脚本"]), null);
  assert.equal(getReleaseBump([]), null);
  assert.equal(getNextVersion("2.4.9", "minor"), "2.5.0");
  assert.equal(getNextVersion("2.4.9", "patch"), "2.4.10");
  assert.throws(() => getNextVersion("01.2.3", "patch"), /版本号格式无效/);
  assert.throws(() => getNextVersion("1.2", "patch"), /版本号格式无效/);
  assert.throws(() => getNextVersion("1.2.3", "major"), /不支持的版本升级类型/);
});

test("变更记录包含中文分类并忽略无关提交和无效记录", () => {
  const section = newChangelogSection("2.4.10", [
    "abc123\tfeat(ui): 新增页面",
    "def456\tfix: 修复异常",
    "123abc\tperf(core)!: 优化性能",
    "987abc\tdocs: 更新文档",
    "无效记录",
  ]);
  assert.match(section, /^## v2\.4\.10 - \d{4}-\d{2}-\d{2}/);
  assert.ok(section.includes("### 功能\n- 新增页面 (abc123)"));
  assert.ok(section.includes("### 性能与改进\n- 优化性能 (123abc)"));
  assert.ok(section.includes("### 修复\n- 修复异常 (def456)"));
  assert.ok(!section.includes("更新文档"));
});

async function createProject(context) {
  const root = await mkdtemp(join(tmpdir(), "octoback-release-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "backend/internal/version"), { recursive: true });
  await mkdir(join(root, "front"));
  await writeFile(
    join(root, "backend/internal/version/version.go"),
    'package version\nconst Value = "1.2.3"\n',
  );
  await writeFile(
    join(root, "front/package.json"),
    '{\n  "version": "1.2.3"\n}\n',
  );
  return root;
}

function releaseRunner(
  calls,
  {
    dirty = "",
    commits = "abc123\tfeat(api): 新增接口\ndef456\tfix: 修复异常",
  } = {},
) {
  return async (command, args) => {
    calls.push({ command, args });
    if (args[0] === "status") {
      return dirty;
    }
    if (args.includes("-1")) {
      return "baseline";
    }
    if (args[0] === "log") {
      return commits;
    }
    return "";
  };
}

test("确认后同步版本、保留历史并按顺序提交推送", async (context) => {
  const root = await createProject(context);
  await writeFile(join(root, "CHANGELOG.md"), "# Changelog\n\n旧版本\n");
  const calls = [];
  await release({ root, run: releaseRunner(calls), confirm: async () => "Y" });
  assert.match(
    await readFile(join(root, "backend/internal/version/version.go"), "utf8"),
    /const Value = "1.3.0"/,
  );
  assert.equal(
    JSON.parse(await readFile(join(root, "front/package.json"), "utf8"))
      .version,
    "1.3.0",
  );
  const changelog = await readFile(join(root, "CHANGELOG.md"), "utf8");
  assert.match(changelog, /^# Changelog\n\n## v1.3.0/);
  assert.ok(changelog.includes("旧版本"));
  assert.deepEqual(
    calls.slice(1, 3).map((call) => call.command),
    ["go", "pnpm"],
  );
  assert.deepEqual(
    calls.slice(-3).map((call) => call.args[0]),
    ["add", "commit", "push"],
  );
});

test("取消发布时保留版本且不暂存提交", async (context) => {
  const root = await createProject(context);
  const calls = [];
  await release({ root, run: releaseRunner(calls), confirm: async () => "n" });
  assert.equal(
    JSON.parse(await readFile(join(root, "front/package.json"), "utf8"))
      .version,
    "1.2.3",
  );
  assert.ok(!calls.some((call) => call.args[0] === "add"));
});

test("工作区存在变更时在测试和文件修改前终止", async (context) => {
  const root = await createProject(context);
  const calls = [];
  await assert.rejects(
    release({ root, run: releaseRunner(calls, { dirty: " M readme.md" }) }),
    /发布前请先提交/,
  );
  assert.equal(calls.length, 1);
});

test("没有发布类型提交时终止", async (context) => {
  const root = await createProject(context);
  await assert.rejects(
    release({
      root,
      run: releaseRunner([], { commits: "abc123\tdocs: 文档" }),
    }),
    /无需发布/,
  );
});

test("单元测试失败时终止发布", async (context) => {
  const root = await createProject(context);
  const calls = [];
  await assert.rejects(
    release({
      root,
      run: async (command, args) => {
        calls.push(command);
        if (command === "go") {
          throw new Error("后端单元测试失败");
        }
        return "";
      },
    }),
    /后端单元测试失败/,
  );
  assert.deepEqual(calls, ["git", "go"]);
});
