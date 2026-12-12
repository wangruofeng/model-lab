"""生成 Cloudflare Pages 静态目录，保留仓库里的视频母版。"""
from pathlib import Path
from hashlib import sha256
import re
import shutil
import struct

root = Path(__file__).resolve().parents[1]
out = root / 'dist'
out.mkdir(exist_ok=True)
shutil.copy2(root / 'index.html', out)
shutil.copytree(root / 'brand', out / 'brand', dirs_exist_ok=True)
if (out / 'cases').exists():
    shutil.rmtree(out / 'cases')

def exclude(folder, names):
    if Path(folder) == root / 'cases/tempus-fugit':
        return ['source', 'tempus-fugit.mp4', 'web.mp4']
    return ['.DS_Store']

shutil.copytree(root / 'cases', out / 'cases', ignore=exclude)


def publish_film():
    """从同一份 fMP4 生成独立分片、原生 HLS 清单和整片回退，不依赖构建机安装 FFmpeg。"""
    target = out / 'cases/tempus-fugit'
    if not (target / 'lite.mp4').is_file():
        raise ValueError('流金神谕缺少弱网备用视频 lite.mp4')
    data = (root / 'cases/tempus-fugit/web.mp4').read_bytes()
    (target / 'tempus-fugit.mp4').write_bytes(data)

    # 每个 moof + mdat 包含一秒视频和配对音频。按顶层 box 边界切割。
    offsets = []
    pos = 0
    while pos < len(data):
        size, kind = struct.unpack_from('>I4s', data, pos)
        if size < 8 or pos + size > len(data):
            raise ValueError('web.mp4 的 MP4 结构不完整')
        if kind == b'moof':
            offsets.append(pos)
        pos += size
    page = target / 'index.html'
    html = page.read_text()
    duration = re.search(r'<input id="seek"[^>]* max="([0-9]+)"', html)
    if not duration or not offsets or len(offsets) != int(duration[1]):
        raise ValueError('流金神谕的进度条时长与一秒分片数量不一致，请核对网页发布版')

    stream = target / ('stream-' + sha256(data).hexdigest()[:12])
    stream.mkdir()
    # 只有带内容哈希的分片可长期缓存，更新影片时地址会自动改变。
    (out / '_headers').write_text(
        f'/{stream.relative_to(out).as_posix()}/*\n'
        '  Cache-Control: public, max-age=31536000, immutable\n'
    )
    (stream / 'init.mp4').write_bytes(data[:offsets[0]])
    playlist = ['#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-TARGETDURATION:1',
                '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-INDEPENDENT-SEGMENTS',
                '#EXT-X-MAP:URI="init.mp4"']
    for i, (start, end) in enumerate(zip(offsets, offsets[1:] + [len(data)])):
        name = f'{i}.m4s'
        (stream / name).write_bytes(data[start:end])
        playlist.extend(['#EXTINF:1.000,', name])
    playlist.append('#EXT-X-ENDLIST')
    (stream / 'film.m3u8').write_text('\n'.join(playlist) + '\n')

    if html.count('data-stream=""') != 1:
        raise ValueError('找不到流金神谕的分片入口')
    page.write_text(html.replace('data-stream=""', f'data-stream="{stream.name}/"'))


publish_film()
