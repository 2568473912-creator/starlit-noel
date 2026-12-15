"""用 Python 3.7+ 在本机打开离线圣诞树，无需安装依赖。"""

import argparse
import errno
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copyfileobj
from threading import Thread
import webbrowser


PAGE = Path(__file__).resolve().parent / "dist" / "index.html"
HOST = "127.0.0.1"


class TreePage(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.partition("?")[0] not in ("/", "/index.html"):
            self.send_error(404)
            return
        try:
            with PAGE.open("rb") as page:
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(PAGE.stat().st_size))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                if self.command != "HEAD":
                    copyfileobj(page, self.wfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # 浏览器在页面传输完之前刷新或关闭

    do_HEAD = do_GET


def serve():
    try:
        return ThreadingHTTPServer((HOST, 8765), TreePage)
    except OSError as error:
        if error.errno != errno.EADDRINUSE:
            raise
        return ThreadingHTTPServer((HOST, 0), TreePage)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="只启动服务，不打开浏览器")
    args = parser.parse_args()
    if not PAGE.is_file():
        raise SystemExit("找不到 dist/index.html，请先完整解压项目，或运行 npm run build。")

    with serve() as server:
        url = f"http://{HOST}:{server.server_port}/"
        print(f"请用浏览器打开 {url}", flush=True)
        print("请保持此窗口打开，按 Ctrl+C 停止服务。", flush=True)
        if not args.no_browser:
            Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\n服务已停止。")


if __name__ == "__main__":
    main()
