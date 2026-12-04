# dsh-plugin-mopheus

把 Mopheus CLI 包装成 [DeepSeek Harness](https://dshai.org)（DSH）工具，并在 DSH 左侧栏提供一个 Mopheus 工单看板。

插件由两半组成：

- Host 半：注册 `mopheus` 工具，同时在 `127.0.0.1` 启动只绑定本机的看板服务
- Client 半：在 DSH 侧边栏注册「工单」入口，主区域用 iframe 展示看板

## 要求

- DSH `0.2.x`
- 本机已安装 Mopheus CLI，且 `mopheus` 在 `PATH` 中

## 工单看板

打开 DSH 左侧栏的「工单」入口，可以看到：

- **项目维度**：顶部项目 chips（全部 / 未归属项目 / 各项目，带完成数）；选中项目后显示项目概览和完成进度
- **两种视图**：列表卡片，或按状态分列（待办 / 进行中 / 评审中 / 阻塞 / 已完成）的看板
- **筛选与搜索**：项目、状态、优先级、标题/描述搜索、分页
- **详情抽屉**：点击任意工单卡片打开，展示概要、完整描述、验收标准、依赖、评论时间线、Agent 运行记录

数据来自 `mopheus project list`、`mopheus ticket list --output json`、`mopheus ticket get / comment list / dependency list / runs`，列表缓存 15 秒。看板服务只监听 `127.0.0.1`，端口默认 `43123`，可通过下面的 `port` 配置修改。

## 安装

### 本地目录（开发时推荐）

```sh
dsh plugin --profile <profile> add /绝对路径/dsh-plugin-mopheus
```

桌面版（Electron）的 `desktop` profile 由应用独占，命令行不能安装，请在 **Plugins → Add plugin** 中选择本地目录或填写绝对路径。

### 从 GitHub 安装

```sh
dsh plugin --profile <profile> add github:Luvoda/dsh-plugin-mopheus
```

仓库只包含源码，pnpm 安装时会运行 `prepare` 构建脚本，首次安装可能需要在 profile 的 `pnpm-workspace.yaml` 中允许：

```yaml
allowBuilds:
  dsh-plugin-mopheus: true
```

## 使用

工具名：`mopheus`

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `args` | string[] | 是 | 传给 mopheus 的参数数组，不含开头的 `mopheus` |
| `cwd` | string | 否 | 执行命令的工作目录 |
| `workspaceId` | string | 否 | 作为 `MOPHEUS_WORKSPACE_ID` 传入 |
| `timeoutMs` | integer | 否 | 超时时间，默认 `120000` |

示例调用：

```json
{
  "args": ["ticket", "list", "--output", "json"]
}
```

返回 `stdout`、`stderr`、`exitCode`。退出码非 0 不会当作工具失败，请结合 `stderr` 判断。

## 配置

可以在 profile 的 `cordis.patch.yml` 中给插件传配置：

```yaml
- insert:
    - id: mopheus-cli
      name: dsh-plugin-mopheus
      config:
        binary: /usr/local/bin/mopheus
        defaultWorkspaceId: your-workspace-id
        timeoutMs: 120000
```

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `binary` | `mopheus` | 可执行文件路径或名称 |
| `defaultWorkspaceId` | 无 | 未在调用里指定 workspaceId 时使用 |
| `timeoutMs` | `120000` | 默认超时时间 |
| `port` | `43123` | 看板服务端口，同时用于侧边栏 iframe |

## 开发

```sh
npm install
npm run build
```

构建产物输出到 `lib/`，`main` 指向 `lib/index.js`。
