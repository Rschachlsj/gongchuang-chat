# 参与共创chat

## 想提建议，先不用写代码

在 [议题列表](https://github.com/Rschachlsj/gongchuang-chat/issues) 找一个相关话题，点进去，在下方写一条评论。没有同类问题时可点 **New issue** 新建。公开内容请使用虚构数据，遮住账号、邀请码、服务地址和密钥。

> 我用的是哪台设备和哪个系统？我想做什么？做了哪几步？期望看到什么？实际发生了什么？

## 想提交改动

1. 在相关议题里说一下准备验证的场景，方便其他人避开重复工作。
2. 点仓库右上角 **Fork** 创建自己的副本，在新分支修改。一个改动解决一个问题。
3. 按下方步骤测试。点 **Pull requests → New pull request**，把改动提交到本项目的 `main`，注明关联的议题编号、实测平台和仍未验证的部分。
4. 不要上传真实聊天记录、签名证书、密钥、用户目录、构建缓存或个人配置。使用 AI 辅助时请自己读一遍改动并验证结果。

目前尚未选定开源许可证。建议先参与反馈和测试，涉及大规模代码贡献或复用时，先和维护者讨论授权范围。

## 开发入口

| 文件 | 作用 |
| --- | --- |
| `server.mjs` | 单房间服务、临时会话、消息分发和 GitHub 公开任务 |
| `agent.mjs` | 个人 AI 接入与两步确认 |
| `index.html` | Windows 及移动网页、iOS 和安卓共用界面 |
| `Index.ets`、`harmony.mjs` | 鸿蒙原生页面和可复现的 DevEco Studio 工程生成入口 |
| `mobile.mjs`、`capacitor.config.json` | 安卓和 iOS 的打包配置 |
| `chat.test.mjs` | 本地房间和模型、GitHub 接口模拟测试 |

### 本机验证

用 Node.js 24 或更新版本，运行 `node --test chat.test.mjs`。测试只启动本机临时服务，模型与 GitHub 的响应使用模拟数据。手动验证时运行 `node server.mjs`，用两个昵称进入同一个房间。查看 GitHub 任务时才需要外网。首次打开 `index.html` 或访问 `/?demo` 可直接体验固定示例。

### 鸿蒙

在根目录运行 `node harmony.mjs`，用 [DevEco Studio](https://developer.huawei.com/consumer/cn/deveco-studio/) 打开生成的 `HarmonyChat` 目录，选择 entry 模块构建 HAP。工程最低兼容 API 12，本次用 HarmonyOS 26 SDK 验证了未签名调试构建。自行在本机配置调试签名，应用包名为开发占位符。请勿提交个人签名配置。

页面源文件为根目录的 `Index.ets`。如果生成过工程，请对比并手动同步 `HarmonyChat/entry/src/main/ets/pages/Index.ets`，脚本不会覆盖已有页面。客户端使用 [Network Kit](https://developer.huawei.com/consumer/cn/doc/harmonyOS-guides/http-request/) 连接房间。原生界面暂时只能查看任务标题和编号。

### 安卓与 iOS

在根目录执行 `npm ci`，再按目标平台选择命令。开发工具参考 [Capacitor 安装说明](https://capacitorjs.com/docs/getting-started)。

- 安卓运行 `npm run mobile -- android`，在 Android Studio 中打开 `android`，连接设备编译调试。
- iOS 请在安装了 Xcode 的 Mac 上运行 `npm run mobile -- ios`，再执行 `npx cap open ios`。选择本地开发签名和测试设备。
- 修改 `index.html` 后重新执行对应的生成命令。两个平台都会把网页打包到本地资源目录。房间地址留给用户输入，不能把私有服务器、密钥或固定邀请码写进应用。

### 重点验证场景

- 两端同时发送中文和表情，消息不重复。切后台并返回后验证重连。
- 通过点名向两个不同的助手提问，分别试一次拒绝发送和拒绝回群。确认普通消息不触发模型。
- 在没有 GitHub 连接时仍能聊天，恢复网络后能读取公开任务。预览议题后取消，GitHub 上应无新增内容。
- 长昵称、长消息、输入法候选栏、软键盘及屏幕旋转时，主要操作应保持可见。
- 服务重启后，旧邀请码和旧会话应失效。只用临时测试内容，勿上传完整日志。
