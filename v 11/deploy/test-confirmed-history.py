import json
import urllib.request
import urllib.error

def post(payload):
    req = urllib.request.Request(
        "https://api.coreply.my/api/public/conversation/history",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            return response.status, json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode("utf-8"))

status, data = post({
    "workspace_id": "a7697107-e378-4b24-bc3b-6cb8bda12d94",
    "phone": "60149604516",
})
print(f"history_status={status}")
print(f"conversation_count={len(data.get('conversations') or [])}")
print(f"booking_count={len(data.get('bookings') or [])}")
