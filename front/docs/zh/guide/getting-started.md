# 快速开始

本页介绍使用发布包运行 OctoBack，并完成第一次备份的最短流程。

## 启动服务

解压与服务器操作系统和 CPU 架构匹配的发布包。发布包包含 OctoBack 程序和 `etc/` 配置目录。保持程序、配置和运行数据位于可写目录中。

在发布包目录启动服务。Windows 使用：

```powershell
.\octoback.exe -mode prod
```

Linux 使用：

```sh
chmod +x ./octoback
./octoback -mode prod
```

默认监听端口为 `3000`。浏览器打开 `http://服务器地址:3000`，然后注册第一个账户。首个账户会获得管理员权限。

首次启动会创建 SQLite 数据库和系统密钥。默认数据文件位于运行目录下的 `data/db.sqlite`，请确保运行目录可写并保留此文件。

## 完成首次备份

1. 在 **主机访问**添加备份主机的 SSH 登录配置，并测试连接。
2. 在 **存储仓库**添加 SFTP 或阿里云 OSS 仓库。
3. 在 **备份来源**选择 SSH 主机，加入备份路径，并按需设置排除路径。
4. 在 **备份计划**选择来源和仓库，填写 Cron 调度并启用计划。
5. 打开计划流程页，使用计划卡片上的执行按钮启动一次手动备份。
6. 在 **备份运行记录**查看进度、Summary 和日志，在仓库详情中确认新快照。

详细配置参阅[主机与备份来源](./connections.md)、[存储仓库](./repositories.md)和[备份计划](./backup-plans.md)。

## 后续恢复

从仓库详情选择快照和需要恢复的路径，再选择 SSH 目标主机及一个空目录。恢复在后台运行，状态和日志显示在**恢复任务**页面。详见[查看快照与恢复](./restore.md)。

## 构建发布包

开发者可以在仓库根目录运行构建脚本。它会构建前端并生成 Windows amd64、Linux amd64、Linux arm64 和 Linux armv7 发布包。

```powershell
npm install --prefix scripts
node scripts/build.mjs
```

构建结果写入仓库根目录的 `build/`。生产部署请使用目标平台对应的发布包。
