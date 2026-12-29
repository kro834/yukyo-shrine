"""Serve only the exported game on a single private interface. No application API or uploads."""
import ipaddress
import socket
import subprocess
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent / 'client'


def addresses():
    if sys.platform == 'darwin':
        for name in ('en0', 'en1', 'en2'):
            proc = subprocess.run(['/usr/sbin/ipconfig', 'getifaddr', name], capture_output=True, text=True)
            if proc.returncode == 0:
                yield proc.stdout.strip()
    try:
        yield from socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass


def private(ip):
    return any(ipaddress.ip_address(ip) in ipaddress.ip_network(net)
               for net in ('192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'))


class Site(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def send_head(self):
        if self.path == '/':
            self.path = '/check.html'
        return super().send_head()


if __name__ == '__main__':
    host = '127.0.0.1' if '--local' in sys.argv else next(filter(private, addresses()), '127.0.0.1')
    try:
        server = ThreadingHTTPServer((host, 4173), Site)
    except OSError as error:
        sys.exit('起動できませんでした。前の確認版が動いていれば終了してください。 ' + str(error))
    with server:
        url = f'http://{host}:4173/'
        if host == '127.0.0.1':
            print('このパソコンだけで開けます。スマホで試すには自宅の Wi-Fi に接続して起動し直してください。')
        else:
            print('同じネットワークの端末から開けます。信頼できる Wi-Fi でのみ使ってください。')
        print(f'幽境　実機確認版　{url}　終了は Control + C', flush=True)
        if '--open' in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
