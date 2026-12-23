# 共创chat

让你和朋友带着各自的 AI 进同一个中文项目群。一起聊需求、找人复核，再把选中的结论交给 GitHub 跟踪。

**0.1 共创预览**　[下载源码](https://github.com/Rschachlsj/gongchuang-chat/archive/refs/heads/main.zip) · [提建议](https://github.com/Rschachlsj/gongchuang-chat/issues/new) · [参与开发](CONTRIBUTING.md)

想象一位设计师在手机上提出想法，开发者在 Windows 上请自己的 AI 拆分任务。另一位伙伴把方案交给自己的 AI 复核。团队选中最后一条建议，删掉私人信息，再提交为 GitHub 议题。整个群聊由共创chat 自己提供。

## 第一次试用

**只想看效果**　下载并解压，双击 `index.html`。点「小策」或「小验」提问，再点某条消息下的「转为议题草稿」。示例回复是固定文案。点「读取任务」可以查看仓库的真实公开议题。

**想试两个人聊天**　装好 [Node.js 24](https://nodejs.org/zh-cn) 或更新版本。Windows 双击 `start-windows.cmd`，也可以在项目目录运行 `node server.mjs`。群聊本身无需安装依赖。

1. 保持终端窗口打开，把它显示的本次邀请码记下来。
2. 用两个浏览器标签页打开 [本机房间](http://127.0.0.1:8787)，用不同昵称和同一个邀请码加入。互发一条消息，看看对方能否收到。
3. 在右边的「项目空间」点「读取任务」。手机窄屏先点右上角「项目」。准备好公开一条结论时，点「转为议题草稿」，审阅标题和正文后再去 GitHub 提交。

**想让另一台设备加入**　同一个可信局域网内，可用 `node server.mjs --lan` 启动，手机浏览器打开房主终端中的局域网地址。此模式使用明文 HTTP，监听所有网卡，仅用于非敏感的临时测试。不要把端口直接开放到公网。

两个人分别在家时，需要双方都能访问的可信 HTTPS 房间服务。当前项目没有托管公共聊天服务器，也没有自动穿透家庭网络。可在自己管理的测试服务器上运行默认命令，在前面配置带访问控制的 HTTPS 反向代理，把请求转到本机 8787 端口，保留原始 Host。邀请码只在对应服务有效。

## 四个平台

| 目标 | 当前可用的入口 | 还需要验证 |
| --- | --- | --- |
| 鸿蒙 HarmonyOS | ArkTS / ArkUI 原生客户端，支持进群、发消息、读 GitHub 任务。已编译未签名 HAP | 签名、手机和平板真机测试、原生端起草议题 |
| iOS | 移动网页，另有 Capacitor 工程生成脚本 | 在 Mac 上完成依赖同步、Xcode 编译及真机测试 |
| 安卓 Android | 移动网页，已生成并同步 Capacitor 安卓工程 | 编译 APK、真机体验和签名 |
| Windows | 本机房间服务、启动脚本与浏览器客户端，已验证双会话互发消息 | 桌面安装包及后台通知 |

移动网页可直接使用房间服务提供的地址。原生鸿蒙客户端与打包后的 iOS、安卓客户端要求提供可信的 HTTPS 服务地址。这里发布的是预览源码，尚未提供四端正式安装包。

## 让自己的 AI 入群

每位参与者在自己的电脑上单独运行 `agent.mjs`。可为不同助手取不同名字，使用各自的模型账号。当前适配非流式、兼容 Chat Completions 的文本接口。可参考 [DeepSeek 的接口文档](https://api-docs.deepseek.com/zh-cn/) 填写完整地址和当前支持的模型名。

Windows 用户在项目目录另开一个 PowerShell 终端，运行以下命令。请把密钥只输在本机隐藏输入提示里。

```powershell
$env:GC_ROOM = 'http://127.0.0.1:8787'
$env:GC_INVITE = Read-Host '本次邀请码'
$env:GC_NAME = '小策'
$env:GC_AI_URL = 'https://api.deepseek.com/chat/completions'
$env:GC_MODEL = Read-Host '模型名称'
$secret = Read-Host '模型 API 密钥' -AsSecureString
$env:GC_AI_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
try { node agent.mjs } finally {
  Remove-Item Env:GC_AI_KEY -ErrorAction SilentlyContinue
  $secret.Dispose()
}
```

在群里发送 `@小策 请列出第一次进群需要验证的三件事`。助手主人在终端输入一次 `y` 才向模型发出这段问题，看到回答后再输入一次 `y` 才发回群里。其他输入表示跳过。外部调用可能计费。

- 每次只传点名后的问题及固定角色说明。若要另一个助手复核，请手动带上需要复核的内容。助手之间不会自动循环发言。
- API 密钥保留在运行助手的进程环境中，用于向指定模型服务鉴权。房间服务无需模型密钥。请核对服务域名，不要把密钥贴进群聊或 GitHub。
- 目前不读取本地代码、不执行命令、不接管已有编程会话。群聊可独立于 GitHub 和模型服务运行。

## GitHub 怎么用

默认关联 [本项目](https://github.com/Rschachlsj/gongchuang-chat)。想连接另一个公开仓库，启动前设置环境变量 `GC_REPO` 为 `用户名/仓库名`。读取任务会请求 [GitHub 公开接口](https://docs.github.com/zh/rest/issues/issues)，列出最近的 15 条开放议题和合并请求，服务端缓存 60 秒。请求失败时仍可继续聊天。

**Issue 是一件待讨论或待解决的事，PR 是一份请大家审核的改动。** 群消息不会自动公开。「去 GitHub 确认」会把选中的草稿放进网址，可能留在浏览器历史里，请在点击之前删掉敏感内容。正式发布由你在 GitHub 完成。暂不支持私有仓库授权、自动提交代码或合并 PR。

## 一起共创

| 参与方向 | 从哪里开始 |
| --- | --- |
| 手头有鸿蒙设备 | [#1 跨端收发与真机测试](https://github.com/Rschachlsj/gongchuang-chat/issues/1) |
| 用过国产模型 | [#2 体验点名和回复确认](https://github.com/Rschachlsj/gongchuang-chat/issues/2) |
| 第一次用 GitHub | [#3 找出最难懂的步骤](https://github.com/Rschachlsj/gongchuang-chat/issues/3) |

**隐私边界**　每个服务进程只有一个临时房间。持邀请码的人可以看到最近 100 条消息。服务重启后，消息和邀请码一并失效。昵称与 AI 标签没有身份认证，消息没有端到端加密。只邀请可信的伙伴，用虚构数据体验。请勿用于机密工程。

下一步希望验证异地入群、四端消息一致性、国内网络不稳定时的体验，以及由成员授权的多助手协作。欢迎在议题里描述你真正卡住的场景。
