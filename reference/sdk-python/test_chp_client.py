import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from chp_client import ChpClient


class CaptureHandler(BaseHTTPRequestHandler):
    calls = []

    def do_GET(self):
        self._capture(None)

    def do_POST(self):
        length = int(self.headers.get("content-length", "0"))
        payload = json.loads(self.rfile.read(length) or b"{}")
        self._capture(payload)

    def _capture(self, payload):
        self.__class__.calls.append(
            {
                "method": self.command,
                "path": self.path,
                "content_type": self.headers.get("content-type"),
                "payload": payload,
            }
        )
        response = {"data": {"path": self.path, "payload": payload}, "meta": {}}
        encoded = json.dumps(response).encode("utf-8")
        self.send_response(200)
        self.send_header("content-type", "application/chp+json;version=1.0")
        self.send_header("content-length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def log_message(self, format, *args):
        return


class ChpClientTest(unittest.TestCase):
    def setUp(self):
        CaptureHandler.calls = []
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), CaptureHandler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        host, port = self.server.server_address
        self.client = ChpClient(f"http://{host}:{port}")

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)

    def test_client_sends_chp_envelopes_to_core_endpoints(self):
        self.client.create({"context_id": "ctx_py"}, {"agent": "agent:py"})
        self.client.get("ctx_py")
        self.client.append("ctx_py", {"operation": "append_claims"})
        self.client.verify("ctx_py")
        self.client.replay("ctx_py")
        self.client.resolve_raw({"context_id": "ctx_py", "raw_ref_ids": ["raw_py_1"]})

        self.assertEqual(
            [
                ("POST", "/contexts"),
                ("GET", "/contexts/ctx_py"),
                ("POST", "/contexts/ctx_py/nodes"),
                ("POST", "/verify"),
                ("POST", "/contexts/ctx_py/replay"),
                ("POST", "/raw/resolve"),
            ],
            [(call["method"], call["path"]) for call in CaptureHandler.calls],
        )
        self.assertEqual(
            {
                "data": {
                    "package": {"context_id": "ctx_py"},
                    "created_by": {"agent": "agent:py"},
                }
            },
            CaptureHandler.calls[0]["payload"],
        )
        self.assertEqual(
            "application/chp+json;version=1.0",
            CaptureHandler.calls[0]["content_type"],
        )


if __name__ == "__main__":
    unittest.main()
