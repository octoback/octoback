---
layout: home
markdownStyles: true
hero:
  name: OctoBack 章鱼备份
  text: 让远程备份更清晰、更易管理
  tagline: 用一个 Web 界面连接备份主机与存储仓库，安排计划、追踪任务并管理快照。
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/getting-started
    - theme: alt
      text: 了解项目
      link: /guide/overview
features:
  - title: 远程主机备份
    details: 通过 SSH 配置需要保护的主机目录和排除路径，执行过程由 OctoBack 记录。
    link: /guide/connections
  - title: 多种存储仓库
    details: 使用 SFTP 或阿里云 OSS 保存 Restic 快照。
    link: /guide/repositories
  - title: 计划与运行记录
    details: 设置 Cron 调度、保留策略和压缩方式，查看每次任务的进度与日志。
    link: /guide/backup-plans
  - title: 浏览快照与恢复
    details: 查看仓库快照、目录和统计信息，并将选定内容恢复到 SSH 主机。
    link: /guide/restore
---

## 推荐阅读

- [从首次登录到第一次备份](./guide/getting-started.md)
- [配置 SSH 主机与备份来源](./guide/connections.md)
- [查看快照并创建恢复任务](./guide/restore.md)
- [排查常见问题](./faq.md)
