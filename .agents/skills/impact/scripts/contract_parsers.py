"""Parse the non-proto contract files (routes, shapes, exports, JSON and YAML keys) and diff two versions of one.

Used by contract-check.py. Each parser returns {name: (line, detail)}; diff_file appends
(path, line, change, needles) findings, where needles is None for an additive change.
"""
import json
import re

REQUEST = re.compile(r"(Request|Input|Body|Params|Query|Payload|Command|Dto|DTO)$")
VERBS = "get|post|put|patch|delete|head|options|all"


def distinct(name):
    return len(name) >= 6 or bool(re.search(r"[a-z][A-Z]|_", name))

def yaml_keys(text):
    keys, stack = {}, []
    for number, raw in enumerate(text.splitlines(), 1):
        m = re.match(r"^(\s*(?:-\s+)?)(?:(['\"]?)([^\s'\"#:][^'\"#:]*)\2\s*:(?:\s|$)|(-\s+)['\"]?([^'\"#]+?)['\"]?\s*$)", raw)
        if not m:
            continue
        indent = len(m.group(1)) + (0 if m.group(3) else len(m.group(4) or ""))
        while stack and stack[-1][0] >= indent:
            stack.pop()
        parent = ".".join(k for _, k in stack)
        if m.group(3):
            stack.append((indent, m.group(3)))
            keys[(parent + "." if parent else "") + m.group(3)] = (number, "")
        elif stack and stack[-1][1] == "required":
            keys[f"{parent}[{m.group(5).strip()}]"] = (number, "")
    return keys

def json_keys(text):
    keys, lines = {}, text.splitlines()
    def walk(node, path):
        if isinstance(node, dict):
            for k, v in node.items():
                here = f"{path}.{k}" if path else k
                keys[here] = (next((i for i, l in enumerate(lines, 1) if f'"{k}"' in l), 1), "")
                walk(v, here)
        elif isinstance(node, list):
            for item in node:
                if path.endswith("required") and isinstance(item, str):
                    keys[f"{path}[{item}]"] = (next((i for i, l in enumerate(lines, 1) if f'"{item}"' in l), 1), "")
                walk(item, path)
    try:
        walk(json.loads(text), "")
    except ValueError:
        pass
    return keys

def routes(path, text, keys):
    found = {}
    for key, (line, _) in keys.items():  # OpenAPI: paths./orders/{id}.get
        m = re.match(rf"paths\.(/[^.]*)\.({VERBS})$", key)
        if m:
            found[f"{m.group(2).upper()} {m.group(1)}"] = (line, m.group(1))
    if path.endswith((".json", ".yaml", ".yml")):
        return found
    prefix, version = "", ""
    for number, raw in enumerate(text.splitlines(), 1):
        c = re.search(r"@Controller\(\s*(.*)", raw)
        if c:
            prefix = (re.search(r"(?:path:\s*)?['\"`]([^'\"`]*)['\"`]", c.group(1)) or [0, ""])[1]
            version = (re.search(r"version:\s*['\"`]([^'\"`]+)", c.group(1)) or [0, ""])[1]
        v = re.search(r"@Version\(\s*['\"`]([^'\"`]+)", raw)
        d = re.search(rf"@({VERBS})\(\s*(?:['\"`]([^'\"`]*)['\"`])?", raw, re.I)
        call = re.search(rf"(?:\.|^\s*)({VERBS})\s*\(?\s*['\"`](/?[^'\"`\s]*)['\"`]", raw)
        if d and re.match(r"\s*@", raw):
            use = v.group(1) if v else version
            full = "/" + "/".join(p.strip("/") for p in (f"v{use}" if use else "", prefix, d.group(2) or "") if p.strip("/"))
            found[f"{d.group(1).upper()} {full}"] = (number, full)
        elif call and "/" in call.group(2):
            found[f"{call.group(1).upper()} {call.group(2)}"] = (number, call.group(2))
        g = re.search(r"setGlobalPrefix\(\s*['\"`]([^'\"`]+)", raw)
        if g:
            found[f"PREFIX /{g.group(1).strip('/')}"] = (number, "/" + g.group(1).strip("/"))
    return found

def shapes(text):
    found, owner, depth = {}, None, 0
    for number, raw in enumerate(text.splitlines(), 1):
        m = re.match(r"\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?(?:class|interface|type)\s+(\w+)[^;]*\{\s*$", raw)
        if m and depth == 0:
            owner = m.group(1)
        elif owner and depth == 1:
            f = re.match(r"\s*(?:(?:public|readonly|declare|static)\s+)*([A-Za-z_]\w*)([?!]?)\s*:\s*([^=;]+)", raw)
            if f and not re.match(r"\s*(private|protected|#)", raw):
                found[f"{owner}.{f.group(1)}"] = (number, ("optional " if f.group(2) == "?" else "") + f.group(3).strip().rstrip(","))
        depth += raw.count("{") - raw.count("}")
        if depth <= 0:
            owner, depth = None, 0
    return found

def exports(path, text):
    found = {}
    patterns = [r"^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum)\s+(\w+)",
                r"^(?:module\.)?exports\.(\w+)\s*="]
    if path.endswith(".py"):
        patterns = [r"^(?:async\s+)?(?:def|class)\s+([A-Za-z]\w*)"]
    if path.endswith(".go"):
        patterns = [r"^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)", r"^type\s+([A-Z]\w*)"]
    for number, raw in enumerate(text.splitlines(), 1):
        for pattern in patterns:
            m = re.match(pattern, raw)
            if m:
                found[m.group(1)] = (number, "")
        for group in re.findall(r"^export\s+(?:type\s+)?\{([^}]*)\}", raw):
            for item in group.split(","):
                if item.strip():
                    found[item.split(" as ")[-1].strip()] = (number, "")
    return found

def diff_file(path, old, new, found):
    structured = path.endswith((".json", ".yaml", ".yml"))
    keys = [(json_keys if path.endswith(".json") else yaml_keys)(t) if structured else {} for t in (old, new)]
    old_routes, new_routes = routes(path, old, keys[0]), routes(path, new, keys[1])
    for name, (line, full) in sorted(old_routes.items()):
        if name not in new_routes:
            fixed = "/".join(re.split(r"/[:{<]", full)[0].strip("/").split("/"))
            found.append((path, line, f"route `{name}` removed or changed", {fixed} if len(fixed) >= 4 else set()))
    for name in sorted(set(new_routes) - set(old_routes)):
        found.append((path, new_routes[name][0], f"route `{name}` added", None))
    if structured:
        for key, (line, _) in sorted(keys[0].items()):
            last = re.split(r"[.\[]", key.rstrip("]"))[-1]
            if key not in keys[1] and not (old_routes and key.startswith("paths.")) and "[" not in key:
                found.append((path, line, f"key `{key}` removed", {last} if distinct(last) else set()))
        for key, (line, _) in sorted(keys[1].items()):
            if key not in keys[0] and "[" in key:
                found.append((path, line, f"`{key}` is now required", {key[key.index("[") + 1:-1]}))
        return
    old_shapes, new_shapes = shapes(old), shapes(new)
    for name, (line, kind) in sorted(old_shapes.items()):
        owner, field = name.split(".")
        needles = {owner} | ({field} if distinct(field) else set())
        if name not in new_shapes:
            found.append((path, line, f"field `{name}` removed", needles))
        elif new_shapes[name][1] != kind:
            found.append((path, line, f"field `{name}`: `{kind}` is now `{new_shapes[name][1]}`", needles))
    for name, (line, kind) in sorted(new_shapes.items()):
        owner = name.split(".")[0]
        if name not in old_shapes and any(k.startswith(owner + ".") for k in old_shapes):
            required = REQUEST.search(owner) and not kind.startswith("optional ")
            found.append((path, line, f"field `{name}` added" + (" as a required request field" if required else ""), {owner} if required else None))
    old_exports, new_exports = exports(path, old), exports(path, new)
    for name, (line, _) in sorted(old_exports.items()):
        if name not in new_exports:
            found.append((path, line, f"exported `{name}` removed", {name} if len(name) >= 4 else set()))
