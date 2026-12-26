# 素材来源与授权说明

本项目为原创文字修真游戏，代码、玩法设定、文案均为原创。以下是第三方素材的来源与授权信息。

## 背景音乐

全部来自 [Pixabay Music](https://pixabay.com/music/)，遵循 **Pixabay Content License**：
免费用于个人与商业项目、**无需署名**、可修改。此处仍标注出处以示尊重。

| 场景 | 曲名 | 作者 | 时长 | 来源页 |
|------|------|------|------|--------|
| 城镇 · 修炼 | A Peaceful Morning - Traditional Chinese Style Folk Music | kaazoom | 3:16 | [链接](https://pixabay.com/music/folk-a-peaceful-morning-traditional-chinese-style-folk-music-129024/) |
| 历练 · 斗法 | Warrior's Pulse | Mohamed Hassan | 1:30 | [链接](https://pixabay.com/music/rock-warriorx27s-pulse-437210/) |
| 首领 · 镇妖塔 | China Chinese Epic Music | tunetank | 2:08 | [链接](https://pixabay.com/music/action-china-chinese-epic-music-348422/) |

处理方式：使用 ffmpeg 转码为 AAC-LC（56~72 kbps 立体声），并做响度标准化（-18 LUFS）与首尾淡入淡出以便无缝循环。
原曲为 256 kbps MP3，未做旋律或结构上的修改。

## 插画素材

`assets/raw/` 下的三张原画（主视觉横幅、修士立绘合集、灵宠立绘合集）由 AI 图像生成工具创作，
经 `process-assets.py` 裁切为独立立绘。全部为本项目原创生成，不含第三方版权素材。

## 代码

- 游戏代码：原创，可自由使用与修改。
- 字体：界面使用系统字体栈（思源宋体 / 宋体回退），未内嵌任何字体文件。
- 音效：战斗音效由 WebAudio API 实时合成，无外部音频文件。

## 工具链

- [ffmpeg](https://ffmpeg.org/)（经 `imageio-ffmpeg` 分发，LGPL/GPL）仅用于开发期音频转码，不随游戏分发。
- [Pillow](https://python-pillow.org/)（HPND）仅用于开发期图片裁切，不随游戏分发。
