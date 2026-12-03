import importlib.util
import io
import json
import os
import subprocess
import tarfile
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest import mock


SPEC = importlib.util.spec_from_file_location("academy_runtime_candidate", Path(__file__).with_name("runtime_candidate.py"))
runtime = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(runtime)
source = runtime.source
LOCAL = {"kind": "LOCAL_VALIDATION"}
TOOLCHAIN = {"node": "22.23.5", "pnpm": "9.15.4", "platform": "linux", "arch": "x64", "node_abi": "127"}


def git(repo, *args):
    return subprocess.check_output(
        ["git", "-C", str(repo), "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false",
         "-c", "user.name=Academy Runtime Test", "-c", "user.email=runtime-test@example.invalid", *args],
        stderr=subprocess.PIPE,
    ).decode().strip()


def commit(repo):
    git(repo, "add", "--all")
    git(repo, "commit", "-qm", "synthetic runtime fixture")
    result = git(repo, "rev-parse", "HEAD")
    git(repo, "update-ref", "refs/remotes/origin/main", result)
    return result


def write(root, name, data, mode=0o644):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    path.chmod(mode)
    return path


def link(root, name, target):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.symlink_to(os.path.relpath(root / target, path.parent))
    return path


def lockfile(include_unused=False):
    result = "lockfileVersion: '9.0'\n\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\n\nimporters:\n\n  .: {}\n"
    for app in runtime.APPS:
        if app.endswith("witnessops-academy"):
            result += "\n  " + app + ": {}\n"
        else:
            result += ("\n  " + app + ":\n    dependencies:\n      example-lib:\n"
                       "        specifier: 1.0.0\n        version: 1.0.0\n")
    result += ("\npackages:\n\n  example-lib@1.0.0:\n    resolution: {integrity: sha512-synthetic}\n"
               "\n  inner-lib@2.0.0:\n    resolution: {integrity: sha512-synthetic}\n")
    if include_unused:
        result += "\n  unused-dev@4.0.0:\n    resolution: {integrity: sha512-synthetic}\n"
    result += "\nsnapshots:\n\n  example-lib@1.0.0:\n    dependencies:\n      inner-lib: 2.0.0\n\n  inner-lib@2.0.0: {}\n"
    if include_unused:
        result += "\n  unused-dev@4.0.0: {}\n"
    return result.encode()


MODULES = b"""hoistPattern:
  - '*'
hoistedDependencies: {}
included:
  dependencies: true
  devDependencies: false
  optionalDependencies: true
injectedDeps: {}
layoutVersion: 5
nodeLinker: isolated
packageManager: pnpm@9.15.4
pendingBuilds: []
prunedAt: synthetic
storeDir: /synthetic/private-store-location
virtualStoreDir: .pnpm
virtualStoreDirMaxLength: 120
"""


@contextmanager
def fixture(mode="validation"):
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary)
        repo, installed = root / "repo", root / "installed"
        repo.mkdir()
        installed.mkdir()
        git(repo, "init", "-q", "--template=")
        for path in source.REQUIRED_PATHS:
            write(repo, path, b"export const synthetic = true;\n" if path.endswith(".mjs") else b"synthetic\n")
        root_package = {"name": "@witnessops/runtime-fixture", "packageManager": "pnpm@9.15.4"}
        write(repo, "package.json", json.dumps(root_package).encode())
        for app in runtime.APPS:
            metadata = {"name": "@witnessops/" + app.split("witnessops-")[-1],
                        "engines": {"node": ">=22.0.0 <23"}}
            if not app.endswith("witnessops-academy"):
                metadata["dependencies"] = {"example-lib": "1.0.0"}
            write(repo, app + "/package.json", json.dumps(metadata).encode())
        write(repo, "pnpm-lock.yaml", lockfile(True))
        write(repo, "pnpm-workspace.yaml", b"packages:\n  - apps/*\n")
        write(repo, "apps/witnessops-academy-mcp/curriculum/synthetic.json", b'{"synthetic":true}\n')
        for name in runtime.PREREQUISITES:
            write(repo, name, b"# synthetic review input\n" if name.endswith(".sh") else b"-- synthetic review input\n",
                  0o755 if name.endswith(".sh") else 0o644)
        sha = commit(repo)
        candidate_dir = root / "source-candidate"
        prepared = source.prepare(repo, sha, mode, candidate_dir)
        for name, value in source.source_files(repo, sha).items():
            write(installed, name, value)
        example = "node_modules/.pnpm/example-lib@1.0.0/node_modules/example-lib"
        inner = "node_modules/.pnpm/inner-lib@2.0.0/node_modules/inner-lib"
        write(installed, example + "/package.json", b'{"name":"example-lib","version":"1.0.0","dependencies":{"inner-lib":"^2"}}')
        write(installed, example + "/index.mjs", b"import 'inner-lib';\n")
        write(installed, example + "/bin/example.js", b"#!/usr/bin/env node\n", 0o755)
        write(installed, inner + "/package.json", b'{"name":"inner-lib","version":"2.0.0"}')
        write(installed, inner + "/index.mjs", b"export const synthetic = true;\n")
        link(installed, "node_modules/.pnpm/example-lib@1.0.0/node_modules/inner-lib", inner)
        for app in runtime.APPS[1:]:
            link(installed, app + "/node_modules/example-lib", example)
        link(installed, "node_modules/.pnpm/node_modules/example-lib", example)
        link(installed, "node_modules/.pnpm/node_modules/inner-lib", inner)
        link(installed, "node_modules/.pnpm/node_modules/@witnessops/academy", runtime.APPS[0])
        write(installed, "node_modules/.modules.yaml", MODULES)
        write(installed, "node_modules/.pnpm/lock.yaml", lockfile())
        write(installed, "node_modules/.pnpm/node_modules/.bin/example", b"synthetic installation shim /synthetic/private-store-location", 0o755)
        yield {"root": root, "repo": repo, "sha": sha, "installed": installed, "source": candidate_dir,
               "source_digest": prepared["candidate_sha256"], "output": root / "runtime-candidate", "mode": mode}


def package(context, output=None):
    return runtime.package_candidate(context["repo"], context["sha"], context["mode"], context["source"],
        context["source_digest"], context["installed"], output or context["output"], dict(TOOLCHAIN), dict(LOCAL))


def verify(context, digest):
    return runtime.verify(context["output"], context["sha"], context["mode"], digest)


def rewrite_runtime(context, entries):
    directory = context["output"]
    archive = runtime.archive_entries(entries)
    metadata = runtime.manifest_bytes(entries, archive, context["sha"], "runtime")
    record = json.loads((directory / "runtime-candidate.json").read_text())
    for name, value in {"academy-runtime.tar": archive, "academy-runtime.manifest.json": metadata}.items():
        (directory / name).write_bytes(value)
        record["artifacts"][name] = {"bytes": len(value), "sha256": runtime.static.sha256(value)}
    value = source.canonical_json(record)
    (directory / "runtime-candidate.json").write_bytes(value)
    return runtime.static.sha256(value)


class RuntimeCandidateTests(unittest.TestCase):
    def test_complete_roundtrip_is_deterministic_and_does_not_execute_prerequisites(self):
        with fixture() as context:
            first = package(context)
            second = package(context, context["root"] / "second-runtime")
            self.assertEqual(first, second)
            self.assertEqual(first["state"], "PR_RUNTIME_VALIDATION_ONLY")
            self.assertEqual(first["origin"], "LOCAL_VALIDATION")
            self.assertEqual(first["production_packages"], 2)
            self.assertEqual(first["prerequisite_files"], 10)
            self.assertTrue(first["dependencies_bundled"])
            self.assertEqual(first["host_binding"], "UNVERIFIED")
            self.assertEqual(first["production_apply"], "NOT_PERFORMED")
            record, entries, prerequisites = runtime.load_verified(context["output"], context["sha"], context["mode"], first["candidate_sha256"])
            self.assertEqual(record["toolchain"], TOOLCHAIN)
            self.assertEqual(set(prerequisites), set(runtime.PREREQUISITES))
            self.assertTrue(set(prerequisites).isdisjoint(entries))
            self.assertNotIn("node_modules/.modules.yaml", entries)
            self.assertNotIn("node_modules/.pnpm/lock.yaml", entries)
            for value in context["output"].iterdir():
                self.assertNotIn(b"/synthetic/private-store-location", value.read_bytes())
            destination = context["root"] / "extracted"
            result = runtime.extract(context["output"], context["sha"], context["mode"], first["candidate_sha256"], destination)
            self.assertEqual(result["extracted"], "runtime")
            dependency = destination / (runtime.APPS[1] + "/node_modules/example-lib/index.mjs")
            self.assertEqual(dependency.read_bytes(), b"import 'inner-lib';\n")
            self.assertFalse((destination / runtime.PREREQUISITES[0]).exists())
            review_dir = context["root"] / "review-only"
            runtime.extract(context["output"], context["sha"], context["mode"], first["candidate_sha256"], review_dir, "prerequisites")
            self.assertEqual((review_dir / runtime.PREREQUISITES[0]).read_bytes(), b"# synthetic review input\n")

    def test_release_state_keeps_local_origin_and_requires_matching_source_mode(self):
        with fixture("release") as context:
            result = package(context)
            self.assertEqual(result["state"], "RUNTIME_PACKAGED")
            self.assertEqual(result["origin"], "LOCAL_VALIDATION")
            with self.assertRaises(runtime.ReleaseError):
                runtime.verify(context["output"], context["sha"], "validation", result["candidate_sha256"])

    def test_verifier_does_not_require_git_or_installed_dependency_tree(self):
        with fixture() as context:
            result = package(context)
            with mock.patch.object(runtime.static, "git", side_effect=AssertionError("verification must not call Git")):
                self.assertTrue(verify(context, result["candidate_sha256"])["verified"])

    def test_source_mutation_missing_source_and_unexpected_source_file_are_rejected(self):
        for mutation in ("changed", "missing", "extra", "executable", "link"):
            with self.subTest(mutation=mutation), fixture() as context:
                name = "apps/witnessops-academy-server/src/server.mjs"
                path = context["installed"] / name
                if mutation == "changed":
                    path.write_bytes(b"unadmitted source")
                elif mutation == "missing":
                    path.unlink()
                elif mutation == "extra":
                    write(context["installed"], "apps/witnessops-academy-server/src/new.mjs", b"unexpected")
                elif mutation == "executable":
                    path.chmod(0o755)
                else:
                    path.unlink()
                    path.symlink_to("chat-engine.mjs")
                with self.assertRaises(runtime.ReleaseError):
                    package(context)
                self.assertFalse(context["output"].exists())

    def test_private_files_and_unrelated_empty_directories_are_rejected(self):
        for name in (".env", "private/key.json", "apps/witnessops-academy-server/test/key.json", "unrelated"):
            with self.subTest(path=name), fixture() as context:
                if name == "unrelated":
                    (context["installed"] / name).mkdir()
                else:
                    write(context["installed"], name, b"synthetic private data")
                with self.assertRaises(runtime.ReleaseError):
                    package(context)

    def test_missing_extra_or_retargeted_dependencies_are_rejected(self):
        for mutation in ("missing", "retarget", "extra", "identity", "metadata"):
            with self.subTest(mutation=mutation), fixture() as context:
                dependency = context["installed"] / (runtime.APPS[1] + "/node_modules/example-lib")
                if mutation in ("missing", "retarget"):
                    dependency.unlink()
                    if mutation == "retarget":
                        link(context["installed"], dependency.relative_to(context["installed"]).as_posix(),
                             "node_modules/.pnpm/inner-lib@2.0.0/node_modules/inner-lib")
                elif mutation == "extra":
                    write(context["installed"], "node_modules/.pnpm/unused-dev@4.0.0/node_modules/unused-dev/package.json",
                          b'{"name":"unused-dev","version":"4.0.0"}')
                else:
                    path = context["installed"] / "node_modules/.pnpm/example-lib@1.0.0/node_modules/example-lib/package.json"
                    path.write_bytes(b'{"name":"other","version":"1.0.0"}' if mutation == "identity" else b'{"name":')
                with self.assertRaises(runtime.ReleaseError):
                    package(context)

    def test_only_exact_frozen_production_install_metadata_is_admitted(self):
        for mutation in ("dev", "pnpm", "pending", "duplicate", "resolution", "extra_snapshot"):
            with self.subTest(mutation=mutation), fixture() as context:
                modules = context["installed"] / "node_modules/.modules.yaml"
                lock = context["installed"] / "node_modules/.pnpm/lock.yaml"
                if mutation == "dev":
                    modules.write_bytes(MODULES.replace(b"devDependencies: false", b"devDependencies: true"))
                elif mutation == "pnpm":
                    modules.write_bytes(MODULES.replace(b"pnpm@9.15.4", b"pnpm@11.0.0"))
                elif mutation == "pending":
                    modules.write_bytes(MODULES.replace(b"pendingBuilds: []", b"pendingBuilds: [native]"))
                elif mutation == "duplicate":
                    modules.write_bytes(MODULES + b"packageManager: pnpm@9.15.4\n")
                elif mutation == "resolution":
                    lock.write_bytes(lock.read_bytes().replace(b"sha512-synthetic", b"sha512-other"))
                else:
                    lock.write_bytes(lockfile(True))
                with self.assertRaises(runtime.ReleaseError):
                    package(context)

    def test_absolute_escaping_dangling_and_cyclic_links_are_rejected(self):
        for target in ("/etc/passwd", "../../../../../../etc/passwd", "missing", "self"):
            with self.subTest(target=target), fixture() as context:
                package_dir = context["installed"] / "node_modules/.pnpm/inner-lib@2.0.0/node_modules/inner-lib"
                (package_dir / "self").symlink_to(target)
                with self.assertRaises(runtime.ReleaseError):
                    package(context)

    def test_intermediate_symlink_followed_by_parent_traversal_is_rejected(self):
        # Lexical normalization maps alias to in-bundle payload, but a real
        # filesystem follows deep/y first and reaches the parent of the bundle.
        entries = {
            "d/keep": runtime.file_entry(b"inside"), "payload": runtime.file_entry(b"inside"),
            "deep/y": {"kind": "symlink", "target": "../d"},
            "alias": {"kind": "symlink", "target": "deep/y/../../payload"},
        }
        with self.assertRaises(runtime.ReleaseError):
            runtime.validate_entries(entries)
        for target in ("folder/../payload", "folder/./payload", "folder//payload"):
            with self.subTest(target=target), self.assertRaises(runtime.ReleaseError):
                runtime.link_target("alias", target)

    def test_hardlink_archive_traversal_and_noncanonical_modes_are_rejected(self):
        for mutation in ("hardlink", "traversal", "mode", "time", "extra-pax"):
            with self.subTest(mutation=mutation):
                stream = io.BytesIO()
                with tarfile.open(fileobj=stream, mode="w", format=tarfile.PAX_FORMAT) as archive:
                    entry = tarfile.TarInfo("../escape" if mutation == "traversal" else "file")
                    entry.mode = 0o600 if mutation == "mode" else 0o644
                    if mutation == "hardlink":
                        entry.type, entry.linkname = tarfile.LNKTYPE, "other"
                    elif mutation == "time":
                        entry.mtime = 1
                    elif mutation == "extra-pax":
                        entry.pax_headers = {"comment": "unexpected"}
                    archive.addfile(entry, io.BytesIO())
                data = stream.getvalue()
                metadata = source.canonical_json({"schema": "witnessops.academy.runtime-files.v1",
                    "source_commit": "a" * 40, "archive_sha256": runtime.static.sha256(data), "entries": [{"path": "file"}]})
                with self.assertRaises(runtime.ReleaseError):
                    runtime.read_archive(data, metadata, "a" * 40, "runtime")

    def test_tampered_archives_prerequisites_and_candidate_metadata_are_rejected(self):
        for name in ("academy-runtime.tar", "academy-prerequisites.tar", "academy-runtime.manifest.json", "source-candidate.json"):
            with self.subTest(name=name), fixture() as context:
                result = package(context)
                path = context["output"] / name
                path.write_bytes(path.read_bytes() + b"tampered")
                with self.assertRaises(runtime.ReleaseError):
                    verify(context, result["candidate_sha256"])
        with fixture() as context:
            package(context)
            path = context["output"] / "runtime-candidate.json"
            data = path.read_bytes().replace(b'"state":', b'"state":"RUNTIME_PACKAGED","state":', 1)
            path.write_bytes(data)
            with self.assertRaises(runtime.ReleaseError):
                verify(context, runtime.static.sha256(data))

    def test_rehashed_source_dependency_identity_and_extra_payload_still_fail(self):
        for mutation in ("source", "package_identity", "extra"):
            with self.subTest(mutation=mutation), fixture() as context:
                result = package(context)
                _, entries, _ = runtime.load_verified(context["output"], context["sha"], context["mode"], result["candidate_sha256"])
                if mutation == "source":
                    entries["apps/witnessops-academy-server/src/server.mjs"] = runtime.file_entry(b"tampered")
                elif mutation == "package_identity":
                    path = "node_modules/.pnpm/inner-lib@2.0.0/node_modules/inner-lib/package.json"
                    entries[path] = runtime.file_entry(b'{"name":"inner-lib","version":"9.0.0"}')
                else:
                    entries["private/evidence.json"] = runtime.file_entry(b"synthetic")
                digest = rewrite_runtime(context, entries)
                with self.assertRaises(runtime.ReleaseError):
                    verify(context, digest)

    def test_package_and_extract_never_overwrite_existing_paths(self):
        with fixture() as context:
            result = package(context)
            before = (context["output"] / "runtime-candidate.json").read_bytes()
            with self.assertRaises(FileExistsError):
                package(context)
            self.assertEqual((context["output"] / "runtime-candidate.json").read_bytes(), before)
            destination = context["root"] / "existing"
            destination.mkdir()
            sentinel = write(destination, "sentinel", b"preserve")
            with self.assertRaises(FileExistsError):
                runtime.extract(context["output"], context["sha"], context["mode"], result["candidate_sha256"], destination)
            self.assertEqual(sentinel.read_bytes(), b"preserve")
            redirect = context["root"] / "redirect"
            redirect.symlink_to(destination, target_is_directory=True)
            with self.assertRaises(runtime.ReleaseError):
                runtime.extract(context["output"], context["sha"], context["mode"], result["candidate_sha256"], redirect / "new")
            self.assertFalse((destination / "new").exists())

    def test_failed_identity_verification_creates_no_extraction_destination(self):
        with fixture() as context:
            package(context)
            destination = context["root"] / "never-created"
            with self.assertRaises(runtime.ReleaseError):
                runtime.extract(context["output"], context["sha"], context["mode"], "f" * 64, destination)
            self.assertFalse(destination.exists())

    def test_prerequisites_come_from_git_and_new_migrations_require_explicit_contract_update(self):
        with fixture() as context:
            write(context["repo"], runtime.SERVER + "db/reconcile-academy-mcp.sql", b"uncommitted change")
            result = package(context)
            _, _, prerequisites = runtime.load_verified(context["output"], context["sha"], context["mode"], result["candidate_sha256"])
            self.assertEqual(prerequisites[runtime.SERVER + "db/reconcile-academy-mcp.sql"]["data"], b"-- synthetic review input\n")
            write(context["repo"], runtime.SERVER + "migrations/007_new.sql", b"-- unreviewed new migration")
            changed = commit(context["repo"])
            with self.assertRaises(runtime.ReleaseError):
                runtime.read_prerequisites(context["repo"], changed)

    def test_origin_requires_exact_workflow_source_and_run_identity(self):
        commit_sha = "a" * 40
        origin = {"kind": "GITHUB_ACTIONS", "repository": "witnessops/witnessops-web",
                  "repository_id": "1200448046", "repository_owner_id": "272034497",
                  "event": "workflow_dispatch", "ref": "refs/heads/main", "workflow_sha": commit_sha,
                  "workflow_ref": runtime.WORKFLOW + "refs/heads/main", "run_id": "123", "run_attempt": "1"}
        runtime.validate_origin(origin, commit_sha, "release")
        for field, value in (("repository_id", "9"), ("ref", "refs/heads/topic"), ("workflow_sha", "b" * 40),
                             ("run_id", "0"), ("workflow_ref", runtime.WORKFLOW + "refs/heads/topic")):
            with self.subTest(field=field), self.assertRaises(runtime.ReleaseError):
                runtime.validate_origin({**origin, field: value}, commit_sha, "release")
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "false"}, clear=True):
            self.assertEqual(runtime.current_origin(commit_sha, "validation"), LOCAL)
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "GITHUB_SHA": "b" * 40}, clear=True):
            with self.assertRaises(runtime.ReleaseError):
                runtime.current_origin(commit_sha, "validation")

    def test_unsupported_toolchain_and_unreasonable_archive_inputs_fail(self):
        for field, value in (("node", "24.0.0"), ("pnpm", "11.0.0"), ("platform", "win32"), ("node_abi", "unknown")):
            with self.subTest(field=field), self.assertRaises(runtime.ReleaseError):
                runtime.validate_toolchain({**TOOLCHAIN, field: value})
        with mock.patch.object(runtime, "MAX_FILE_BYTES", 2):
            with self.assertRaises(runtime.ReleaseError):
                runtime.archive_entries({"file": runtime.file_entry(b"long")})
        with self.assertRaises(runtime.ReleaseError):
            runtime.archive_entries({"file": runtime.file_entry(b"x"), "file/child": runtime.file_entry(b"x")})
        with self.assertRaises(runtime.ReleaseError):
            runtime.snapshot_identity("example-lib@1.0.0(" + "x" * 121 + ")")


if __name__ == "__main__":
    unittest.main()
