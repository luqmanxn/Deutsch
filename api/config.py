"""GET /api/config on Vercel.

Vercel turns every .py file in /api into a function, so the payload is built by
the same code the local server uses: which keys exist, never their values.
"""

import os
import sys

# The function runs from /var/task with api/ as its own directory; both are put
# on the path so `server` imports whether it sits beside this file or above it.
HERE = os.path.dirname(os.path.abspath(__file__))
for folder in (HERE, os.path.dirname(HERE)):
    if folder not in sys.path:
        sys.path.insert(0, folder)

import server as magazine  # noqa: E402 - the path above has to come first


class handler(magazine.ApiHandler):
    def do_GET(self):
        self.send_json(*magazine.config_payload())
