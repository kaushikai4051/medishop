import json, os, sys

raw = r'{"tool_name":"Write","tool_input":{"file_path":"F:\\Tech2025\\Claude-AI\\projects\\medical-inventory\\backend\\controllers\\invoiceController.js"}}'
print("raw JSON:", raw)
event = json.loads(raw)
fp = event['tool_input']['file_path']
print("parsed path:", fp)
print("isfile:", os.path.isfile(fp))

# Also test should_skip
from pathlib import Path
suffix = Path(fp).suffix.lower()
print("suffix:", suffix)
normed = fp.replace("\\", "/").lower()
print("normed:", normed)
