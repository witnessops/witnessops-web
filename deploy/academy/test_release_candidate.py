import hashlib
import importlib.util
import io
import json
import os
import posixpath
import re
import subprocess
import sys
import tarfile
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("release_candidate.py")
SPEC = importlib.util.spec_from_file_location("academy_release_candidate", MODULE_PATH)
candidate = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(candidate)

PUBLIC = "apps/witnessops-academy/public/"
SERVER = "apps/witnessops-academy-server/"
MCP = "apps/witnessops-academy-mcp/"


def git(repo, *args):
    return subprocess.check_output(
        ["git", "-C", str(repo), "-c", "core.hooksPath=/dev/null",
         "-c", "commit.gpgsign=false", "-c", "user.name=Academy Test",
         "-c", "user.email=academy-test@example.invalid", *args],
        stderr=subprocess.PIPE,
    ).decode().strip()


def commit(repo):
    git(repo, "add", "--all")
    git(repo, "commit", "-qm", "synthetic candidate fixture")
    return git(repo, "rev-parse", "HEAD")


def write(repo, name, content):
    path = repo / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return path


@contextmanager
def fixture():
    """An independent, tiny Git history; no production files or credentials."""
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        repo = root / "repo"
        repo.mkdir()
        git(repo, "init", "-q", "--template=")
        package = json.dumps({
            "name": "@witnessops/synthetic-candidate",
            "packageManager": "pnpm@9.15.4",
            "engines": {"node": ">=22.0.0 <23"},
        }).encode()
        files = {
            "package.json": package,
            "pnpm-lock.yaml": b"lockfileVersion: '9.0'\n",
            "pnpm-workspace.yaml": b"packages:\n  - apps/*\n",
            "apps/witnessops-academy/package.json": package,
            "apps/witnessops-academy/scripts/serve.mjs": b"export const fixture = true;\n",
            SERVER + "package.json": package,
            MCP + "package.json": package,
            PUBLIC + "index.html": b"<!doctype html><title>Synthetic lesson</title>\n",
            PUBLIC + "lesson-progress.mjs": b"export const fixture = true;\n",
            SERVER + "src/server.mjs": b"import './chat-engine.mjs';\n",
            SERVER + "src/chat-engine.mjs": b"export const fixture = true;\n",
            SERVER + "src/chat-store.mjs": b"export const fixture = true;\n",
            SERVER + "src/lesson-checks.mjs": b"export const fixture = true;\n",
            MCP + "src/server.mjs": b"import '../../witnessops-academy-server/src/chat-store.mjs';\n",
            MCP + "src/chat-view.html": b"<!doctype html><title>Synthetic chat</title>\n",
            MCP + "curriculum/lesson.json": b'{"synthetic":true}\n',
            SERVER + "migrations/006_academy_lesson_submissions.sql": b"-- synthetic review input\n",
            "deploy/academy/Caddyfile.academy": b"# synthetic review input\n",
        }
        for name, content in files.items():
            write(repo, name, content)
        source = commit(repo)
        git(repo, "update-ref", "refs/remotes/origin/main", source)
        yield repo, source, root


def unpack(data):
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as archive:
        return {member.name: archive.extractfile(member).read() for member in archive}


def digest(data):
    return hashlib.sha256(data).hexdigest()


class ReleaseCandidateTests(unittest.TestCase):
    def test_real_candidate_keeps_shared_imports_assets_and_public_files_together(self):
        repo = candidate.REPO_ROOT
        source = git(repo, "rev-parse", "HEAD")
        artifacts = candidate.assemble(repo, source, "validation")
        public = unpack(artifacts["academy-public.tar"])
        runtime = unpack(artifacts["academy-runtime-source.tar"])
        self.assertEqual(public, {
            name[len(PUBLIC):]: content for name, content in runtime.items()
            if name.startswith(PUBLIC)
        })
        for name in (
            "apps/witnessops-academy/scripts/serve.mjs",
            PUBLIC + "lessons/report-or-evidence/index.html",
            PUBLIC + "lesson-progress.mjs",
            SERVER + "src/lesson-client.js", SERVER + "src/lesson.css",
            SERVER + "src/chat-client.js", SERVER + "src/chat.css",
            SERVER + "src/account-client.js", SERVER + "src/invitation-client.js",
            SERVER + "src/draft-text.mjs", SERVER + "src/lesson-check-http.mjs",
            SERVER + "src/chat-store.mjs", MCP + "src/chat-view.html",
        ):
            self.assertIn(name, runtime)
        imports = re.compile(r"(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['\"](\.{1,2}/[^'\"]+)['\"]")
        for name, content in runtime.items():
            if name.endswith((".mjs", ".js")):
                for imported in imports.findall(content.decode("utf-8")):
                    resolved = posixpath.normpath(posixpath.join(posixpath.dirname(name), imported))
                    self.assertIn(resolved, runtime, f"{name} imports an omitted file: {imported}")
        manifest = json.loads(artifacts["candidate.json"])
        self.assertEqual(manifest["state"], "PR_VALIDATION_ONLY")
        self.assertEqual(manifest["host_binding"], "UNVERIFIED")
        self.assertEqual(manifest["production_apply"], "NOT_IMPLEMENTED")
        self.assertFalse(manifest["runtime"]["dependencies_bundled"])
        for name, record in manifest["artifacts"].items():
            self.assertEqual(record, {"bytes": len(artifacts[name]), "sha256": digest(artifacts[name])})

    def test_only_committed_allowed_blobs_enter_deterministic_artifacts(self):
        with fixture() as (repo, source, root):
            excluded = (
                "apps/witnessops-academy/docs/teacher-notes.md",
                SERVER + "test/fixtures/key.synthetic.json",
                SERVER + "keys/lesson1.real.json", SERVER + "db/operator.sql",
                SERVER + "scripts/migrate.sh", SERVER + "node_modules/probe/index.js",
                MCP + "test/private-fixture.json", "private/release-evidence.json",
            )
            marker = b"synthetic excluded material"
            for name in excluded:
                write(repo, name, marker)
            source = commit(repo)
            first = candidate.assemble(repo, source, "validation")
            write(repo, PUBLIC + "index.html", b"staged work must stay out")
            git(repo, "add", "--", PUBLIC + "index.html")
            write(repo, PUBLIC + "index.html", b"unstaged work must stay out")
            write(repo, SERVER + "src/untracked.mjs", b"untracked work must stay out")
            second = candidate.assemble(repo, source, "validation")
            self.assertEqual(first, second)
            runtime = unpack(second["academy-runtime-source.tar"])
            self.assertEqual(runtime[PUBLIC + "index.html"], b"<!doctype html><title>Synthetic lesson</title>\n")
            self.assertNotIn(SERVER + "src/untracked.mjs", runtime)
            self.assertTrue(set(excluded).isdisjoint(runtime))
            self.assertNotIn(marker, second["academy-runtime-source.tar"])
            self.assertNotIn(SERVER + "migrations/006_academy_lesson_submissions.sql", runtime)
            review = json.loads(second["candidate.json"])["review_prerequisites"]
            self.assertEqual(review[SERVER + "migrations/006_academy_lesson_submissions.sql"], {
                "sha256": digest(b"-- synthetic review input\n"),
                "acceptance": "NOT_ESTABLISHED_BY_PACKAGING",
            })

    def test_prepare_roundtrip_does_not_overwrite_existing_evidence(self):
        with fixture() as (repo, source, root):
            directory = root / "candidate"
            prepared = candidate.prepare(repo, source, "validation", directory)
            before = {path.name: path.read_bytes() for path in directory.iterdir()}
            result = candidate.verify(repo, source, "validation", directory, prepared["candidate_sha256"])
            self.assertTrue(result["verified"])
            self.assertEqual(result["production_apply"], "NOT_IMPLEMENTED")
            with self.assertRaises(FileExistsError):
                candidate.prepare(repo, source, "validation", directory)
            self.assertEqual(before, {path.name: path.read_bytes() for path in directory.iterdir()})

    def test_mixed_artifacts_fail_even_after_untrusted_checksums_are_rewritten(self):
        with fixture() as (repo, source, root):
            directory = root / "candidate"
            candidate.prepare(repo, source, "validation", directory)
            write(repo, PUBLIC + "index.html", b"a different committed lesson")
            other = candidate.assemble(repo, commit(repo), "validation")
            manifest = json.loads((directory / "candidate.json").read_bytes())
            for name in ("academy-runtime-source.tar", "academy-runtime-source.manifest.json"):
                (directory / name).write_bytes(other[name])
                manifest["artifacts"][name] = {"bytes": len(other[name]), "sha256": digest(other[name])}
            altered = json.dumps(manifest, sort_keys=True, separators=(",", ":")).encode() + b"\n"
            (directory / "candidate.json").write_bytes(altered)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, source, "validation", directory, digest(altered))

    def test_external_digest_source_and_mode_are_bound_to_the_candidate(self):
        with fixture() as (repo, source, root):
            directory = root / "candidate"
            prepared = candidate.prepare(repo, source, "validation", directory)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, source, "validation", directory, "0" * 64)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, source, "release", directory, prepared["candidate_sha256"])
            write(repo, PUBLIC + "index.html", b"different source")
            other_source = commit(repo)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, other_source, "validation", directory, prepared["candidate_sha256"])
            original = (directory / "candidate.json").read_bytes()
            for field, value in (("source_commit", other_source), ("state", "SOURCE_PREPARED"), ("source_tree", "0" * 40)):
                with self.subTest(field=field):
                    altered = json.loads(original)
                    altered[field] = value
                    data = json.dumps(altered, sort_keys=True, separators=(",", ":")).encode() + b"\n"
                    (directory / "candidate.json").write_bytes(data)
                    with self.assertRaises(candidate.ReleaseError):
                        candidate.verify(repo, source, "validation", directory, digest(data))

    def test_missing_or_additional_candidate_files_are_rejected(self):
        for change in ("missing", "extra"):
            with self.subTest(change=change), fixture() as (repo, source, root):
                directory = root / "candidate"
                prepared = candidate.prepare(repo, source, "validation", directory)
                if change == "missing":
                    (directory / "academy-public.manifest.json").unlink()
                else:
                    (directory / "unreviewed-key.json").write_bytes(b"synthetic")
                with self.assertRaises(candidate.ReleaseError):
                    candidate.verify(repo, source, "validation", directory, prepared["candidate_sha256"])

    def test_symlink_artifact_and_symlink_candidate_directory_are_rejected(self):
        with fixture() as (repo, source, root):
            directory = root / "candidate"
            prepared = candidate.prepare(repo, source, "validation", directory)
            alias = root / "candidate-link"
            alias.symlink_to(directory, target_is_directory=True)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, source, "validation", alias, prepared["candidate_sha256"])
            artifact = directory / "academy-runtime-source.tar"
            target = root / "same-bytes.tar"
            artifact.rename(target)
            artifact.symlink_to(target)
            with self.assertRaises(candidate.ReleaseError):
                candidate.verify(repo, source, "validation", directory, prepared["candidate_sha256"])

    @unittest.skipUnless(hasattr(os, "mkfifo"), "FIFO inputs require POSIX")
    def test_fifo_artifact_is_rejected_without_waiting_for_a_writer(self):
        with fixture() as (repo, source, root):
            directory = root / "candidate"
            prepared = candidate.prepare(repo, source, "validation", directory)
            artifact = directory / "academy-runtime-source.tar"
            artifact.unlink()
            os.mkfifo(artifact)
            code = (
                "import importlib.util,pathlib,sys;"
                "s=importlib.util.spec_from_file_location('candidate',sys.argv[1]);"
                "m=importlib.util.module_from_spec(s);s.loader.exec_module(m);"
                "m.verify(pathlib.Path(sys.argv[2]),sys.argv[3],'validation',"
                "pathlib.Path(sys.argv[4]),sys.argv[5])"
            )
            result = subprocess.run(
                [sys.executable, "-c", code, str(MODULE_PATH), str(repo), source,
                 str(directory), prepared["candidate_sha256"]],
                capture_output=True, text=True, timeout=10,
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("bounded regular file", result.stderr)

    def test_release_mode_requires_fetched_main_ancestry(self):
        with fixture() as (repo, source, root):
            self.assertEqual(json.loads(candidate.assemble(repo, source, "release")["candidate.json"])["state"], "SOURCE_PREPARED")
            write(repo, PUBLIC + "index.html", b"unmerged candidate")
            unmerged = commit(repo)
            self.assertEqual(json.loads(candidate.assemble(repo, unmerged, "validation")["candidate.json"])["state"], "PR_VALIDATION_ONLY")
            with self.assertRaises(candidate.ReleaseError):
                candidate.assemble(repo, unmerged, "release")
            git(repo, "update-ref", "refs/remotes/origin/main", unmerged)
            self.assertEqual(json.loads(candidate.assemble(repo, unmerged, "release")["candidate.json"])["source_commit"], unmerged)
            # An explicitly selected earlier main commit is also a valid source identity.
            candidate.assemble(repo, source, "release")

    def test_git_source_rejects_links_executables_and_nested_private_trees(self):
        for kind in ("symlink", "executable", "node_modules", "tests", "fixtures", "teacher", "secrets"):
            with self.subTest(kind=kind), fixture() as (repo, source, root):
                name = SERVER + "src/probe.mjs"
                if kind == "symlink":
                    (repo / name).symlink_to(root / "outside")
                elif kind == "executable":
                    write(repo, name, b"// executable fixture\n").chmod(0o755)
                else:
                    write(repo, SERVER + "src/" + kind + "/probe.mjs", b"// excluded fixture\n")
                source = commit(repo)
                with self.assertRaises(candidate.ReleaseError):
                    candidate.source_files(repo, source)

    def test_missing_required_assets_and_invalid_package_contracts_fail_closed(self):
        changes = (
            (MCP + "src/chat-view.html", None),
            (MCP + "curriculum/lesson.json", None),
            ("package.json", b"[]\n"),
            ("package.json", b'{"packageManager":"pnpm@10.0.0","engines":{"node":">=22.0.0 <23"}}\n'),
            (SERVER + "package.json", b'{"engines":{"node":">=24"}}\n'),
        )
        for name, content in changes:
            with self.subTest(path=name, content=content), fixture() as (repo, source, root):
                if content is None:
                    (repo / name).unlink()
                else:
                    write(repo, name, content)
                with self.assertRaises(candidate.ReleaseError):
                    candidate.assemble(repo, commit(repo), "validation")

    def test_source_must_be_an_exact_commit_and_mode_must_be_supported(self):
        with fixture() as (repo, source, root):
            blob = git(repo, "rev-parse", source + ":package.json")
            for invalid in ("HEAD", source[:12], blob):
                with self.subTest(source=invalid), self.assertRaises(candidate.ReleaseError):
                    candidate.assemble(repo, invalid, "validation")
            with self.assertRaises(candidate.ReleaseError):
                candidate.assemble(repo, source, "deploy")


if __name__ == "__main__":
    unittest.main()
