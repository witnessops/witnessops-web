#!/usr/bin/env python3
"""Prepare and verify Academy source candidates; no host or deployment actions."""

import argparse
import importlib.util
import json
from pathlib import Path


_SPEC = importlib.util.spec_from_file_location(
    "academy_static_release", Path(__file__).with_name("static_release.py")
)
static = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(static)
ReleaseError = static.ReleaseError
REPO_ROOT = static.REPO_ROOT

EXACT_PATHS = frozenset({
    "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml",
    "apps/witnessops-academy/package.json",
    "apps/witnessops-academy/scripts/serve.mjs",
    "apps/witnessops-academy-server/package.json",
    "apps/witnessops-academy-mcp/package.json",
})
PREFIXES = {
    "apps/witnessops-academy/public/": static.ALLOWED_SUFFIXES,
    "apps/witnessops-academy-server/src/": frozenset({".mjs", ".js", ".css"}),
    "apps/witnessops-academy-mcp/src/": frozenset({".mjs", ".html"}),
    "apps/witnessops-academy-mcp/curriculum/": frozenset({".json"}),
}
REQUIRED_PATHS = EXACT_PATHS | frozenset({
    "apps/witnessops-academy/public/index.html",
    "apps/witnessops-academy/public/lesson-progress.mjs",
    "apps/witnessops-academy-server/src/server.mjs",
    "apps/witnessops-academy-server/src/chat-engine.mjs",
    "apps/witnessops-academy-server/src/chat-store.mjs",
    "apps/witnessops-academy-server/src/lesson-checks.mjs",
    "apps/witnessops-academy-mcp/src/server.mjs",
    "apps/witnessops-academy-mcp/src/chat-view.html",
})
REVIEW_PATHS = (
    "apps/witnessops-academy-server/src/chat-engine.mjs",
    "apps/witnessops-academy-server/src/lesson-checks.mjs",
    "apps/witnessops-academy-server/migrations/006_academy_lesson_submissions.sql",
    "deploy/academy/Caddyfile.academy",
)
MAX_FILES = 1024
MAX_TOTAL_BYTES = 80 * 1024 * 1024
MAX_ARCHIVE_BYTES = 88 * 1024 * 1024
MODES = ("validation", "release")
EXCLUDED_DIRECTORIES = frozenset({
    "node_modules", "test", "tests", "fixtures", "dist", "docs", "private",
    "teacher", "secrets", "logs", "evidence",
})


def canonical_json(value):
    return (json.dumps(value, sort_keys=True, separators=(",", ":")) + "\n").encode()


def allowed_path(name):
    if (
        not isinstance(name, str)
        or not name
        or "\\" in name
        or any(not static.SEGMENT_PATTERN.fullmatch(p) for p in name.split("/"))
        or EXCLUDED_DIRECTORIES.intersection(name.split("/")[:-1])
    ):
        raise ReleaseError("unsafe runtime source path")
    if name in EXACT_PATHS:
        return name
    for prefix, suffixes in PREFIXES.items():
        if name.startswith(prefix) and Path(name).suffix in suffixes:
            return name
    raise ReleaseError("runtime source path is outside the allowlist")


def source_files(repo, source):
    """Read only regular, bounded Git blobs; never include working-tree state."""
    static.require_source(source)
    if static.git(repo, "cat-file", "-t", source).stdout.strip() != b"commit":
        raise ReleaseError("source identity is not a commit")
    tree = static.git(
        repo, "ls-tree", "-r", "-z", "--full-tree", source, "--",
        *sorted(EXACT_PATHS), *PREFIXES,
    ).stdout
    entries = [entry for entry in tree.split(b"\0") if entry]
    if not entries or len(entries) > MAX_FILES:
        raise ReleaseError("runtime source file count is invalid")
    files = {}
    total = 0
    for entry in entries:
        try:
            header, raw_name = entry.split(b"\t", 1)
            mode, kind, object_id = header.decode("ascii").split(" ")
            name = allowed_path(raw_name.decode("utf-8", "strict"))
        except (ValueError, UnicodeDecodeError) as error:
            raise ReleaseError("malformed runtime source tree entry") from error
        if mode != "100644" or kind != "blob":
            raise ReleaseError("runtime source contains a link, executable or nonregular entry")
        if name in files:
            raise ReleaseError("duplicate runtime source path")
        size = static.git(repo, "cat-file", "-s", object_id).stdout.strip()
        if not size.isdigit() or int(size) > static.MAX_FILE_BYTES:
            raise ReleaseError("runtime source file exceeds its limit")
        content = static.git(repo, "cat-file", "blob", object_id).stdout
        total += len(content)
        if len(content) != int(size) or total > MAX_TOTAL_BYTES:
            raise ReleaseError("runtime source exceeds its size limit")
        files[name] = content
    if not REQUIRED_PATHS.issubset(files):
        raise ReleaseError("required runtime source file is missing")
    if not any(name.startswith("apps/witnessops-academy-mcp/curriculum/") for name in files):
        raise ReleaseError("MCP curriculum is missing")
    return files


def source_blob(repo, source, path):
    tree = static.git(repo, "ls-tree", source, "--", path).stdout.decode("utf-8").strip()
    if not tree.startswith("100644 blob ") or not tree.endswith("\t" + path):
        raise ReleaseError("review prerequisite must be one regular source blob")
    object_id = tree.split()[2]
    size = static.git(repo, "cat-file", "-s", object_id).stdout.strip()
    if not size.isdigit() or int(size) > static.MAX_FILE_BYTES:
        raise ReleaseError("review prerequisite exceeds its size limit")
    return static.git(repo, "cat-file", "blob", object_id).stdout


def assemble(repo, source, mode):
    """Return deterministic artifacts. Release mode additionally requires main ancestry."""
    static.require_source(source)
    if mode not in MODES:
        raise ReleaseError("unsupported preparation mode")
    if mode == "release" and static.git(
        repo, "merge-base", "--is-ancestor", source, "origin/main", check=False
    ).returncode:
        raise ReleaseError("release source is not in locally fetched main history")
    files = source_files(repo, source)
    try:
        root_package = json.loads(files["package.json"], object_pairs_hook=static.no_duplicate_keys)
    except (ValueError, UnicodeDecodeError) as error:
        raise ReleaseError("invalid root package metadata") from error
    if not isinstance(root_package, dict) or root_package.get("packageManager") != "pnpm@9.15.4":
        raise ReleaseError("package manager differs from the reviewed build contract")
    for package in ("witnessops-academy", "witnessops-academy-server", "witnessops-academy-mcp"):
        try:
            metadata = json.loads(files[f"apps/{package}/package.json"],
                                  object_pairs_hook=static.no_duplicate_keys)
        except (ValueError, UnicodeDecodeError) as error:
            raise ReleaseError("invalid runtime package metadata") from error
        if (not isinstance(metadata, dict) or not isinstance(metadata.get("engines"), dict)
                or metadata["engines"].get("node") != ">=22.0.0 <23"):
            raise ReleaseError("runtime Node version differs from the reviewed build contract")
    public_archive, public_manifest = static.make_bundle(repo, source)
    _, public_files = static.verify_bundle(
        public_archive, public_manifest, source,
        static.sha256(public_archive), static.sha256(public_manifest),
    )
    if {name[len(static.PUBLIC_TREE):]: value for name, value in files.items()
            if name.startswith(static.PUBLIC_TREE)} != public_files:
        raise ReleaseError("static and runtime public files differ")
    runtime_archive = static.archive_files(files)
    if len(runtime_archive) > MAX_ARCHIVE_BYTES:
        raise ReleaseError("runtime archive exceeds its size limit")
    runtime_manifest = canonical_json({
        "schema_version": 1,
        "source_commit": source,
        "archive_sha256": static.sha256(runtime_archive),
        "files": [
            {"path": name, "size": len(content), "sha256": static.sha256(content)}
            for name, content in sorted(files.items())
        ],
    })
    artifacts = {
        "academy-public.tar": public_archive,
        "academy-public.manifest.json": public_manifest,
        "academy-runtime-source.tar": runtime_archive,
        "academy-runtime-source.manifest.json": runtime_manifest,
    }
    candidate = {
        "schema": "witnessops.academy.source-candidate.v1",
        "state": "SOURCE_PREPARED" if mode == "release" else "PR_VALIDATION_ONLY",
        "source_commit": source,
        "source_tree": static.git(repo, "rev-parse", source + "^{tree}").stdout.decode().strip(),
        "artifacts": {
            name: {"bytes": len(content), "sha256": static.sha256(content)}
            for name, content in sorted(artifacts.items())
        },
        "lockfile_sha256": static.sha256(files["pnpm-lock.yaml"]),
        "runtime": {"kind": "source-only", "node_major": 22, "pnpm": "9.15.4",
                    "dependencies_bundled": False},
        "review_prerequisites": {
            path: {"sha256": static.sha256(source_blob(repo, source, path)),
                   "acceptance": "NOT_ESTABLISHED_BY_PACKAGING"}
            for path in REVIEW_PATHS
        },
        "host_binding": "UNVERIFIED",
        "production_apply": "NOT_IMPLEMENTED",
    }
    artifacts["candidate.json"] = canonical_json(candidate)
    return artifacts


def prepare(repo, source, mode, directory):
    artifacts = assemble(repo, source, mode)
    directory.mkdir()  # Never overwrite or merge with an existing evidence directory.
    for name, content in artifacts.items():
        with (directory / name).open("xb") as output:
            output.write(content)
    return {"source_commit": source, "mode": mode,
            "candidate_sha256": static.sha256(artifacts["candidate.json"]),
            "host_binding": "UNVERIFIED", "production_apply": "NOT_IMPLEMENTED"}


def verify(repo, source, mode, directory, candidate_digest):
    static.require_sha(candidate_digest, "expected candidate digest")
    if directory.is_symlink() or not directory.is_dir():
        raise ReleaseError("candidate directory must be a regular directory")
    expected = assemble(repo, source, mode)
    if {p.name for p in directory.iterdir()} != set(expected):
        raise ReleaseError("candidate file set differs")
    for name, expected_content in expected.items():
        limit = MAX_ARCHIVE_BYTES if name.endswith(".tar") else static.MAX_MANIFEST_BYTES
        observed = static.read_regular(directory / name, limit)
        if name == "candidate.json" and static.sha256(observed) != candidate_digest:
            raise ReleaseError("candidate digest mismatch")
        if observed != expected_content:
            raise ReleaseError("candidate artifact differs from the exact source: " + name)
    return {"source_commit": source, "mode": mode, "verified": True,
            "candidate_sha256": candidate_digest,
            "host_binding": "UNVERIFIED", "production_apply": "NOT_IMPLEMENTED"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("package", "verify"))
    parser.add_argument("--source-commit", required=True)
    parser.add_argument("--mode", choices=MODES, default="release")
    parser.add_argument("--directory", required=True, type=Path)
    parser.add_argument("--candidate-sha256")
    args = parser.parse_args()
    try:
        if args.command == "package":
            if args.candidate_sha256 is not None:
                raise ReleaseError("package does not accept a pre-existing candidate digest")
            result = prepare(REPO_ROOT, args.source_commit, args.mode, args.directory)
        else:
            result = verify(REPO_ROOT, args.source_commit, args.mode, args.directory,
                            args.candidate_sha256)
        print(json.dumps(result, sort_keys=True))
    except (ReleaseError, OSError) as error:
        parser.exit(1, f"Academy candidate refused: {error}\n")


if __name__ == "__main__":
    main()
