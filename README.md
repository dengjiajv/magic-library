# 方寸译馆 · The Sleight Archive

基于 **GitHub Pages** 的经典魔术书籍翻译资源静态网站，零构建依赖、开箱即用。

## 特色亮点

- **克制的近景魔术视觉**：深绿近景绒桌（暗色默认）与象牙典籍纸本（浅色）双主题一键切换；以纸牌角标、扇形门类纸牌与可 3D 翻面的滚边银币点缀桌面，拒绝俗套的魔术帽与魔术棒元素。
- **数据驱动、极易扩容**：所有馆藏书籍、章节目录、术语表与双语试读均集中维护在 `data/books.json`，后续新增译本无需改写页面代码。
- **开箱支持 GitHub Pages**：自带 `.nojekyll`，全站使用相对路径，无论部署在 `<username>.github.io` 还是 `<username>.github.io/<repo>` 均可直接访问。

## 目录结构

```text
magic-library/
├── index.html                           # 首页与典籍详览弹窗
├── styles/main.css                      # 双主题样式与纸牌/银币动效
├── scripts/app.js                       # 书架筛选、搜索、银币翻面与双语试读
├── data/books.json                      # 全站书目、章节、术语与格言清单
├── assets/covers/
│   └── magic-of-slydini.png             # 《斯莱迪尼的魔术》封面图
├── books/
│   └── the-magic-of-slydini-bilingual.pdf
└── .nojekyll
```

## 后续如何新增一部译作

1. 将新书封面放入 `assets/covers/<book-id>.png`；
2. 上传 PDF：
   - **推荐（适合 >50 MB 的大体积插图本）**：在 GitHub 仓库的 **Releases** 中新建一个 Release 并上传 PDF，拿到直链（形如 `https://github.com/<user>/<repo>/releases/download/v1/<file>.pdf`）；
   - **或直接放入仓库**：对于 <50 MB 的 PDF，可直接放进 `books/` 目录并使用相对路径 `./books/<file>.pdf`。
3. 在 `data/books.json` 的 `books` 数组中复制并追加一条书目记录，推送到 GitHub 后约 1 分钟自动上线。

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库（例如 `magic-library` 或 `<username>.github.io`）；
2. 将本目录推送至 `main` 分支（如使用 GitHub Releases 托管 80 MB PDF，请先取消 `.gitignore` 中 `books/*.pdf` 的注释，并把 `data/books.json` 中的 `pdfUrl` 替换为 Release 下载地址）；
3. 打开仓库 **Settings → Pages → Build and deployment**，Source 选择 **Deploy from a branch**，分支选 `main` / `/ (root)`，保存即可获得公网链接。
