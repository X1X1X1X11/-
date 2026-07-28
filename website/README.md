# 天猫主图下载器 · 官方下载站

一个公开下载、管理员私密发布的插件官网。

## 功能

- 游客无需登录，只能查看版本、更新说明和下载文件
- 管理员密码登录后可创建版本并上传插件安装包
- 文件和下载计数由 GitHub Releases 托管
- 管理会话使用 HttpOnly 签名 Cookie，GitHub Token 只保留在服务器

## 配置

复制 `.env.example` 为 `.env.local`，填写：

- `ADMIN_PASSWORD`：后台登录密码
- `SESSION_SECRET`：至少 32 位随机字符串
- `GITHUB_TOKEN`：拥有目标仓库 Contents 写权限的细粒度 Token
- `GITHUB_OWNER` / `GITHUB_REPO`：用于保存插件发行版的 GitHub 仓库
- 两个 `NEXT_PUBLIC_` 字段：网站展示名称与介绍

目标 GitHub 仓库应为公开仓库，这样游客无需 GitHub 登录即可下载。

## 本地运行

```bash
pnpm install
pnpm dev
```

打开 `http://localhost:3000`。管理入口为 `/admin`。

## 安全建议

- 不要把 `.env.local` 提交到 Git
- 管理密码应与其他账号密码不同
- GitHub Token 只授予单个发行仓库的最小权限
- 生产环境建议限制上传大小，并定期轮换管理密码和 Token
