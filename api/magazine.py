"""GET and POST /api/magazine on Vercel.

GET  ?topic=philosophie   today's cached edition, or piece: null. No model call.
POST {"topic": "...", "force": false}   writes today's edition once.

A function instance keeps its own memory cache and a writable /tmp, so a cold
instance may write a desk again; nothing else changes.
"""

import json
import os
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
for folder in (HERE, os.path.dirname(HERE)):
    if folder not in sys.path:
        sys.path.insert(0, folder)

import server as magazine  # noqa: E402 - the path above has to come first


class handler(magazine.ApiHandler):
    def do_GET(self):
        query = urllib.parse.urlsplit(self.path).query
        topic = (urllib.parse.parse_qs(query).get("topic") or [""])[0]
        self.send_json(*magazine.read_payload(topic))

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(length).decode("utf-8", "replace") or "{}")
        except Exception:  # noqa: BLE001
            self.send_json({"error": "Ungültige Anfrage.", "code": "bad-request"}, 400)
            return

        topic = str(body.get("topic") or "")
        self.send_json(*magazine.write_payload(topic, bool(body.get("force"))))
