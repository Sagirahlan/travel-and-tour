#!/usr/bin/env python3
"""Generate complete Bruno API v2 collection from the Postman pack."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
POSTMAN = ROOT.parent / "postman" / "NABRoll-API-v2.postman_collection.json"
OUT = ROOT


def slug_folder(name: str) -> str:
    # Keep readable folder names close to Postman
    name = name.strip()
    name = re.sub(r'[<>:"/\\|?*]', "-", name)
    return name


def bru_escape_block(text: str) -> str:
    # Bruno blocks use braces; keep body as-is inside body:json { ... }
    return text.rstrip() + "\n"


def url_from_postman(url) -> tuple[str, list[tuple[str, str]]]:
    params: list[tuple[str, str]] = []
    if isinstance(url, str):
        # Replace {{base_url}}/api/v2/... style
        u = url.replace("{{base_url}}", "{{base_url}}")
        return u, params
    raw = url.get("raw")
    if raw:
        # Prefer building from path for consistency
        path_parts = url.get("path") or []
        path = "/".join(str(p) for p in path_parts)
        full = "{{base_url}}/" + path if path else raw
        full = full.replace("{{base_url}}//", "{{base_url}}/")
    else:
        path_parts = url.get("path") or []
        path = "/".join(str(p) for p in path_parts)
        full = "{{base_url}}/" + path
    for q in url.get("query") or []:
        if q.get("disabled"):
            continue
        params.append((str(q.get("key") or ""), str(q.get("value") or "")))
    return full, params


def body_raw(req: dict) -> str | None:
    body = req.get("body") or {}
    mode = body.get("mode")
    if mode == "raw":
        return body.get("raw") or ""
    return None


def headers_from(req: dict) -> list[tuple[str, str]]:
    out = []
    for h in req.get("header") or []:
        if h.get("disabled"):
            continue
        k = h.get("key") or ""
        v = h.get("value") or ""
        if not k:
            continue
        # Collection-level bearer covers Authorization; skip empty Auth
        if k.lower() == "authorization" and "{{access_token}}" in v:
            continue
        out.append((k, v))
    return out


def auth_none(req: dict) -> bool:
    auth = req.get("auth") or {}
    if auth.get("type") == "noauth":
        return True
    # Auth mint endpoints
    url = req.get("url")
    path = ""
    if isinstance(url, str):
        path = url
    elif isinstance(url, dict):
        path = "/".join(url.get("path") or [])
        if not path and url.get("raw"):
            path = url["raw"]
    return bool(re.search(r"/auth/(m2m|login|app-login)\b", path))


def post_response_script(name: str, path: str) -> str | None:
    """Capture common IDs into env after success."""
    scripts = []
    # Generic token capture for auth
    if re.search(r"auth/(m2m|login|app-login|tfa-verify|refresh|revalidate)", path):
        scripts.append(
            """try {
  const j = res.getBody();
  const data = typeof j === 'string' ? JSON.parse(j) : j;
  const d = data && data.data;
  if (d && d.access_token) {
    bru.setEnvVar("access_token", d.access_token);
  }
  if (d && d.user_id != null) bru.setEnvVar("user_id", String(d.user_id));
  if (d && d.org_id != null) bru.setEnvVar("org_id", String(d.org_id));
  if (d && d.org_code) bru.setEnvVar("org_code", d.org_code);
  if (d && d.user_api_key) bru.setEnvVar("user_api_key", d.user_api_key);
  if (d && d.expires_in != null) {
    bru.setEnvVar("expires_at", String(Date.now() + (Number(d.expires_in) * 1000)));
  }
} catch (e) {}"""
        )
    # Resource id capture
    captures = []
    if "bank-accounts" in path and "GET" in name.upper() or "bank-accounts" in path:
        captures.append(
            """if (Array.isArray(d.items) && d.items[0] && d.items[0].id != null) {
    bru.setEnvVar("bank_account_id", String(d.items[0].id));
  }
  if (d.id != null && String(res.getStatus()).startsWith("2") && req.getUrl().includes("bank-accounts") && req.getMethod() === "POST") {
    bru.setEnvVar("bank_account_id", String(d.id));
  }"""
        )
    # Better: path-based
    path_scripts = []
    if "/payments/schedules" in path:
        path_scripts.append(
            """if (d.batchId != null) bru.setEnvVar("batch_id", String(d.batchId));
  if (d.id != null && !d.batchId) bru.setEnvVar("batch_id", String(d.id));
  if (Array.isArray(d.items) && d.items[0]) {
    const it = d.items[0];
    if (it.batchId != null) bru.setEnvVar("batch_id", String(it.batchId));
    else if (it.id != null) bru.setEnvVar("batch_id", String(it.id));
  }"""
        )
    if "/payments/bank-accounts" in path:
        path_scripts.append(
            """if (d.id != null) bru.setEnvVar("bank_account_id", String(d.id));
  if (Array.isArray(d.items) && d.items[0] && d.items[0].id != null) {
    bru.setEnvVar("bank_account_id", String(d.items[0].id));
  }"""
        )
    if "/payments/disbursements" in path:
        path_scripts.append(
            """if (d.id != null) bru.setEnvVar("disbursement_id", String(d.id));
  if (Array.isArray(d.items) && d.items[0] && d.items[0].id != null) {
    bru.setEnvVar("disbursement_id", String(d.items[0].id));
  }"""
        )
    if "/wallets/history" in path:
        path_scripts.append(
            """if (Array.isArray(d.items) && d.items[0] && d.items[0].id != null) {
    bru.setEnvVar("history_id", String(d.items[0].id));
  }
  if (d.id != null) bru.setEnvVar("history_id", String(d.id));"""
        )

    if path_scripts:
        body = (
            """try {
  const j = res.getBody();
  const data = typeof j === 'string' ? JSON.parse(j) : j;
  const d = (data && data.data) ? data.data : data;
"""
            + "\n".join(path_scripts)
            + "\n} catch (e) {}"
        )
        scripts.append(body)

    if not scripts:
        return None
    return "\n\n".join(scripts)


def write_folder_bru(folder: Path, name: str, seq: int | None = None):
    folder.mkdir(parents=True, exist_ok=True)
    meta = f"meta {{\n  name: {name}\n"
    if seq is not None:
        meta += f"  seq: {seq}\n"
    meta += "}\n"
    (folder / "folder.bru").write_text(meta + "\n", encoding="utf-8")


def render_request(
    name: str,
    seq: int,
    method: str,
    url: str,
    params: list[tuple[str, str]],
    headers: list[tuple[str, str]],
    raw_body: str | None,
    no_auth: bool,
    docs: str,
    script: str | None,
) -> str:
    method_l = method.lower()
    lines = [
        "meta {",
        f"  name: {name}",
        "  type: http",
        f"  seq: {seq}",
        "}",
        "",
        f"{method_l} {{",
        f"  url: {url}",
    ]
    if raw_body is not None and method.upper() in ("POST", "PUT", "PATCH"):
        lines.append("  body: json")
    else:
        lines.append("  body: none")
    if no_auth:
        lines.append("  auth: none")
    lines.append("}")
    lines.append("")

    # headers
    hdrs = list(headers)
    has_ct = any(h[0].lower() == "content-type" for h in hdrs)
    has_ac = any(h[0].lower() == "accept" for h in hdrs)
    if raw_body is not None and not has_ct:
        hdrs.insert(0, ("Content-Type", "application/json"))
    if not has_ac:
        hdrs.insert(0, ("Accept", "application/json"))
    if hdrs:
        lines.append("headers {")
        for k, v in hdrs:
            lines.append(f"  {k}: {v}")
        lines.append("}")
        lines.append("")

    if params:
        lines.append("params:query {")
        for k, v in params:
            lines.append(f"  {k}: {v}")
        lines.append("}")
        lines.append("")

    if raw_body is not None and method.upper() in ("POST", "PUT", "PATCH", "DELETE"):
        # Ensure body is valid-looking JSON block
        body = raw_body.strip()
        if not body:
            body = "{}"
        lines.append("body:json {")
        for bl in body.splitlines():
            lines.append(f"  {bl}" if bl.strip() else "")
        lines.append("}")
        lines.append("")

    if script:
        lines.append("script:post-response {")
        for bl in script.splitlines():
            lines.append(f"  {bl}" if bl.strip() else "")
        lines.append("}")
        lines.append("")

    if docs:
        lines.append("docs {")
        for bl in docs.strip().splitlines():
            lines.append(f"  {bl}")
        lines.append("}")
        lines.append("")

    return "\n".join(lines)


def safe_filename(name: str) -> str:
    name = re.sub(r'[<>:"/\\|?*]', "-", name)
    name = re.sub(r"\s+", " ", name).strip()
    return name


def convert_items(items: list, dest: Path, folder_seq_start: int = 1):
    """Recursively convert Postman items into Bruno folders/requests."""
    req_seq = 1
    folder_seq = folder_seq_start
    for item in items:
        name = item.get("name") or "unnamed"
        if "item" in item:
            # Nested folder
            folder_name = slug_folder(name)
            # Map Postman top folders to numbered Bruno folders when possible
            sub = dest / folder_name
            write_folder_bru(sub, name, folder_seq)
            folder_seq += 1
            convert_items(item["item"], sub, 1)
        else:
            req = item.get("request") or {}
            method = (req.get("method") or "GET").upper()
            url, params = url_from_postman(req.get("url"))
            # Normalize path vars like :id already as {{var}} in postman often
            headers = headers_from(req)
            raw = body_raw(req)
            no_auth = auth_none(req)
            docs = item.get("description") or req.get("description") or ""
            if isinstance(docs, dict):
                docs = docs.get("content") or ""
            script = post_response_script(name, url)
            # Skip regenerating existing Auth requests that are hand-tuned? We overwrite for completeness.
            content = render_request(
                name=name,
                seq=req_seq,
                method=method,
                url=url,
                params=params,
                headers=headers,
                raw_body=raw,
                no_auth=no_auth,
                docs=str(docs),
                script=script,
            )
            fname = safe_filename(name) + ".bru"
            (dest / fname).write_text(content, encoding="utf-8")
            req_seq += 1


def main():
    data = json.loads(POSTMAN.read_text(encoding="utf-8"))
    items = data.get("item") or []

    # Wipe generated non-env folders except keep script itself and README regeneration
    preserve = {"environments", "_gen_from_postman.py", "bruno.json", "collection.bru", "README.md"}

    # Remove old request folders (00-Auth etc.) so we regenerate cleanly
    for child in list(OUT.iterdir()):
        if child.name in preserve or child.name.startswith("."):
            continue
        if child.is_dir():
            for p in sorted(child.rglob("*"), reverse=True):
                if p.is_file():
                    p.unlink()
                elif p.is_dir():
                    p.rmdir()
            child.rmdir()

    convert_items(items, OUT)

    # Expand environment vars
    env = OUT / "environments" / "local.bru"
    env.parent.mkdir(exist_ok=True)
    env.write_text(
        """vars {
  base_url: http://localhost/st_apps/nab
  org_code: 
  api_key: 
  api_secret: 
  username: 
  pwd: 
  tfa_code: 
  access_token: 
  expires_at: 0
  user_api_key: 
  org_id: 
  user_id: 
  batch_id: 
  bank_account_id: 
  disbursement_id: 
  history_id: 
  bank_code: 044
  acct_no: 0123456789
  meter_no: 
  smartcard_no: 
  phone: 08012345678
  amount: 100
  nin: 
  bvn: 
  tin: 
}
""",
        encoding="utf-8",
    )

    # collection.bru
    (OUT / "collection.bru").write_text(
        """meta {
  name: NABRoll API v2
}

docs {
  # NABRoll Unified API v2 — complete Bruno pack

  Generated from `docs/api-v2/postman/NABRoll-API-v2.postman_collection.json`.

  ## Auth first
  1. Fill `environments/local.bru`
  2. Run **00 - Auth → 02b. App login** (SPA) or **02. User login** / **01. M2M login**
  3. Scripts write `access_token` (and ids) into the active environment
  4. For TFA-gated calls, set `tfa_code` and run **03. TFA verify**

  ## Folders
  - **00 - Auth** — m2m / login / app-login / tfa / refresh / me / logout
  - **01 - Payments** — bank accounts, schedules, disbursements (+ balance)
  - **02 - VAS** — electricity / airtime / data / cable / history
  - **03 - Verify** — account-name, NIN, BVN, TIN
  - **04 - Wallets** — balance, ledger ops, transfer, reverse
  - **05 - Collections** — list / initiate / verify
  - **06 - Negative & security tests**

  See `docs/api-v2/README.md` for normative docs.
}

headers {
  Accept: application/json
}

auth {
  mode: bearer
  bearer {
    token: {{access_token}}
  }
}
""",
        encoding="utf-8",
    )

    (OUT / "bruno.json").write_text(
        json.dumps(
            {
                "version": "1",
                "name": "NABRoll API v2",
                "type": "collection",
                "ignore": ["node_modules", ".git", "_gen_from_postman.py", "*.pyc", "__pycache__"],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    (OUT / "README.md").write_text(
        """# NABRoll API v2 — Bruno collection

Open **this folder** in [Bruno](https://www.usebruno.com/) (*Open Collection*).

Complete request pack mirrored from [`../postman/`](../postman/).

## Quick start

1. Select environment **local** (or duplicate `environments/local.bru`).
2. Set `base_url`, then either:
   - **SPA/mobile:** `org_code`, `username`, `pwd` → **00 - Auth → 02b. App login**
   - **Integrator:** `api_key`, `api_secret`, `username`, `pwd` → **02. User login**
   - **M2M:** `api_key`, `api_secret` → **01. M2M login**
3. Login scripts write `access_token` (and resource ids) into the active environment.
4. For TFA-gated calls, set `tfa_code` and run **03. TFA verify** (or send `X-TFA-Code`).

## Folder map

| Folder | Coverage |
|--------|----------|
| `00 - Auth` | m2m, user login, app-login, TFA, revalidate, refresh, me, logout |
| `01 - Payments` | bank accounts (incl. balance), schedules, disbursements |
| `02 - VAS` | electricity, airtime, data, cable, history |
| `03 - Verify` | account-name, NIN, BVN, TIN |
| `04 - Wallets` | balance, history, credit/debit/charge/hold/release, transfer, reverse |
| `05 - Collections` | list, summary, read, initiate, verify |
| `06 - Negative & security tests` | 401/403 / idempotency smoke cases |

## Regenerate from Postman

```bash
python docs/api-v2/bruno/_gen_from_postman.py
```

Normative API docs: [`../README.md`](../README.md).
""",
        encoding="utf-8",
    )

    # Count generated
    bru_files = [p for p in OUT.rglob("*.bru") if p.name != "folder.bru"]
    print(f"Generated {len(bru_files)} request/env .bru files under {OUT}")


if __name__ == "__main__":
    main()
