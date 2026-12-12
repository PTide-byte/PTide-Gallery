# PTide-Gallery

Space Case Gallery 个人空间案例图库源码，保存于 `PTide-byte/PTide-Gallery`。

现网址：[Space Case Gallery](https://space-case-gallery-personal.solidphlox.chatgpt.site/)。网站目前按个人私有权限访问；本仓库保存程序与维护资料，不包含实际图库照片、浏览器数据、图库备份或发布凭据。

**更新本 GitHub 仓库不会自动部署或修改原网址。** 原网站仍由 Sites 发布，维护原网址时需要继续更新同一个 Sites 项目。本仓库当前没有配置自动发布流程。

无需 Python、服务器数据库或图库账号。通过 HTTPS 网址打开，照片和资料写入当前网址下的浏览器 IndexedDB。无上传接口、遥测或远程照片服务。每个设备、浏览器及浏览器用户配置使用独立图库。

## 使用与迁移

导入文件夹或散图，核对预览后确认入库。支持 JPEG、PNG、WebP，保留原图；支持原有的项目说明 Markdown 与逐图来源 CSV 匹配。继续提供搜索筛选、来源查看、封面、排序、重命名、删除和批量补录。

“备份与存储”可生成含原图、来源、项目资料、封面和排列顺序的 ZIP。恢复先验证清单与每张原图的 SHA256，再一次性写入；默认追加为新项目，可明确选择替换。删除永久生效，没有回收站。

源码仓库和源码 ZIP 不是图库数据备份，不能用于“恢复图库”。需要迁移时，请先在原网址的“备份与存储”中导出最新图库 ZIP，再到目标浏览器恢复；本仓库不附带实际图库备份。

请使用普通浏览模式，并定期备份。浏览器存储配额取决于设备和浏览器；清除网站数据、无痕模式结束或设备损坏可能丢失图库。申请持久保存可以降低自动清理的风险，不能阻止主动清除数据。照片不会自动同步到云端。换网址或浏览器时，用备份迁移。

## 自行维护

`dist/` 是完整静态网站，可部署到支持 HTTPS 的静态托管服务。不需要安装依赖或构建；`vendor/fflate.js` 为本地附带的 MIT 开源库。网站运行时只加载本域程序文件。

修改 HTML/CSS/JS 后发布 `dist/` 即可。保持网址的协议、域名和端口不变，保留 `personal-store.js` 的数据库名和结构，即可沿用图库。数据结构有变化时应增加 IndexedDB 迁移版本，并先备份。更换资源后更新 `sw.js` 的缓存版本和资源清单。首次在线打开后，Service Worker 缓存网页程序，离线时可继续使用本机图库；托管平台的访问认证仍由平台管理。

`.openai/hosting.json` 保存 Sites 项目标识，继续更新同一项目，不要创建新网址。导出到其他平台时只需要部署 `dist/`。网站更新和浏览器数据相互独立。

主要文件：`dist/index.html` 是入口；`personal-store.js` 负责 IndexedDB、照片导入、资料编辑、排序与备份恢复；`personal-ui.js` 提供备份面板；`preview-reactbits.js` 提供首页和项目界面；`gallery-layout.css` 管理图库图块比例；`sw.js` 管理网页程序缓存。

维护时保留数据库名 `space-case-gallery-personal-v1`、IndexedDB 版本 `1`、对象仓库 `library` 和 `root` 键，除非已实现兼容迁移。正常入口不得设置测试变量 `SC_DB_NAME`。程序更新一般不需要清除网站数据；清除网站数据也会删除本机图库。

`dist/vendor/fflate-LICENSE.txt` 保留 fflate 0.8.2 的 MIT 许可；本仓库未为其他原创内容另行声明开源许可。
