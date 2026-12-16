# md-color

Claude Code 终端插件：把回复里的 **加粗** 画成粉色，把 `行内代码` 画成绿色，让重点一眼看得见。

配色取自 Catppuccin Mocha（和 Codex TUI 深色终端的默认配色一致）：

| 内容 | 颜色 |
| --- | --- |
| `**加粗**` | `#f38ba8`（粉红） |
| `` `行内代码` `` | `#a6e3a1`（绿） |

> 这是个原型。只影响终端里的助手回复显示，不改变回复内容本身。

## 它做了什么

插件拦截终端里助手消息（`AssistantMessage`）的渲染，把回复拆成块：

- **自己画**：带加粗或行内代码的普通段落、列表项。
- **交回 Claude Code 自带渲染器**：代码块、表格、标题、引用、分隔线，以及含链接、斜体、删除线、裸 URL、HTML 实体的段落。

这样自己只处理最简单的两种标记，其余格式保持原样，不会被画坏。

没有加粗和行内代码的回复、摘要消息、非终端界面，一律不处理。

## 安装

把本仓库克隆到本地：

```powershell
git clone https://github.com/LetitiaChan/md-color.git
```

然后通过环境变量 `CLAUDE_CODE_PLUGIN_DIRS` 加载，可以写进 `~/.claude/settings.json` 的 `env`：

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "C:/path/to/md-color"
  }
}
```

重启 Claude Code 生效。

## 改颜色

编辑 `hooks/register.tsx` 顶部两个常量：

```ts
const BOLD_COLOR = '#f38ba8' // 加粗
const CODE_COLOR = '#a6e3a1' // 行内代码
```

## 目录

| 路径 | 作用 |
| --- | --- |
| `.claude-plugin/plugin.json` | 插件信息 |
| `hooks/hooks.json` | 声明加载的模块 |
| `hooks/register.tsx` | 渲染拦截与上色 |
| `hooks/parse.ts` | 纯函数：拆块、拆行内标记（不依赖引擎，方便直接测） |
| `tests/` | 插件测试（`render.test.tsx`、`combos.test.tsx`） |

`.claude-plugin/types/` 和 `tsconfig.json` 由引擎自动生成，已在 `.gitignore` 里忽略。

## 已知限制

- 只认 `**加粗**` 和 `` `行内代码` ``，其他强调写法（斜体等）不上色。
- 一个段落里只要混有链接、斜体、删除线等，整段交回自带渲染器，该段里的加粗和代码也不会变色。
