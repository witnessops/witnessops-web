#!/usr/bin/env python3
"""Package an admitted Academy source plus its isolated production installation.

No install, service, database, credential or production operation runs here. npm
package-byte authenticity remains the admitted installer's boundary; this helper
checks the selected lockfile closure, unchanged source, bounded package layout,
and the exact bytes/links subsequently retained and extracted.
"""

import argparse
import importlib.util
import io
import json
import os
import posixpath
import re
import shutil
import stat
import subprocess
import tarfile
from pathlib import Path


_SPEC = importlib.util.spec_from_file_location(
    "academy_source_candidate", Path(__file__).with_name("release_candidate.py")
)
source = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(source)
static = source.static
ReleaseError = static.ReleaseError
REPO_ROOT = source.REPO_ROOT

APPS = ("apps/witnessops-academy", "apps/witnessops-academy-server", "apps/witnessops-academy-mcp")
SERVER = "apps/witnessops-academy-server/"
MIGRATIONS = (
    "001_academy_identity_and_drafts.sql", "002_academy_mcp_grants.sql",
    "003_academy_session_token_protection.sql", "004_academy_pilot_invitations.sql",
    "005_academy_business_connector_authorizations.sql", "006_academy_lesson_submissions.sql",
)
PREREQUISITES = (
    SERVER + "scripts/migrate.sh",
    *(SERVER + "migrations/" + name for name in MIGRATIONS),
    SERVER + "db/reconcile-academy-mcp.sql",
    SERVER + "db/reconcile-academy-mcp-business.sql",
    "deploy/academy/Caddyfile.academy",
)
FILES = frozenset({
    "runtime-candidate.json", "source-candidate.json", "academy-runtime.tar",
    "academy-runtime.manifest.json", "academy-prerequisites.tar",
    "academy-prerequisites.manifest.json",
})
MAX_FILES = 24000
MAX_FILE_BYTES = 32 * 1024 * 1024
MAX_TOTAL_BYTES = 384 * 1024 * 1024
MAX_ARCHIVE_BYTES = 416 * 1024 * 1024
MAX_JSON_BYTES = 8 * 1024 * 1024
MAX_PACKAGES = 1024
NPM_NAME = re.compile(r"(?:@[a-z0-9][a-z0-9._-]*/)?[a-z0-9][a-z0-9._-]*\Z")
VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.-]+)?\Z")
WORKFLOW = "witnessops/witnessops-web/.github/workflows/academy-release.yml@"


def fail(message):
    raise ReleaseError(message)


def exact_keys(value, keys, label):
    if not isinstance(value, dict) or set(value) != set(keys):
        fail("unexpected " + label + " fields")


def parse_json(data, label):
    if len(data) > MAX_JSON_BYTES:
        fail(label + " exceeds its size limit")
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=static.no_duplicate_keys)
    except (ValueError, UnicodeDecodeError) as error:
        raise ReleaseError("invalid " + label) from error


def safe_path(name):
    if (not isinstance(name, str) or not name or len(name.encode("utf-8")) > 512
            or "\\" in name or any(ord(c) < 33 or ord(c) > 126 for c in name)
            or any(p in ("", ".", "..") for p in name.split("/"))):
        fail("unsafe runtime path")
    return name


def link_target(name, target):
    if (not isinstance(target, str) or not target or target.startswith("/")
            or "\\" in target or len(target) > 512
            or any(ord(c) < 33 or ord(c) > 126 for c in target)):
        fail("unsafe runtime link")
    # pnpm emits leading parent steps followed by an ordinary relative path.
    # A parent step AFTER a normal segment is unsafe to normalize lexically:
    # that segment may itself be a link, changing filesystem '..' semantics.
    ordinary = False
    for component in target.split("/"):
        if component in ("", ".") or component == ".." and ordinary:
            fail("ambiguous runtime link traversal")
        if component != "..":
            ordinary = True
    joined = posixpath.normpath(posixpath.join(posixpath.dirname(name), target))
    if joined in (".", "..") or joined.startswith("../"):
        fail("runtime link escapes the bundle")
    return safe_path(joined)


def parents(name):
    parts = name.split("/")
    return {"/".join(parts[:i]) for i in range(1, len(parts))}


def file_entry(data, mode=0o644):
    return {"kind": "file", "mode": mode, "data": data}


def entry_record(name, entry):
    if entry["kind"] == "symlink":
        return {"path": name, "kind": "symlink", "target": entry["target"]}
    return {"path": name, "kind": "file", "mode": entry["mode"],
            "size": len(entry["data"]), "sha256": static.sha256(entry["data"])}


def validate_entries(entries):
    if not 0 < len(entries) <= MAX_FILES:
        fail("runtime entry count is invalid")
    directories = set()
    total = 0
    for name, entry in entries.items():
        safe_path(name)
        directories.update(parents(name))
        if entry.get("kind") == "file":
            exact_keys(entry, {"kind", "mode", "data"}, "runtime file")
            if (type(entry["mode"]) is not int or entry["mode"] not in (0o644, 0o755)
                    or not isinstance(entry["data"], bytes) or len(entry["data"]) > MAX_FILE_BYTES):
                fail("invalid runtime file")
            total += len(entry["data"])
        elif entry.get("kind") == "symlink":
            exact_keys(entry, {"kind", "target"}, "runtime link")
            link_target(name, entry["target"])
        else:
            fail("unsupported runtime entry")
    if total > MAX_TOTAL_BYTES or directories.intersection(entries):
        fail("runtime size or file/directory collision")

    def resolve(name):
        for _ in range(64):
            parts = name.split("/")
            for i in range(1, len(parts) + 1):
                prefix = "/".join(parts[:i])
                item = entries.get(prefix, {})
                if item.get("kind") == "symlink":
                    name = link_target(prefix, item["target"])
                    if parts[i:]:
                        name += "/" + "/".join(parts[i:])
                    break
            else:
                if name not in entries and name not in directories:
                    fail("runtime link has no packaged target")
                return name
        fail("runtime link cycle or excessive link depth")

    for name, entry in entries.items():
        if entry["kind"] == "symlink":
            resolve(name)
    return directories, resolve


def archive_entries(entries):
    validate_entries(entries)
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w", format=tarfile.PAX_FORMAT) as archive:
        for name, entry in sorted(entries.items()):
            item = tarfile.TarInfo(name)
            item.uid = item.gid = item.mtime = 0
            item.uname = item.gname = ""
            if entry["kind"] == "file":
                item.mode, item.size = entry["mode"], len(entry["data"])
                archive.addfile(item, io.BytesIO(entry["data"]))
            else:
                item.type, item.mode, item.linkname = tarfile.SYMTYPE, 0o777, entry["target"]
                archive.addfile(item)
    data = stream.getvalue()
    if len(data) > MAX_ARCHIVE_BYTES:
        fail("runtime archive exceeds its size limit")
    return data


def manifest_bytes(entries, archive, commit, kind):
    return source.canonical_json({
        "schema": "witnessops.academy." + kind + "-files.v1",
        "source_commit": commit, "archive_sha256": static.sha256(archive),
        "entries": [entry_record(name, entry) for name, entry in sorted(entries.items())],
    })


def read_archive(data, metadata, commit, kind):
    manifest = parse_json(metadata, "runtime file manifest")
    exact_keys(manifest, {"schema", "source_commit", "archive_sha256", "entries"}, "file manifest")
    if (manifest["schema"] != "witnessops.academy." + kind + "-files.v1"
            or manifest["source_commit"] != commit or len(data) > MAX_ARCHIVE_BYTES
            or manifest["archive_sha256"] != static.sha256(data)
            or not isinstance(manifest["entries"], list)
            or not 0 < len(manifest["entries"]) <= MAX_FILES):
        fail("runtime archive identity or manifest differs")
    entries, total = {}, 0
    try:
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as archive:
            for index, member in enumerate(archive):
                if index >= MAX_FILES or member.name in entries:
                    fail("duplicate or excessive runtime archive entries")
                safe_path(member.name)
                if (member.uid or member.gid or member.mtime or member.uname or member.gname
                        or set(member.pax_headers) - {"path", "linkpath"}):
                    fail("noncanonical runtime archive metadata")
                if member.type == tarfile.REGTYPE:
                    total += member.size
                    if (member.mode not in (0o644, 0o755) or member.linkname
                            or not 0 <= member.size <= MAX_FILE_BYTES or total > MAX_TOTAL_BYTES):
                        fail("unsafe runtime archive file")
                    content = archive.extractfile(member).read(MAX_FILE_BYTES + 1)
                    if len(content) != member.size:
                        fail("truncated runtime archive file")
                    entries[member.name] = file_entry(content, member.mode)
                elif member.type == tarfile.SYMTYPE:
                    if member.mode != 0o777 or member.size:
                        fail("unsafe runtime archive link")
                    entries[member.name] = {"kind": "symlink", "target": member.linkname}
                else:
                    fail("runtime archive has an unsupported entry type")
    except (tarfile.TarError, OSError) as error:
        raise ReleaseError("invalid runtime archive") from error
    if ([entry_record(name, entry) for name, entry in sorted(entries.items())] != manifest["entries"]
            or archive_entries(entries) != data
            or manifest_bytes(entries, data, commit, kind) != metadata):
        fail("runtime archive and manifest are not the same canonical bundle")
    return entries


def pnpm_sections(data):
    """Project pnpm's canonical lock text; do not evaluate arbitrary YAML."""
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as error:
        raise ReleaseError("invalid pnpm lock encoding") from error
    if len(data) > 4 * 1024 * 1024 or "\t" in text or "\r" in text:
        fail("unsupported pnpm lock format")
    sections, current = {}, None
    for line in text.splitlines():
        if line and not line.startswith(" "):
            match = re.fullmatch(r"([A-Za-z][A-Za-z0-9]*):(.*)", line)
            if not match or match[1] in sections:
                fail("duplicate or malformed pnpm lock section")
            current = match[1]
            sections[current] = [line]
        elif current is not None:
            sections[current].append(line)
        elif line:
            fail("pnpm lock header is missing")
    if (set(sections) - {"lockfileVersion", "settings", "overrides", "importers", "packages", "snapshots"}
            or not {"lockfileVersion", "importers", "packages", "snapshots"}.issubset(sections)
            or sections["lockfileVersion"][0] != "lockfileVersion: '9.0'"):
        fail("unsupported pnpm lock schema")
    return sections


def scalar(value):
    if value.startswith("'") and value.endswith("'"):
        value = value[1:-1]
    if not value or re.search(r"[\s\"'&*!{}\[\]\\]", value):
        fail("unsupported pnpm lock scalar")
    return value


def keyed_blocks(lines):
    blocks, current = {}, None
    for line in lines[1:]:
        if line.startswith("  ") and not line.startswith("   "):
            match = re.fullmatch(r"  ('[^']+'|[^ ]+):(?: \{\})?", line)
            if not match:
                fail("unsupported pnpm lock entry")
            current = scalar(match[1])
            if current in blocks:
                fail("duplicate pnpm lock entry")
            blocks[current] = [line]
        elif line and current is None:
            fail("malformed pnpm lock entry")
        elif current is not None:
            blocks[current].append(line)
    return {key: "\n".join(value).rstrip() for key, value in blocks.items()}


def dependency_refs(block, importer=False):
    groups, current, package = {"dependencies": {}, "optionalDependencies": {}}, None, None
    for line in block.splitlines()[1:]:
        header = re.fullmatch(r"    ([A-Za-z]+):.*", line)
        if header:
            current, package = header[1], None
            continue
        if current not in groups or not line:
            continue
        match = re.fullmatch(r"      ('[^']+'|[^ :]+):(?: (.+))?", line)
        if match:
            package = scalar(match[1])
            if not NPM_NAME.fullmatch(package) or package in groups[current]:
                fail("invalid or duplicate dependency name")
            if importer:
                if match[2] is not None:
                    fail("unexpected importer dependency form")
                groups[current][package] = None
            else:
                groups[current][package] = scalar(match[2] or "")
        elif importer and package is not None:
            version = re.fullmatch(r"        version: (.+)", line)
            if version:
                if groups[current][package] is not None:
                    fail("duplicate importer version")
                groups[current][package] = scalar(version[1])
            elif not re.fullmatch(r"        specifier: .+", line):
                fail("unsupported importer dependency metadata")
        else:
            fail("unsupported dependency lock layout")
    if any(value is None for group in groups.values() for value in group.values()):
        fail("importer dependency version is missing")
    return groups


def snapshot_identity(key):
    base = key.split("(", 1)[0]
    name, separator, version = base.rpartition("@")
    if not separator or not NPM_NAME.fullmatch(name) or not VERSION.fullmatch(version):
        fail("unsupported dependency snapshot identity")
    store = key.replace("/", "+").replace("(", "_").replace(")", "")
    if len(store) > 120 or not re.fullmatch(r"[A-Za-z0-9@+._-]+", store):
        fail("unsupported or ambiguous pnpm store identity")
    return name, version, "node_modules/.pnpm/" + store + "/node_modules/" + name


def production_graph(lock, inventory):
    if (not isinstance(inventory, list) or not 0 < len(inventory) <= MAX_PACKAGES
            or not all(isinstance(item, str) for item in inventory)
            or inventory != sorted(set(inventory))):
        fail("invalid production dependency inventory")
    sections = pnpm_sections(lock)
    snapshots = keyed_blocks(sections["snapshots"])
    packages = keyed_blocks(sections["packages"])
    importers = keyed_blocks(sections["importers"])
    available = set(inventory)
    if not available.issubset(snapshots):
        fail("installed dependency is absent from the source lock")
    graph, direct, pending = {}, {}, []

    def references(block, importer=False):
        refs = dependency_refs(block, importer)
        result = {}
        for group, values in refs.items():
            for name, value in values.items():
                key = name + "@" + value
                if key not in available:
                    if group == "optionalDependencies":
                        continue
                    fail("required production dependency is missing")
                if name in result and result[name] != key:
                    fail("ambiguous production dependency")
                result[name] = key
        return result

    for app in APPS:
        if app not in importers:
            fail("Academy importer is missing from the source lock")
        direct[app] = references(importers[app], True)
        pending.extend(direct[app].values())
    while pending:
        key = pending.pop()
        if key in graph:
            continue
        name, version, _ = snapshot_identity(key)
        if name + "@" + version not in packages:
            fail("package resolution is absent from the source lock")
        graph[key] = references(snapshots[key])
        pending.extend(graph[key].values())
    if set(graph) != available:
        fail("installed dependency inventory exceeds the Academy production closure")
    return graph, direct, sections


def source_entries(entries):
    files = {}
    for name, entry in entries.items():
        try:
            source.allowed_path(name)
        except ReleaseError:
            continue
        if entry["kind"] != "file" or entry["mode"] != 0o644:
            fail("source file changed kind or permissions")
        files[name] = entry["data"]
    if not source.REQUIRED_PATHS.issubset(files):
        fail("runtime source is incomplete")
    return files


def verify_layout(entries, inventory, observed_directories=None):
    directories, resolve = validate_entries(entries)
    files = source_entries(entries)
    graph, direct, _ = production_graph(files["pnpm-lock.yaml"], inventory)
    roots, links = {}, {}
    for key in inventory:
        name, version, root = snapshot_identity(key)
        if root in roots:
            fail("dependency store identities collide")
        roots[root] = name
        item = entries.get(root + "/package.json", {})
        if item.get("kind") != "file":
            fail("dependency package metadata is missing")
        metadata = parse_json(item["data"], "dependency package metadata")
        if not isinstance(metadata, dict) or metadata.get("name") != name or metadata.get("version") != version:
            fail("dependency package identity differs from the lock")
        container = root.rsplit("/node_modules/", 1)[0] + "/node_modules/"
        for dependency, target in graph[key].items():
            links[container + dependency] = snapshot_identity(target)[2]
    workspace_roots = {}
    for app in APPS:
        metadata = parse_json(files[app + "/package.json"], "workspace package metadata")
        if (not isinstance(metadata, dict) or not isinstance(metadata.get("name"), str)
                or not NPM_NAME.fullmatch(metadata["name"])):
            fail("invalid workspace package identity")
        workspace_roots[app] = metadata["name"]
        for dependency, target in direct[app].items():
            links[app + "/node_modules/" + dependency] = snapshot_identity(target)[2]
    for name, target in links.items():
        if entries.get(name, {}).get("kind") != "symlink" or resolve(name) != target:
            fail("production dependency link differs from its locked target")
    allowed_hoist_targets = {**roots, **workspace_roots}
    for name, entry in entries.items():
        if name in files or name in links or any(name.startswith(root + "/") for root in roots):
            continue
        hoist = None
        for prefix in ("node_modules/.pnpm/node_modules/", "node_modules/"):
            if name.startswith(prefix) and NPM_NAME.fullmatch(name[len(prefix):]):
                hoist = name[len(prefix):]
                break
        if (hoist is None or entry["kind"] != "symlink"
                or allowed_hoist_targets.get(resolve(name)) != hoist):
            fail("unexpected file outside the source and production dependency closure")
    if observed_directories is not None:
        for directory in observed_directories:
            if directory not in directories and not any(directory.startswith(root + "/") for root in roots):
                fail("unexpected directory outside the runtime closure")
    return files


def installation_metadata(installed, lock):
    modules = static.read_regular(installed / "node_modules/.modules.yaml", 1024 * 1024)
    installed_lock = static.read_regular(installed / "node_modules/.pnpm/lock.yaml", 4 * 1024 * 1024)
    try:
        text = modules.decode("utf-8")
    except UnicodeDecodeError as error:
        raise ReleaseError("invalid pnpm installation metadata") from error
    keys = []
    for line in text.splitlines():
        if line and not line.startswith(" "):
            match = re.fullmatch(r"([A-Za-z][A-Za-z0-9]*):.*", line)
            if not match or match[1] in keys:
                fail("duplicate or malformed installation metadata")
            keys.append(match[1])
    required = (
        "included:\n  dependencies: true\n  devDependencies: false\n  optionalDependencies: true\n",
        "layoutVersion: 5\n", "nodeLinker: isolated\n", "packageManager: pnpm@9.15.4\n",
        "pendingBuilds: []\n", "virtualStoreDir: .pnpm\n",
    )
    known_keys = {"hoistPattern", "hoistedDependencies", "included", "injectedDeps", "layoutVersion",
                  "nodeLinker", "packageManager", "pendingBuilds", "prunedAt", "publicHoistPattern",
                  "registries", "skipped", "storeDir", "virtualStoreDir", "virtualStoreDirMaxLength"}
    if (set(keys) - known_keys or "\r" in text or "\t" in text
            or any(not re.search("(?m)^" + re.escape(part), text) for part in required)):
        fail("installation does not match the reviewed isolated production profile")
    selected, original = pnpm_sections(installed_lock), pnpm_sections(lock)
    for section in ("settings", "overrides"):
        if selected.get(section) != original.get(section):
            fail("installed lock settings differ from source")
    for section in ("packages", "snapshots"):
        original_blocks, selected_blocks = keyed_blocks(original[section]), keyed_blocks(selected[section])
        if any(original_blocks.get(key) != value for key, value in selected_blocks.items()):
            fail("installed lock differs from a source resolution")
    original_importers, selected_importers = keyed_blocks(original["importers"]), keyed_blocks(selected["importers"])
    if any(original_importers.get(app) != selected_importers.get(app) for app in APPS):
        fail("installed Academy importer differs from source")
    inventory = sorted(keyed_blocks(selected["snapshots"]))
    production_graph(lock, inventory)
    return inventory, {
        "profile": "pnpm-isolated-prod-ignore-scripts",
        "modules_metadata_sha256": static.sha256(modules),
        "installed_lockfile_sha256": static.sha256(installed_lock),
        "package_byte_authenticity": "ADMITTED_INSTALLER_BOUNDARY",
    }


def scan_tree(root, installation=False):
    if root.is_symlink() or not root.is_dir():
        fail("runtime root must be a regular directory")
    entries, directories, total = {}, set(), 0
    ignored = {"node_modules/.modules.yaml", "node_modules/.pnpm/lock.yaml"} if installation else set()
    for directory, subdirs, filenames in os.walk(root, followlinks=False):
        parent = Path(directory)
        for name in list(subdirs) + filenames:
            path = parent / name
            relative = path.relative_to(root).as_posix()
            safe_path(relative)
            if installation and name == ".bin" and parent.name == "node_modules":
                if name in subdirs:
                    subdirs.remove(name)
                continue
            if relative in ignored:
                continue
            info = path.lstat()
            if stat.S_ISLNK(info.st_mode):
                if name in subdirs:
                    subdirs.remove(name)
                target = os.readlink(path)
                link_target(relative, target)
                entries[relative] = {"kind": "symlink", "target": target}
            elif stat.S_ISDIR(info.st_mode):
                directories.add(relative)
            elif stat.S_ISREG(info.st_mode):
                if info.st_mode & 0o6022:
                    fail("unsafe runtime file permissions")
                total += info.st_size
                if total > MAX_TOTAL_BYTES:
                    fail("installed runtime exceeds its total size limit")
                entries[relative] = file_entry(static.read_regular(path, MAX_FILE_BYTES),
                                               0o755 if info.st_mode & 0o111 else 0o644)
            else:
                fail("nonregular runtime input")
            if len(entries) + len(directories) > MAX_FILES * 2:
                fail("installed runtime has too many paths")
    validate_entries(entries)
    return entries, directories


def read_prerequisites(repo, commit):
    paths = static.git(repo, "ls-tree", "-r", "--name-only", commit, "--", SERVER + "migrations/").stdout
    if set(paths.decode().splitlines()) != {SERVER + "migrations/" + name for name in MIGRATIONS}:
        fail("migration runner input set changed; review the prerequisite contract")
    result = {}
    for name in PREREQUISITES:
        listing = static.git(repo, "ls-tree", commit, "--", name).stdout.decode().strip()
        mode = "100755" if name.endswith("scripts/migrate.sh") else "100644"
        if not listing.startswith(mode + " blob ") or not listing.endswith("\t" + name):
            fail("prerequisite is missing or has an unexpected Git mode")
        object_id = listing.split()[2]
        size = static.git(repo, "cat-file", "-s", object_id).stdout.strip()
        if not size.isdigit() or int(size) > static.MAX_FILE_BYTES:
            fail("prerequisite exceeds its size limit")
        result[name] = file_entry(static.git(repo, "cat-file", "blob", object_id).stdout,
                                  0o755 if mode == "100755" else 0o644)
    return result


def validate_toolchain(toolchain):
    exact_keys(toolchain, {"node", "pnpm", "platform", "arch", "node_abi"}, "toolchain")
    if (not isinstance(toolchain["node"], str) or not re.fullmatch(r"22\.[0-9]+\.[0-9]+", toolchain["node"])
            or toolchain["pnpm"] != "9.15.4" or toolchain["platform"] != "linux"
            or toolchain["arch"] not in ("x64", "arm64")
            or not isinstance(toolchain["node_abi"], str)
            or not re.fullmatch(r"[1-9][0-9]{0,3}", toolchain["node_abi"])):
        fail("unsupported runtime toolchain")


def inspect_toolchain(node_binary="node", pnpm_binary="pnpm"):
    script = ("console.log(JSON.stringify({node:process.versions.node,platform:process.platform,"
              "arch:process.arch,node_abi:process.versions.modules}))")
    try:
        node = subprocess.run([node_binary, "--eval", script], check=True, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, timeout=30)
        pnpm = subprocess.run([pnpm_binary, "--version"], check=True, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, timeout=30)
    except (subprocess.SubprocessError, OSError) as error:
        raise ReleaseError("could not measure the packaging toolchain") from error
    result = parse_json(node.stdout, "Node toolchain")
    if not isinstance(result, dict):
        fail("invalid Node toolchain")
    result["pnpm"] = pnpm.stdout.decode("ascii").strip()
    validate_toolchain(result)
    return result


def validate_origin(origin, commit, mode):
    if origin == {"kind": "LOCAL_VALIDATION"}:
        return
    exact_keys(origin, {"kind", "repository", "repository_id", "repository_owner_id", "event",
                        "ref", "workflow_ref", "workflow_sha", "run_id", "run_attempt"}, "origin")
    if (origin["kind"] != "GITHUB_ACTIONS" or origin["repository"] != "witnessops/witnessops-web"
            or origin["repository_id"] != "1200448046" or origin["repository_owner_id"] != "272034497"
            or origin["workflow_sha"] != commit
            or not all(isinstance(origin[k], str) and re.fullmatch(r"[1-9][0-9]{0,19}", origin[k])
                       for k in ("run_id", "run_attempt"))):
        fail("preparation origin identity differs")
    if mode == "release":
        if (origin["event"] != "workflow_dispatch" or origin["ref"] != "refs/heads/main"
                or origin["workflow_ref"] != WORKFLOW + "refs/heads/main"):
            fail("release origin is not the canonical main preparation workflow")
    elif (origin["event"] != "pull_request" or not isinstance(origin["ref"], str)
          or not re.fullmatch(r"refs/pull/[1-9][0-9]*/merge", origin["ref"])
          or origin["workflow_ref"] != WORKFLOW + origin["ref"]):
        fail("validation origin is not a pull-request preparation")


def current_origin(commit, mode):
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return {"kind": "LOCAL_VALIDATION"}
    if os.environ.get("GITHUB_SHA") != commit:
        fail("GitHub event and runtime source differ")
    result = {"kind": "GITHUB_ACTIONS"}
    for key, environment in {
        "repository": "GITHUB_REPOSITORY", "repository_id": "GITHUB_REPOSITORY_ID",
        "repository_owner_id": "GITHUB_REPOSITORY_OWNER_ID", "event": "GITHUB_EVENT_NAME",
        "ref": "GITHUB_REF", "workflow_ref": "GITHUB_WORKFLOW_REF", "workflow_sha": "GITHUB_WORKFLOW_SHA",
        "run_id": "GITHUB_RUN_ID", "run_attempt": "GITHUB_RUN_ATTEMPT",
    }.items():
        result[key] = os.environ.get(environment, "")
    validate_origin(result, commit, mode)
    return result


def check_source_binding(entries, source_record, commit, mode):
    files = source_entries(entries)
    expected_state = "SOURCE_PREPARED" if mode == "release" else "PR_VALIDATION_ONLY"
    exact_keys(source_record, {"schema", "state", "source_commit", "source_tree", "artifacts",
                              "lockfile_sha256", "runtime", "review_prerequisites", "host_binding",
                              "production_apply"}, "source candidate")
    if (source_record["schema"] != "witnessops.academy.source-candidate.v1"
            or source_record["source_commit"] != commit or source_record["state"] != expected_state
            or source_record["host_binding"] != "UNVERIFIED" or source_record["production_apply"] != "NOT_IMPLEMENTED"
            or source_record["runtime"] != {"kind": "source-only", "node_major": 22,
                                            "pnpm": "9.15.4", "dependencies_bundled": False}
            or source_record["lockfile_sha256"] != static.sha256(files["pnpm-lock.yaml"])):
        fail("source candidate identity or preparation boundary differs")
    static.require_source(source_record["source_tree"])
    public = {name[len(static.PUBLIC_TREE):]: value for name, value in files.items()
              if name.startswith(static.PUBLIC_TREE)}
    runtime_archive = static.archive_files(files)
    public_archive = static.archive_files(public)
    def old_manifest(values, archive):
        return source.canonical_json({"schema_version": 1, "source_commit": commit,
            "archive_sha256": static.sha256(archive), "files": [
                {"path": name, "size": len(value), "sha256": static.sha256(value)}
                for name, value in sorted(values.items())]})
    reconstructed = {
        "academy-runtime-source.tar": runtime_archive,
        "academy-runtime-source.manifest.json": old_manifest(files, runtime_archive),
        "academy-public.tar": public_archive,
        "academy-public.manifest.json": old_manifest(public, public_archive),
    }
    if source_record["artifacts"] != {name: {"bytes": len(value), "sha256": static.sha256(value)}
                                      for name, value in sorted(reconstructed.items())}:
        fail("installed source differs from the exact source candidate")
    return files


def package_candidate(repo, commit, mode, source_directory, source_digest,
                      installed_directory, directory, toolchain, origin):
    source.verify(repo, commit, mode, source_directory, source_digest)
    validate_toolchain(toolchain)
    validate_origin(origin, commit, mode)
    source_bytes = static.read_regular(source_directory / "candidate.json", static.MAX_MANIFEST_BYTES)
    source_record = parse_json(source_bytes, "source candidate")
    entries, directories = scan_tree(installed_directory, installation=True)
    files = check_source_binding(entries, source_record, commit, mode)
    inventory, installation = installation_metadata(installed_directory, files["pnpm-lock.yaml"])
    verify_layout(entries, inventory, directories)
    prerequisites = read_prerequisites(repo, commit)
    runtime_archive, prerequisite_archive = archive_entries(entries), archive_entries(prerequisites)
    artifacts = {
        "source-candidate.json": source_bytes,
        "academy-runtime.tar": runtime_archive,
        "academy-runtime.manifest.json": manifest_bytes(entries, runtime_archive, commit, "runtime"),
        "academy-prerequisites.tar": prerequisite_archive,
        "academy-prerequisites.manifest.json": manifest_bytes(prerequisites, prerequisite_archive, commit, "prerequisite"),
    }
    record = {
        "schema": "witnessops.academy.runtime-candidate.v1",
        "state": "RUNTIME_PACKAGED" if mode == "release" else "PR_RUNTIME_VALIDATION_ONLY",
        "source_commit": commit, "source_candidate_sha256": source_digest,
        "lockfile_sha256": static.sha256(files["pnpm-lock.yaml"]),
        "artifacts": {name: {"bytes": len(value), "sha256": static.sha256(value)}
                      for name, value in sorted(artifacts.items())},
        "toolchain": toolchain, "origin": origin, "installation": installation,
        "dependency_snapshots": inventory, "host_binding": "UNVERIFIED",
        "production_apply": "NOT_PERFORMED", "prerequisite_acceptance": "NOT_ESTABLISHED_BY_PACKAGING",
    }
    artifacts["runtime-candidate.json"] = source.canonical_json(record)
    directory.mkdir()
    for name, value in artifacts.items():
        with (directory / name).open("xb") as stream:
            stream.write(value)
    digest = static.sha256(artifacts["runtime-candidate.json"])
    return verify(directory, commit, mode, digest)


def load_verified(directory, commit, mode, digest):
    static.require_source(commit)
    static.require_sha(digest, "expected runtime candidate digest")
    if mode not in source.MODES or directory.is_symlink() or not directory.is_dir():
        fail("invalid runtime verification context")
    if {item.name for item in directory.iterdir()} != FILES:
        fail("runtime candidate file set differs")
    candidate_bytes = static.read_regular(directory / "runtime-candidate.json", MAX_JSON_BYTES)
    if static.sha256(candidate_bytes) != digest:
        fail("runtime candidate digest differs")
    record = parse_json(candidate_bytes, "runtime candidate")
    exact_keys(record, {"schema", "state", "source_commit", "source_candidate_sha256", "lockfile_sha256",
                       "artifacts", "toolchain", "origin", "installation", "dependency_snapshots",
                       "host_binding", "production_apply", "prerequisite_acceptance"}, "runtime candidate")
    if (record["schema"] != "witnessops.academy.runtime-candidate.v1" or record["source_commit"] != commit
            or record["state"] != ("RUNTIME_PACKAGED" if mode == "release" else "PR_RUNTIME_VALIDATION_ONLY")
            or record["host_binding"] != "UNVERIFIED" or record["production_apply"] != "NOT_PERFORMED"
            or record["prerequisite_acceptance"] != "NOT_ESTABLISHED_BY_PACKAGING"
            or source.canonical_json(record) != candidate_bytes):
        fail("runtime candidate identity or boundary differs")
    validate_toolchain(record["toolchain"])
    validate_origin(record["origin"], commit, mode)
    exact_keys(record["installation"], {"profile", "modules_metadata_sha256", "installed_lockfile_sha256",
                                        "package_byte_authenticity"}, "installation")
    if (record["installation"]["profile"] != "pnpm-isolated-prod-ignore-scripts"
            or record["installation"]["package_byte_authenticity"] != "ADMITTED_INSTALLER_BOUNDARY"):
        fail("installation provenance differs")
    for field in ("modules_metadata_sha256", "installed_lockfile_sha256"):
        static.require_sha(record["installation"][field], field)
    exact_keys(record["artifacts"], FILES - {"runtime-candidate.json"}, "runtime artifacts")
    artifacts = {}
    for name, identity in record["artifacts"].items():
        exact_keys(identity, {"bytes", "sha256"}, "artifact identity")
        limit = MAX_ARCHIVE_BYTES if name.endswith(".tar") else MAX_JSON_BYTES
        value = static.read_regular(directory / name, limit)
        if type(identity["bytes"]) is not int or identity != {"bytes": len(value), "sha256": static.sha256(value)}:
            fail("runtime artifact identity differs")
        artifacts[name] = value
    if record["source_candidate_sha256"] != static.sha256(artifacts["source-candidate.json"]):
        fail("source candidate binding differs")
    entries = read_archive(artifacts["academy-runtime.tar"], artifacts["academy-runtime.manifest.json"], commit, "runtime")
    prerequisites = read_archive(artifacts["academy-prerequisites.tar"], artifacts["academy-prerequisites.manifest.json"],
                                 commit, "prerequisite")
    source_record = parse_json(artifacts["source-candidate.json"], "source candidate")
    files = check_source_binding(entries, source_record, commit, mode)
    if record["lockfile_sha256"] != static.sha256(files["pnpm-lock.yaml"]):
        fail("runtime lockfile identity differs")
    verify_layout(entries, record["dependency_snapshots"])
    if set(prerequisites) != set(PREREQUISITES):
        fail("prerequisite file set differs")
    for name, entry in prerequisites.items():
        if entry["kind"] != "file" or entry["mode"] != (0o755 if name.endswith("scripts/migrate.sh") else 0o644):
            fail("prerequisite kind or mode differs")
    exact_keys(source_record["review_prerequisites"], source.REVIEW_PATHS, "source review prerequisites")
    for name, identity in source_record["review_prerequisites"].items():
        value = files[name] if name in files else prerequisites[name]["data"]
        if identity != {"sha256": static.sha256(value), "acceptance": "NOT_ESTABLISHED_BY_PACKAGING"}:
            fail("review prerequisite differs from the source candidate")
    return record, entries, prerequisites


def verify(directory, commit, mode, digest):
    record, entries, prerequisites = load_verified(directory, commit, mode, digest)
    return {"verified": True, "state": record["state"], "source_commit": commit,
            "candidate_sha256": digest, "source_candidate_sha256": record["source_candidate_sha256"],
            "origin": record["origin"]["kind"], "runtime_entries": len(entries),
            "production_packages": len(record["dependency_snapshots"]), "prerequisite_files": len(prerequisites),
            "dependencies_bundled": True, "host_binding": "UNVERIFIED", "production_apply": "NOT_PERFORMED"}


def extract(directory, commit, mode, digest, destination, artifact="runtime"):
    record, runtime, prerequisites = load_verified(directory, commit, mode, digest)
    if artifact not in ("runtime", "prerequisites"):
        fail("unsupported extraction artifact")
    entries = runtime if artifact == "runtime" else prerequisites
    destination = destination.absolute()
    for parent in destination.parents:
        if parent.is_symlink() or not parent.is_dir():
            fail("extraction parent must be an existing regular directory")
    destination.mkdir(mode=0o700)  # Exclusive creation; never merge or replace a target.
    identity = destination.stat()
    try:
        directories, _ = validate_entries(entries)
        for name in sorted(directories, key=lambda value: (value.count("/"), value)):
            (destination / name).mkdir(mode=0o755)
            (destination / name).chmod(0o755)
        for name, entry in sorted(entries.items()):
            if entry["kind"] == "file":
                with (destination / name).open("xb") as stream:
                    stream.write(entry["data"])
                (destination / name).chmod(entry["mode"])
        for name, entry in sorted(entries.items()):
            if entry["kind"] == "symlink":
                (destination / name).symlink_to(entry["target"])
        observed, _ = scan_tree(destination)
        if observed != entries:
            fail("extracted bytes or links differ from the verified artifact")
        destination.chmod(0o755)
    except Exception:
        observed = destination.lstat()
        if stat.S_ISDIR(observed.st_mode) and (observed.st_dev, observed.st_ino) == (identity.st_dev, identity.st_ino):
            shutil.rmtree(destination)
        raise
    return {"verified": True, "extracted": artifact, "state": record["state"],
            "source_commit": commit, "candidate_sha256": digest,
            "host_binding": "UNVERIFIED", "production_apply": "NOT_PERFORMED"}


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("command", choices=("package", "verify", "extract"))
    parser.add_argument("--source-commit", required=True)
    parser.add_argument("--mode", choices=source.MODES, default="release")
    parser.add_argument("--directory", required=True, type=Path)
    parser.add_argument("--candidate-sha256")
    parser.add_argument("--source-directory", type=Path)
    parser.add_argument("--source-candidate-sha256")
    parser.add_argument("--installed-directory", type=Path)
    parser.add_argument("--node-binary", default="node")
    parser.add_argument("--pnpm-binary", default="pnpm")
    parser.add_argument("--destination", type=Path)
    parser.add_argument("--artifact", choices=("runtime", "prerequisites"), default="runtime")
    args = parser.parse_args()
    try:
        if args.command == "package":
            if (args.source_directory is None or args.installed_directory is None
                    or args.source_candidate_sha256 is None or args.candidate_sha256 is not None
                    or args.destination is not None or args.artifact != "runtime"):
                fail("package requires only source candidate, installation and output inputs")
            result = package_candidate(REPO_ROOT, args.source_commit, args.mode, args.source_directory,
                args.source_candidate_sha256, args.installed_directory, args.directory,
                inspect_toolchain(args.node_binary, args.pnpm_binary), current_origin(args.source_commit, args.mode))
        else:
            if (args.source_directory is not None or args.installed_directory is not None
                    or args.source_candidate_sha256 is not None or args.candidate_sha256 is None):
                fail("verification requires an independently supplied runtime candidate digest")
            if args.command == "verify":
                if args.destination is not None or args.artifact != "runtime":
                    fail("verify does not extract files")
                result = verify(args.directory, args.source_commit, args.mode, args.candidate_sha256)
            else:
                if args.destination is None:
                    fail("extract requires a new destination")
                result = extract(args.directory, args.source_commit, args.mode, args.candidate_sha256,
                                 args.destination, args.artifact)
        print(json.dumps(result, sort_keys=True))
    except (ReleaseError, OSError, UnicodeError) as error:
        parser.exit(1, f"Academy runtime candidate refused: {error}\n")


if __name__ == "__main__":
    main()
