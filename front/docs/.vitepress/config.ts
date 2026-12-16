import { defineConfig } from "vitepress";

export default defineConfig({
  vite: { server: { port: 5177 } },
  title: "OctoBack 章鱼备份",
  description: "OctoBack 远程备份管理系统使用帮助",
  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/logo.svg" }]],
  rewrites: {
    "zh/:path*": ":path*"
  },
  locales: {
    root: {
      label: "简体中文",
      lang: "zh-CN",
      themeConfig: {
        nav: [
          { text: "快速开始", link: "/guide/getting-started" },
          { text: "使用指南", link: "/guide/backup-plans" },
          { text: "常见问题", link: "/faq" },
          { text: "API 文档", link: "http://127.0.0.1:3000/swagger/" }
        ],
        sidebar: [
          {
            text: "开始使用",
            items: [
              { text: "项目介绍", link: "/guide/overview" },
              { text: "快速开始", link: "/guide/getting-started" },
              { text: "主机与备份来源", link: "/guide/connections" },
              { text: "存储仓库", link: "/guide/repositories" }
            ]
          },
          {
            text: "备份与恢复",
            collapsed: false,
            items: [
              { text: "备份计划", link: "/guide/backup-plans" },
              { text: "查看快照与恢复", link: "/guide/restore" },
              { text: "账户与日常维护", link: "/guide/maintenance" },
              { text: "常见问题", link: "/faq" }
            ]
          }
        ],
        search: {
          provider: "local",
          options: {
            translations: {
              button: { buttonText: "搜索文档", buttonAriaLabel: "搜索文档" },
              modal: {
                noResultsText: "未找到结果",
                footer: { selectText: "选择", navigateText: "切换", closeText: "关闭" }
              }
            }
          }
        },
        outline: { label: "本页目录" },
        docFooter: { prev: "上一页", next: "下一页" },
        returnToTopLabel: "返回顶部",
        sidebarMenuLabel: "菜单",
        darkModeSwitchLabel: "外观",
        langMenuLabel: "切换语言"
      }
    }
  },
  themeConfig: {
    logo: "/logo.svg",
    search: { provider: "local" }
  }
});
