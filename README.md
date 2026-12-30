# home-manual

家庭里各类物品的**说明书 HTML 单文件**集合。

| 位置 | 说明 |
| --- | --- |
| 本仓库根目录 | 每份说明书一个独立 HTML 文件（如 `米家电饭煲.html`） |
| `/Volumes/HOMESSD/web/manual/` | 发布目录：仓库里的说明书 + 自动生成的目录页 `index.html` |
| `/web/manual/` | 访问路径（nginx 的 `/web/` 直接映射 `/Volumes/HOMESSD/web/`） |

## 发布

```bash
cd /Users/zhangwenxiang/Documents/my-code/my-home/home-manual

node scripts/deploy.cjs            # 或 yarn deploy：清空手动目录 → 生成目录页 → 复制说明书
node scripts/deploy.cjs --dry-run  # 只预览将要发布的文件
```

发布脚本会：

1. **清空** `/Volumes/HOMESSD/web/manual/` 整个目录；
2. 扫描仓库根目录及子目录的 `*.html`（跳过 `scripts/`、隐藏目录和根目录 `index.html`），读取每个文件的 `<title>`；
3. 自动生成目录页 `index.html`（带搜索框的卡片列表，移动端适配），写入发布目录；
4. 把仓库里的说明书 HTML 复制到发布目录。

发布后访问：

- 内网：`http://192.168.1.2:5201/web/manual/`
- 公网：`http://<当前公网IP>:61873/web/manual/`

## 新增一份说明书

1. 把 `xxx.html` 放到仓库根目录（单文件、样式脚本内联，避免外链依赖）。
2. 执行 `yarn deploy`，目录页会自动多出对应卡片。
3. commit + push。

## 当前内容

- `米家电饭煲.html`：米家智能变压 IH 电饭煲 4L 使用说明书
