import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { runCommand } from "./command.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function getReleaseBump(subjects) {
  if (subjects.some((subject) => /^feat(?:\([^)]*\))?!?:/i.test(subject))) {
    return "minor";
  }
  if (
    subjects.some((subject) => /^(?:perf|fix)(?:\([^)]*\))?!?:/i.test(subject))
  ) {
    return "patch";
  }
  return null;
}

export function getNextVersion(currentVersion, bump) {
  const match = currentVersion.match(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/,
  );
  if (!match) {
    throw new Error(`版本号格式无效，${currentVersion}`);
  }
  const [, major, minor, patch] = match;
  if (bump === "minor") {
    return `${major}.${BigInt(minor) + 1n}.0`;
  }
  if (bump === "patch") {
    return `${major}.${minor}.${BigInt(patch) + 1n}`;
  }
  throw new Error(`不支持的版本升级类型，${bump}`);
}

export function newChangelogSection(version, commits) {
  const groups = { feat: [], perf: [], fix: [] };
  for (const commit of commits) {
    const match = commit.match(
      /^([^\t]+)\t(feat|perf|fix)(?:\([^)]*\))?!?:\s*(.+)$/i,
    );
    if (match) {
      groups[match[2].toLowerCase()].push(`- ${match[3]} (${match[1]})`);
    }
  }
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const section = [`## v${version} - ${date}`];
  for (const [type, heading] of [
    ["feat", "功能"],
    ["perf", "性能与改进"],
    ["fix", "修复"],
  ]) {
    if (groups[type].length > 0) {
      section.push(`### ${heading}`, ...groups[type]);
    }
  }
  return section.join("\n");
}

async function confirmRelease() {
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return await input.question("确认生成该版本并提交、推送？输入 Y 继续 ");
  } finally {
    input.close();
  }
}

export async function release({
  root = projectRoot,
  run = runCommand,
  confirm = confirmRelease,
} = {}) {
  const gitOptions = { cwd: root, capture: true };
  const dirty = await run("git", ["status", "--porcelain"], gitOptions);
  if (dirty.trim()) {
    throw new Error("发布前请先提交或清理工作区变更，避免发布未提交代码。");
  }
  console.log("运行后端单元测试...");
  await run("go", ["test", "./..."], { cwd: join(root, "backend") });
  console.log("运行前端单元测试...");
  await run("pnpm", ["exec", "vitest", "run"], { cwd: join(root, "front") });

  const versionFile = join(root, "backend/internal/version/version.go");
  const versionSource = await readFile(versionFile, "utf8");
  const versionMatch = versionSource.match(/const Value = "([^"]+)"/);
  if (!versionMatch) {
    throw new Error("无法从 backend/internal/version/version.go 读取版本号。");
  }
  const currentVersion = versionMatch[1];
  const baseline = (
    await run(
      "git",
      [
        "log",
        "-1",
        "--format=%H",
        '-Gconst Value = "[^"]+"',
        "--",
        "backend/internal/version/version.go",
      ],
      gitOptions,
    )
  ).trim();
  if (!baseline) {
    throw new Error("无法确定当前版本对应的 Git 历史边界。");
  }
  const history = await run(
    "git",
    ["log", "--reverse", "--format=%h%x09%s", `${baseline}..HEAD`],
    gitOptions,
  );
  const commits = history.trim().split(/\r?\n/).filter(Boolean);
  const subjects = commits.map((commit) =>
    commit.slice(commit.indexOf("\t") + 1),
  );
  const bump = getReleaseBump(subjects);
  if (!bump) {
    throw new Error("版本以来没有 feat、perf 或 fix 提交，无需发布。");
  }
  const nextVersion = getNextVersion(currentVersion, bump);
  console.log(`当前版本 ${currentVersion}`);
  console.log(`提交类型 ${bump}`);
  console.log(`即将升级到 ${nextVersion}`);
  if ((await confirm()) !== "Y") {
    console.log("已取消发布。");
    return;
  }

  const packagePath = join(root, "front/package.json");
  const packageJson = await readFile(packagePath, "utf8");
  if (!/^\s*"version"\s*:\s*"[^"]+"/m.test(packageJson)) {
    throw new Error("无法从 front/package.json 读取版本号。");
  }
  const changelogPath = join(root, "CHANGELOG.md");
  let existing = "";
  try {
    existing = await readFile(changelogPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
  if (!existing) {
    existing = "# Changelog\n\n";
  }
  if (!existing.endsWith("\n")) {
    existing += "\n";
  }
  const section = newChangelogSection(nextVersion, commits);
  const headingEnd = existing.indexOf("\n") + 1;
  const changelog = `${existing.slice(0, headingEnd)}\n${section}\n${existing.slice(headingEnd)}`;
  await writeFile(changelogPath, changelog, "utf8");
  await writeFile(
    versionFile,
    versionSource.replace(
      /const Value = "[^"]+"/,
      `const Value = "${nextVersion}"`,
    ),
    "utf8",
  );
  await writeFile(
    packagePath,
    packageJson.replace(/^(\s*"version"\s*:\s*)"[^"]+"/m, `$1"${nextVersion}"`),
    "utf8",
  );

  await run(
    "git",
    [
      "add",
      "--",
      "backend/internal/version/version.go",
      "front/package.json",
      "CHANGELOG.md",
    ],
    { cwd: root },
  );
  await run("git", ["commit", "-m", `chore(release): v${nextVersion}`], {
    cwd: root,
  });
  try {
    await run("git", ["push", "origin", "HEAD"], { cwd: root });
  } catch (error) {
    throw new Error(
      `发布提交已创建，但推送失败；请检查远程状态后重试推送。${error.message}`,
      { cause: error },
    );
  }
  console.log(`发布 v${nextVersion} 已提交并推送。`);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  release().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
