#!/usr/bin/env python3
"""Prints the fields of Stalwart management objects from the release schema (schema.json)."""
import json
import sys


def describe(schema: dict, name: str) -> None:
    obj = schema["objects"].get(name, {})
    print(f"== {name}: {obj.get('description', '')}")
    sch = schema["schemas"].get(name, {})
    if sch.get("type") == "multiple":
        print("  variants:", json.dumps(sch)[:400])
    fields = schema["fields"].get(sch.get("schemaName", name), {}).get("properties", {})
    for field, spec in fields.items():
        typ = spec.get("type", {})
        print(f"  {field}: {json.dumps(typ)[:160]} — {spec.get('description', '')[:140]}")


if __name__ == "__main__":
    path, *names = sys.argv[1:]
    with open(path, encoding="utf-8") as handle:
        data = json.load(handle)
    for item in names:
        describe(data, item)
