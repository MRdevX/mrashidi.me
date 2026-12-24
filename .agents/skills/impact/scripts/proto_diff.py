"""Parse .proto files and diff two parses: removed, renamed, renumbered and retyped rpcs, messages, enums and fields.

Used by contract-check.py, which reads the files and searches consumers for the needles each finding carries.
"""
import re

def variants(name):
    words = re.findall(r"[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+", name) or [name]
    low = [w.lower() for w in words]
    return {name, "_".join(low), low[0] + "".join(w.capitalize() for w in low[1:])}

def statements(text):
    text = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group()), text, flags=re.S)
    buf, start, line = "", 1, 1
    for ch in re.sub(r"//[^\n]*", "", text):
        if ch in "{};":
            yield buf.strip(), ch, start
            buf = ""
        else:
            if not buf.strip() and not ch.isspace():
                start = line
            buf += ch
        line += ch == "\n"

# Keyed by full name (package, enclosing message or service) so two packages' `Get` or `Order` do not collide.
def parse_proto(path, text, rpcs, types):
    scope = [p for p in "".join(re.findall(r"^\s*package\s+([\w.]+)\s*;", text, re.M)[:1]).split(".") if p]
    stack = []
    for stmt, end, line in statements(text):
        if end == "}":
            stack and stack.pop()[0] and scope.pop()
            continue
        r = re.match(r"rpc\s+(\w+)\s*\(\s*(?:stream\s+)?([\w.]+)\s*\)\s*returns\s*\(\s*(?:stream\s+)?([\w.]+)", stmt)
        if r:
            rpcs[".".join(scope + [r.group(1)])] = (r.group(2).split(".")[-1], r.group(3).split(".")[-1], path, line)
        if end == "{":
            m = re.match(r"(message|enum|service)\s+(\w+)", stmt)
            m and scope.append(m.group(2))
            owner = ".".join(scope) if m and m.group(1) != "service" else stack[-1][1] if stack and stmt.startswith("oneof") else None
            if m and owner:
                types[owner] = {"kind": m.group(1), "at": (path, line), "fields": {}}
            stack.append((bool(m), owner))
            continue
        owner = stack[-1][1] if stack else None
        if owner is None or stmt.startswith(("option", "reserved", "extensions")):
            continue
        f = re.match(r"(required\s+|optional\s+|repeated\s+)?(map\s*<[^>]+>|[\w.]+)\s+(\w+)\s*=\s*(-?\d+)", stmt)
        e = re.match(r"(\w+)\s*=\s*(-?\d+)", stmt)
        if f:
            label = (f.group(1) or "").strip()
            kind = ("repeated " if label == "repeated" else "") + re.sub(r"\s+", "", f.group(2))
            types[owner]["fields"][f.group(3)] = (f.group(4), kind, line, label == "required")
        elif e:
            types[owner]["fields"][e.group(1)] = (e.group(2), "enum value", line, False)

short = lambda name: name.split(".")[-1]

def reach(names, types):
    by_short = {}
    for key in types:
        by_short.setdefault(short(key), []).append(key)
    seen, todo = set(), list(names)
    while todo:
        for key in set(by_short.get(short(todo.pop()), [])) - seen:
            seen.add(key)
            todo += [part for _, kind, _, _ in types[key]["fields"].values() for part in re.split(r"[<>,\s]+", kind)]
    return seen

def diff_proto(old, new, found):
    (old_rpcs, old_types), (new_rpcs, new_types) = old, new
    callers = lambda t: {v for n, r in old_rpcs.items() if t in reach(r[:2], old_types) for v in variants(short(n))} | {short(t)}
    for name, (req, res, path, line) in sorted(old_rpcs.items()):
        if name not in new_rpcs:
            found.append((path, line, f"rpc `{short(name)}` removed", variants(short(name))))
        elif new_rpcs[name][:2] != (req, res):
            found.append((path, line, f"rpc `{short(name)}` ({req}) -> ({res}) is now ({new_rpcs[name][0]}) -> ({new_rpcs[name][1]})", variants(short(name))))
    for name in sorted(set(new_rpcs) - set(old_rpcs)):
        found.append((new_rpcs[name][2], new_rpcs[name][3], f"rpc `{short(name)}` added", None))
    for t, spec in sorted(old_types.items()):
        path = spec["at"][0]
        if t not in new_types:
            found.append((path, spec["at"][1], f"{spec['kind']} `{short(t)}` removed", callers(t)))
            continue
        fields = new_types[t]["fields"]
        by_number = {v[0]: k for k, v in fields.items()}
        for f, (number, kind, line, _) in sorted(spec["fields"].items()):
            if f not in fields:
                change = f"renamed to `{by_number[number]}`" if number in by_number else "removed"
            elif fields[f][0] != number:
                change = f"number {number} is now {fields[f][0]}"
            elif fields[f][1] != kind:
                change = f"type `{kind}` is now `{fields[f][1]}`"
            else:
                continue
            found.append((path, line, f"`{short(t)}.{f}` = {number}: {change}", callers(t)))
        old_numbers = {v[0] for v in spec["fields"].values()}
        for f, (number, kind, line, required) in sorted(fields.items()):
            if f not in spec["fields"] and number not in old_numbers:
                found.append((new_types[t]["at"][0], line, f"`{short(t)}.{f}` = {number} added" + (" as required" if required else ""), callers(t) if required else None))
    for t in sorted(set(new_types) - set(old_types)):
        found.append((*new_types[t]["at"], f"{new_types[t]['kind']} `{short(t)}` added", None))
