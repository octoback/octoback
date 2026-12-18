

# OctoBack 章鱼备份

<center>
<img src="./front/public/logo/logo3.png" alt="章鱼备份logo" width="300" />
</center>



一个基于Restic的远程备份管理系统，像一只章鱼一样，从多个远程主机备份到多个远程存储仓库。

直观的可视化界面，避免错误命令误操作。

![](./docs/images/show.png)


## 核心能力

 - web可视化操作
 - 存储仓库管理（SFTP、阿里云 OSS）
 - 主机管理
 - 备份任务管理
   - 备份任务执行流程 
     1. 从数据库中读取备份任务配置
     2. 根据任务配置生成 restic 配置文件
     3. 将resitc程序本体（根据主机平台类型选择）和restic配置文件 上传到目标主机
     4. 在目标主机上执行restic备份命令，从目标主机将备份到存储repo（实际上这个是restic自己本身的能力）
     6. 更新备份任务状态为已完成
 - 备份数据管理
     1. 可视化查看备份数据
     2. 从备份repo恢复数据到目标主机


备份快照详情

![](./docs/images/snapshot.png)



## API 文档

启动后端后可在 [Swagger UI](http://127.0.0.1:3000/swagger/) 查看和调试接口，OpenAPI JSON 位于 `/swagger/doc.json`。

后端接口发生变化时，在 `backend` 目录执行以下命令更新提交的文档：

```powershell
swag init --generalInfo app.go --output docs --parseInternal
```

## Docker 部署

Docker 镜像提供 `linux/amd64` 和 `linux/arm64` 版本。仓库中的 [docker/run/compose.yaml](docker/run/compose.yaml) 会从 Docker Hub 拉取 `octoback/octoback:latest`，并将数据库和日志保存到 `/data/octoback` 目录。

首次启动时，设置数据目录的读写权限，再在仓库根目录运行以下命令启动服务：

```shell
sudo install -d -o 10001 -g 10001 /data/octoback/data /data/octoback/logs
docker compose -f docker/run/compose.yaml up -d
```

打开 <http://127.0.0.1:13000> 访问 OctoBack。更新镜像时运行 `docker compose -f docker/run/compose.yaml pull`，然后再次运行 `docker compose -f docker/run/compose.yaml up -d`。

推送到 `main` 分支后，GitHub Actions 会自动构建并发布 `latest`、`main` 和当前提交对应的镜像标签。推送 `v` 开头的版本标签后，会发布对应的版本号镜像。Pull request 会运行 Go 静态检查、构建镜像并验证容器启动。

请在 GitHub 仓库的 Actions secrets 中设置 `DOCKERHUB_USERNAME` 和 `DOCKERHUB_PASSWORD`，用于登录 Docker Hub 并推送镜像。

## 终端管理

在 `backend` 目录运行 `go run . --admin` 可进入终端管理界面。选择“重置用户密码”后输入用户名和新密码，选择“退出”返回命令行；管理模式不会启动 Web 服务。

## 发布与构建

准备 Node.js、pnpm 和 Go，在仓库根目录安装脚本依赖并运行：

```powershell
npm install --prefix scripts
```

`build.mjs` 会构建前端并把 `front/dist` 放入 `backend/static/public`，随后将静态文件嵌入后端程序，生成 Windows amd64、Linux amd64、Linux arm64 和 Linux armv7 发布包。压缩包和按平台展开的目录位于 `build/`；每个平台目录包含后端程序、`etc/` 配置和存在时的 `tools/`。

构建发布包时运行：

```powershell
node scripts/build.mjs
```

`release.mjs` 要求 Git 工作区干净，先运行前后端单元测试，再根据当前版本之后的 `feat`、`perf`、`fix` 提交计算版本并生成根目录 `CHANGELOG.md`。确认候选版本后，脚本同步后端与前端版本号，提交发布记录并推送到 `origin`。

创建发布记录时运行：

```powershell
node scripts/release.mjs
```

脚本自动化测试使用 `node --test scripts/*.test.mjs`。

