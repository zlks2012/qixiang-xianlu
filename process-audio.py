# -*- coding: utf-8 -*-
"""
将 Pixabay 下载的 MP3 原曲转码为适合网页内嵌的 AAC（m4a），
并做响度标准化与首尾淡入淡出，便于游戏内无缝循环。
运行：python process-audio.py
"""
import os
import subprocess
import sys

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except ImportError:
    print("请先安装 imageio-ffmpeg：python -m pip install imageio-ffmpeg")
    sys.exit(1)

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(ROOT, "assets", "audio")
OUT_DIR = os.path.join(ROOT, "assets", "audio", "encoded")
os.makedirs(OUT_DIR, exist_ok=True)

# 文件名 -> (码率 kbps, 淡入秒, 淡出秒, 是否循环场景)
TRACKS = {
    "town":   (56, 2.5, 3.0),
    "battle": (64, 0.8, 2.0),
    "boss":   (72, 0.8, 2.0),
}


def encode(name, bitrate, fade_in, fade_out):
    src = os.path.join(SRC_DIR, name + ".mp3")
    dst = os.path.join(OUT_DIR, name + ".m4a")
    if not os.path.exists(src):
        print("缺少源文件:", src)
        return False
    # 查询时长用于淡出
    probe = subprocess.run(
        [FFMPEG, "-hide_banner", "-i", src],
        capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    duration = None
    for line in probe.stderr.splitlines():
        if "Duration:" in line:
            t = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = t.split(":")
            duration = int(h) * 3600 + int(m) * 60 + float(s)
            break
    if not duration:
        print("无法读取时长:", name)
        return False
    af = (
        "loudnorm=I=-18:TP=-1.5:LRA=11,"
        "afade=t=in:st=0:d=%s,"
        "afade=t=out:st=%s:d=%s" % (fade_in, max(0, duration - fade_out), fade_out)
    )
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-i", src,
        "-vn", "-ac", "2", "-ar", "44100",
        "-c:a", "aac", "-b:a", str(bitrate) + "k", "-aac_coder", "twoloop",
        "-af", af,
        "-movflags", "+faststart",
        dst,
    ]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        print("编码失败:", name, r.stderr[-400:])
        return False
    size = os.path.getsize(dst)
    print("  %-8s %6.1fs -> %7.1f KB  (%d kbps AAC)" % (name, duration, size / 1024, bitrate))
    return True


def main():
    print("== 音频转码（AAC / 响度标准化 / 淡入淡出）==")
    ok = 0
    for name, (br, fi, fo) in TRACKS.items():
        if encode(name, br, fi, fo):
            ok += 1
    print("完成：%d/%d" % (ok, len(TRACKS)))
    total = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR) if f.endswith(".m4a"))
    print("编码后总大小：%.1f KB" % (total / 1024))


if __name__ == "__main__":
    main()
