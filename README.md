# Qypora

**为 Typora 添加选文提问功能，记录阅读疑问，携带原文与上下文一键导出，方便 AI 精准解答。**

*Highlight. Ask. Export with context.*

Qypora（Question + Typora）是独立开发的本地插件：阅读时选中文字，右键记录问题，最后将问题和对应原文一起交给 AI。记录存放在本机，不修改原 Markdown，也不自动发送给任何 AI 服务。

## 功能

- **选文提问**：右键“我有疑问”，输入问题并保存。
- **保留上下文**：记录标题路径、引用原文、前后文与提问时的文档快照。
- **诚实定位**：唯一匹配显示快照行号，重复文本列出候选位置，渲染差异不生成虚假行号。
- **集中处理**：按文档查看、编辑问题，导出 Markdown 或复制给 AI；可选附带完整文档快照。

## 兼容性

当前为实验版本，针对 **Windows / Typora 1.2.4** 的内部接口开发，不依赖第三方插件框架。其他 Typora 版本及 macOS / Linux 尚未验证。Qypora 与 Typora 官方无隶属关系。

## 使用

1. 安装后重启 Typora，打开已保存的 Markdown 文件。
2. 在正常阅读模式中选中文字，右键选择 **我有疑问**。
3. 输入问题，点 **保存疑问**（或 Ctrl+Enter）；Esc 取消。
4. 右下角 **疑问 / 导出** 或右键 **疑问汇总 / 导出** 查看当前文档的问题，可以编辑问题。
5. 点 **复制给 AI**，或 **导出 Markdown**，将内容交给 AI。勾选“完整文档快照”可提供全篇背景。

每条问题保留选中文字、标题路径、前后各最多 600 字上下文、提问时间和文档 SHA-256。行号仅在选中文字与 Markdown 源码唯一匹配时给出；重复文本列出所有候选行，渲染差异则明确不提供行号。快照来自提问时编辑器中的文本，包含尚未保存的修改。切换文档后不会把已经打开的问题对话框错误归属到新文件。

源码模式暂不支持选区记录。改名或移动文档后会视为另一份文档；原有数据仍保留。当前按文档汇总，不跨文档聚合。数据损坏会报错，不会静默覆盖。不同窗口新增问题使用独立文件；同一条问题同时编辑以最后保存为准。

## 安装与卸载

最简单的方式：双击 `安装插件.cmd`，在 Windows 管理员权限提示中允许执行。看到 `Installed` 后关闭安装窗口，保存当前文档并完全退出、重新打开 Typora。该启动器需要用户手动处理系统权限提示。

在本目录运行（如提示 Program Files 拒绝访问，请自行使用管理员 PowerShell）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

自定义安装位置：追加 `-TyporaPath 'D:\Apps\Typora'`。脚本在安装前备份 `resources\window.html` 为 `window.html.reading-questions.bak`，重复安装不会重复插入加载器。更新 Typora 可能移除加载器；需确认版本兼容后重新安装。

卸载后重启 Typora：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Uninstall
```

卸载只移除插件加载标记，保留数据，不直接恢复旧版整份 HTML，以免覆盖其他插件或应用更新。

## 文件位置

- 插件：`%APPDATA%\Typora\reading-questions\plugin`
- 问题与提问时完整文档快照：`%APPDATA%\Typora\reading-questions\data`
- 导出：`%APPDATA%\Typora\reading-questions\exports`

问题不会写入原 Markdown。备份整个 `reading-questions` 文件夹即可保留记录；快照可能包含文档中的私人信息，请自行决定导出范围。

## 开发验证

需要 Node.js，先运行 `npm ci`，再运行 `npm test`。核心测试覆盖重复文本、源码与渲染差异、中文路径、独立记录、编辑、快照完整性与导出围栏。jsdom 模拟界面测试覆盖右键选区快照、保存期间切换文档、编辑、复制和文件导出。`core.js` 负责数据与导出，`plugin.js` 负责 Typora 界面。

4 项自动化测试通过，安装/重复安装/卸载在 Typora 1.2.4 的真实 `window.html` 副本上验证；尚未完成真实 Typora 界面的端到端验收。安装后应检查：右键菜单可反复打开；问题保存后重开 Typora 仍存在；导出文件包含正确标题、原文与问题。若出现兼容问题，可执行卸载脚本恢复。
