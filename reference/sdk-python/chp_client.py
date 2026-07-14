import json
from urllib import error, request
from urllib.parse import quote


MEDIA_TYPE = "application/chp+json;version=1.0"


class ChpError(Exception):
    def __init__(self, message, status=None, code=None, details=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.details = details or {}


class ChpClient:
    def __init__(self, base_url):
        if not base_url:
            raise ValueError("base_url is required")
        self.base_url = base_url.rstrip("/")

    def create(self, context_package, created_by):
        return self._request(
            "POST",
            "/contexts",
            {"package": context_package, "created_by": created_by},
        )

    def get(self, context_id):
        return self._request("GET", f"/contexts/{quote(context_id, safe='')}")

    def append(self, context_id, node):
        return self._request(
            "POST",
            f"/contexts/{quote(context_id, safe='')}/nodes",
            node,
        )

    def verify(self, context_id):
        return self._request("POST", "/verify", {"context_id": context_id})

    def replay(self, context_id, options=None):
        return self._request(
            "POST",
            f"/contexts/{quote(context_id, safe='')}/replay",
            options or {},
        )

    def resolve_raw(self, resolve_request):
        return self._request("POST", "/raw/resolve", resolve_request)

    def _request(self, method, path, data=None):
        body = None
        if data is not None:
            body = json.dumps({"data": data}).encode("utf-8")

        http_request = request.Request(
            f"{self.base_url}{path}",
            data=body,
            method=method,
            headers={"content-type": MEDIA_TYPE, "accept": MEDIA_TYPE},
        )

        try:
            with request.urlopen(http_request) as response:
                envelope = json.loads(response.read() or b"{}")
        except error.HTTPError as exc:
            envelope = json.loads(exc.read() or b"{}")
            error_body = envelope.get("error", {})
            raise ChpError(
                error_body.get("message", f"CHP request failed with {exc.code}"),
                status=exc.code,
                code=error_body.get("code"),
                details=error_body.get("details", {}),
            ) from exc

        return envelope.get("data")
