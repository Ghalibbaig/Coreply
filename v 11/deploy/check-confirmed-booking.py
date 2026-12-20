import json
import urllib.parse
import urllib.request

values = {}
with open("/var/www/coreply/server/.env", "r", encoding="utf-8") as handle:
    for line in handle:
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip("\"").strip("'")

url = values["SUPABASE_URL"]
key = values.get("SUPABASE_SERVICE_KEY") or values.get("SUPABASE_ANON_KEY")

def rest(path, query):
    req = urllib.request.Request(
        f"{url}/rest/v1/{path}?{urllib.parse.urlencode(query)}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=15) as response:
        return json.loads(response.read().decode("utf-8"))

appointment_id = "APT-4C3F8CB2"
booking = rest("calendar_events", {
    "appointment_id": f"eq.{appointment_id}",
    "select": "id,workspace_id,agent_id,conversation_id,title,event_date,event_time,customer_name,customer_phone,location,appointment_id",
})
print(f"local_booking={bool(booking)}")
for row in booking:
    print(f"booking_workspace={row.get('workspace_id')}")
    print(f"booking_conversation={row.get('conversation_id')}")
    print(f"booking_title={row.get('title')}")
    print(f"booking_datetime={row.get('event_date')} {row.get('event_time')}")

if booking:
    workspace = booking[0].get("workspace_id")
    conversation = booking[0].get("conversation_id")
    if conversation:
        conv = rest("inbox_conversations", {
            "id": f"eq.{conversation}",
            "select": "id,contact_name,phone,email,channel,last_message_preview,updated_at",
        })
        print(f"conversation_row={bool(conv)}")
        if conv:
            print(f"conversation_phone={conv[0].get('phone')}")
            print(f"conversation_preview={conv[0].get('last_message_preview')}")
