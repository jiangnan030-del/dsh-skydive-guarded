# DSH Skydive Guarded（开发中）

[English](README.md) · [GitHub 项目](https://github.com/jiangnan030-del/dsh-skydive-guarded)

这是受 Skydive 启发、面向 DeepSeek Harness 的开源实验项目，与 OpenAI、DeepSeek 均无隶属关系。**目前还不是完整替代品**：浏览器控制、语音客户端与 Harness 上游原生桌面能力尚未打通为完整产品。

| 能力 | 状态和范围 |
|---|---|
| 浏览器 | 独立 Chromium，限定域名；模型提出动作，用户在服务端终端逐项输入 YES；操作前后检查页面状态。 |
| 语音 | 固定时长录音、本地 Whisper 转写、人工确认后提交给 Harness ACP；不支持实时持续对话或语音播报。 |
| 原生桌面 | 借助 Harness 上游的 macOS / Windows 原生 CUA；并非本项目实现，Linux 原生支持未提供。 |
| 语音控制原生桌面 | **尚未实现和验证**。默认 ACP profile 没有挂载原生 CUA，且 ACP 不提供其部分交互式授权所需的 elicitation。 |
| 安全 | 浏览器动作逐项确认；ACP 的一次性权限确认和 CUA 的应用级授权是不同机制，后两者不等于每次桌面操作确认。 |

## 运行浏览器插件

请先审查源码及依赖。安装 Harness、Node 和 Playwright，之后：

```bash
git clone https://github.com/jiangnan030-del/dsh-skydive-guarded.git
cd dsh-skydive-guarded
npm install
npx playwright install chromium
node bin/skydive-guard.mjs --allow-origin https://example.com
```

保持此终端打开；另开终端，将绝对路径替换为本项目路径：

```bash
dsh plugin --profile skydive add /absolute/path/to/dsh-skydive-guarded
dsh --profile skydive --dump-config
dsh --profile skydive
```

先在不含敏感信息的网页试用。代理须先观察再提出动作，人工在第一个终端核对并输入 `YES`。不建议用于密码、付款或高敏数据。安全边界见 [SECURITY.md](SECURITY.md)。

## 使用实验性语音客户端

需另行安装 ffmpeg、[whisper.cpp](https://github.com/ggml-org/whisper.cpp) 的 `whisper-cli` 和兼容的本地 Whisper 模型；在 Harness 中自行配置模型凭据。以下是 Linux PulseAudio 示例：

```bash
node bin/skydive-voice.mjs --model /绝对路径/ggml-base.bin \
  --input-format pulse --input-device default --seconds 6
```

回车录音 1–30 秒，转写后显示内容；只有输入 `YES` 才会发送给 Harness 所配置的模型。macOS 可用 `--input-format avfoundation --input-device :0`（先通过 ffmpeg 确定实际设备），Windows 可用 `--input-format dshow --input-device 'audio=设备名称'`。`--dsh` 和 `--profile` 可指定程序与 ACP profile；默认是 `dsh --profile acp`。

音频临时保存在私有临时目录，正常结束或报错时删除；进程崩溃可能遗留。转写文本可能保存在 Harness 会话日志中，亦可能发送给远程模型提供商。Ctrl+C 尝试取消，不能撤销已执行操作。实际麦克风及 Whisper 二进制尚未实测。

## 原生桌面能力

在 macOS / Windows 上，可单独使用 [Harness 原生 Computer Use](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/computer-use.md) 的 Web 交互界面，按上游流程设置系统权限并授权应用。**这不是本项目的逐操作审核**；ACP 权限提示也不覆盖每个原生动作。当前没有经过验证的语音到原生桌面闭环，请勿用于敏感应用。

## 测试与未完成项

已通过 14 项自动测试、1 项真实无头 Chromium 测试；真实 Harness 0.3.0-rc.3 已完成 ACP 握手、会话创建及插件包配置验证。还用真实 ffmpeg 合成音频、模拟转写及真实 Harness ACP 验证了语音终端的录音和丢弃流程。尚未验证真实模型工具调用、真实麦克风和转写、macOS/Windows 或原生桌面操作，也没有独立安全审计。

后续需要：语音与桌面安全授权打通、持续语音和 TTS、系统托盘与可见停止按钮、可用性/OCR/视觉融合、跨平台真实端到端测试、安全审计与发布打包。架构及风险详见 [docs/architecture.md](docs/architecture.md) 和 [SECURITY.md](SECURITY.md)。
