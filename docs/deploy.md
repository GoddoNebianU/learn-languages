# GitHub Actions 部署

[CI](../.github/workflows/ci.yml) 在拉取请求、main 的应用变更和手动运行时执行。只有 main 通过检查后才会上传发布包。[Deploy](../.github/workflows/deploy.yml) 通过 SSH 让 VPS 下载该次运行生成的包并校验 SHA-256，跳过已有更新成功版本的提交。手动发布在 Actions 中选择 CI，然后在 main 上运行。

## 服务器准备

使用 Linux x86-64、systemd、PostgreSQL、Caddy、unzip、curl 和安装在 `/usr/local/bin/bun` 的 Bun 1.5.0。应用本身是独立可执行文件。数据库迁移通过 Bun 运行项目指定的 Prisma CLI。服务器需要能够访问 npm。

1. 创建专用数据库，授予应用用户建表和迁移权限。将 [环境模板](../apps/server/.env.example) 填好放在 `/etc/learn-languages.env`，所有者 root，权限 600。使用 systemd 的 `KEY=value` 格式。将 `BETTER_AUTH_URL` 设为站点的完整 HTTPS 来源。
2. 在主 Caddyfile 中加入 `import /etc/caddy/conf.d/*.caddy`，确保 Caddy 已运行。发布脚本仅安装本站的 [Caddy 配置](../deploy/learn-languages.caddy)。将公网 HTTPS 入口转发到 `127.0.0.1:43221`，后端使用 `127.0.0.1:3000`。两端口都需要可用。
3. 在 GitHub Actions Secrets 设置 `VPS_HOST`、`VPS_USER`、`VPS_SSH_KEY`、`VPS_KNOWN_HOSTS` 和 `PUBLIC_FRONTEND`。最后一项只填域名。SSH 用户需要有管理服务、安装配置和创建系统用户的权限。核验 SSH 主机指纹后填写 known_hosts。
4. 从 CI 手动运行首次发布。脚本会创建运行用户 learn、安装服务并执行迁移。确认公网首页、`/revision.txt` 和 `/readyz` 都来自本次提交。

## 数据库

空库执行 `bun run db:deploy`。已有数据的数据库先备份，在副本上核对 `apps/server/prisma/schema.prisma` 和实际表结构。对已有完整结构且没有迁移历史的数据库，在 `apps/server` 下确认 `bun run db:diff` 返回零差异后才可用 `bunx --bun prisma migrate resolve --applied 0001_initial` 登记基线。结构不符时先审查差异并单独迁移。自动部署不会重置数据库。

进度键为 `课程ID:课时ID`。只有课时编号的历史记录无法区分同名课时，新应用不会读取这些记录。需要保留历史进度时，在切换前根据可靠记录核对归属。

开发新迁移时在独立开发库运行 `bunx --bun prisma migrate dev --name <名称>`，审阅 SQL 并提交。CI 在空库重放迁移，再对照当前定义检查差异。

## 排查和回退

`/healthz` 显示运行版本，`/readyz` 还检查数据库和网页入口。查看 `journalctl -u learn-languages -n 80` 和 Actions 日志。发布包只包含程序、网页、课程、部署配置及迁移文件。

`/opt/learn-languages/current` 是当前版本，`previous` 是上一版。站内健康检查失败时脚本尝试恢复上一版程序。公网校验失败会标记发布失败，需检查隧道和缓存。回退程序不会逆转数据库迁移。涉及数据变更时，先核对数据库是否可继续使用，再决定恢复备份或发布修复。
