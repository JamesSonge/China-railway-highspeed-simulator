# CR 模拟器 V2.0 · GitHub Pages / 宝塔通用站点

本目录是纯静态站点：`index.html`、`css/`、`js/`、`vendor/`、`reference/`、`download/CR-Simulator-2.0.apk`。无需 Node、无需构建、无需数据库。

## GitHub Pages

1. 新建 GitHub 仓库，把本目录全部文件放到仓库根目录并推送（确保 `index.html` 在根目录）。
2. 打开仓库 **Settings → Pages**。
3. **Build and deployment → Source** 选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存。
4. 等 Actions/Pages 完成，访问 `https://<用户名>.github.io/<仓库名>/`。

也可以使用仓库自带的 GitHub Actions 工作流自动发布（Source 选 **GitHub Actions**）。

## 宝塔面板

1. 宝塔新建站点，PHP 选「纯静态」，根目录例如 `/www/wwwroot/cr-sim`。
2. 上传本 ZIP 到站点根目录，右键「解压到当前目录」。
3. 确认 `/www/wwwroot/cr-sim/index.html` 存在，访问服务器 IP 或域名即可。
4. 默认 80 端口不需要改配置；使用 8080 端口可参考 `nginx-片段.conf`。

## Netlify / Cloudflare Pages

把本 ZIP 或解压后的文件夹直接拖到 Netlify Drop / 静态托管上传入口即可。

## 玩法

打开首页完成「径路 → 车次 → 车型 → 车前检查」，W/↑ 加速、S/↓ 制动、空格紧急制动、G 定速、1/2/3 切换视角。选择动卧车型会自动使用夜间环境；17 辆 B 系列长编全路通用。
