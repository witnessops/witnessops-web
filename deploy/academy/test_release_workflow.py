"""Exercise preparation authority with synthetic contexts, never Actions or hosts.

The mode guard is the workflow's actual shell, run with an inert downstream
marker. Source contracts cover the surrounding scheduler/admission wiring;
these tests do not simulate GitHub's scheduler or establish deployment authority.
Only Python's standard library and Bash are needed.
"""
from __future__ import annotations

import os
from pathlib import Path
import re
import subprocess
import tempfile
import textwrap
import unittest


ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/academy-release.yml"
MODE_STEP = "Bind preparation mode to the event"
ADMISSION_STEP = "Verify admission before package tooling or caches"
CANONICAL_WORKFLOW = (
    "witnessops/witnessops-web/.github/workflows/academy-release.yml@refs/heads/main"
)


def block(text: str, marker: str) -> str:
    """Read one explicitly indented section, without a YAML dependency."""
    lines = text.splitlines(keepends=True)
    matches = [index for index, line in enumerate(lines) if line.rstrip() == marker]
    if len(matches) != 1:
        raise AssertionError(f"expected one section: {marker.strip()}")
    start = matches[0] + 1
    indent = len(marker) - len(marker.lstrip())
    end = start
    while end < len(lines):
        line = lines[end]
        if line.strip() and len(line) - len(line.lstrip()) <= indent:
            break
        end += 1
    return "".join(lines[start:end])


def value(text: str, key: str, indent: int) -> str:
    matches = re.findall(rf"(?m)^{' ' * indent}{re.escape(key)}: *(.*)$", text)
    if len(matches) != 1:
        raise AssertionError(f"expected one value: {key}")
    return matches[0].split(" #", 1)[0].strip()


def steps(job: str) -> dict[str, str]:
    names = re.findall(r"(?m)^      - name: (.+)$", job)
    if len(set(names)) != len(names):
        raise AssertionError("duplicate step names")
    return {name: block(job, f"      - name: {name}") for name in names}


def script(step: str) -> str:
    run = value(step, "run", 8)
    if run in ("|", "|-", ">", ">-"):
        body = textwrap.dedent(block(step, f"        run: {run}"))
        return (" ".join(body.splitlines()) if run.startswith(">") else body).rstrip() + "\n"
    return run + "\n"


class PreparationModeExecutionTests(unittest.TestCase):
    def setUp(self) -> None:
        prepare = block(WORKFLOW.read_text(), "  prepare:")
        self.guard = script(steps(prepare)[MODE_STEP])
        self.assertNotIn("${{", self.guard, "contexts must enter through environment variables")

    def run_guard(self, changes: dict[str, str | None], expected: str | None) -> None:
        with tempfile.TemporaryDirectory(prefix="academy-mode-test-") as temporary:
            directory = Path(temporary)
            output = directory / "output"
            exported_environment = directory / "environment"
            evidence = directory / "evidence"
            marker = directory / "downstream"
            runtime_paths = {
                "CANDIDATE_DIR": str(directory / "candidate"),
                "EVIDENCE_DIR": str(evidence),
                "EXTRACTED_DIR": str(directory / "extracted"),
                "RUNTIME_DIR": str(directory / "runtime"),
                "BUNDLED_DIR": str(directory / "bundled"),
            }
            env = {
                "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
                "LC_ALL": "C",
                "GITHUB_REPOSITORY": "witnessops/witnessops-web",
                "GITHUB_EVENT_NAME": "workflow_dispatch",
                "GITHUB_REF": "refs/heads/main",
                "GITHUB_WORKFLOW_REF": CANONICAL_WORKFLOW,
                "GITHUB_WORKFLOW_SHA": "a" * 40,
                "EVENT_SHA": "a" * 40,
                "GITHUB_OUTPUT": str(output),
                "GITHUB_ENV": str(exported_environment),
                "TEST_DOWNSTREAM_MARKER": str(marker),
                **runtime_paths,
            }
            for key, changed in changes.items():
                if changed is None:
                    env.pop(key, None)
                else:
                    env[key] = changed
            result = subprocess.run(
                ["bash", "--noprofile", "--norc", "-c",
                 self.guard + 'printf "reached\\n" > "$TEST_DOWNSTREAM_MARKER"\n'],
                cwd=directory, env=env, text=True, capture_output=True, timeout=5,
            )
            if expected is None:
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertFalse(output.exists(), "rejected context emitted a preparation mode")
                self.assertFalse(exported_environment.exists(), "rejected context exported runtime paths")
                self.assertFalse(evidence.exists(), "rejected context created evidence")
                self.assertFalse(marker.exists(), "rejected context reached downstream work")
            else:
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertEqual(output.read_text(), f"mode={expected}\n")
                exports = exported_environment.read_text().splitlines()
                self.assertEqual(len(exports), len(runtime_paths), "runtime exports must be unique and bounded")
                self.assertEqual(dict(line.split("=", 1) for line in exports), runtime_paths)
                self.assertTrue(evidence.is_dir())
                self.assertEqual(marker.read_text(), "reached\n")

    def test_pull_request_is_validation_even_with_main_workflow_identity(self) -> None:
        for ref, workflow in (
            ("refs/pull/42/merge", CANONICAL_WORKFLOW.replace("refs/heads/main", "refs/pull/42/merge")),
            ("refs/heads/main", CANONICAL_WORKFLOW),
        ):
            with self.subTest(ref=ref):
                self.run_guard({"GITHUB_EVENT_NAME": "pull_request", "GITHUB_REF": ref,
                                "GITHUB_WORKFLOW_REF": workflow}, "validation")

    def test_canonical_main_dispatch_is_release_preparation(self) -> None:
        self.run_guard({}, "release")

    def test_dispatch_from_non_main_ref_is_rejected(self) -> None:
        for ref in ("refs/heads/topic", "refs/tags/main", "refs/pull/42/merge", "", None):
            with self.subTest(ref=ref):
                self.run_guard({"GITHUB_REF": ref}, None)

    def test_foreign_or_missing_repository_is_rejected_for_both_modes(self) -> None:
        for event in ("pull_request", "workflow_dispatch"):
            for repository in ("other/witnessops-web", "witnessops/witnessops-web-copy", "", None):
                with self.subTest(event=event, repository=repository):
                    self.run_guard({"GITHUB_EVENT_NAME": event, "GITHUB_REPOSITORY": repository}, None)

    def test_dispatch_requires_the_canonical_main_workflow(self) -> None:
        for reference in (
            CANONICAL_WORKFLOW.replace("refs/heads/main", "refs/heads/topic"),
            CANONICAL_WORKFLOW.replace("refs/heads/main", "refs/tags/main"),
            CANONICAL_WORKFLOW.replace("academy-release.yml", "another-workflow.yml"),
            CANONICAL_WORKFLOW.replace("witnessops/witnessops-web", "other/witnessops-web"),
            "", None,
        ):
            with self.subTest(reference=reference):
                self.run_guard({"GITHUB_WORKFLOW_REF": reference}, None)

    def test_dispatch_rejects_mismatched_or_missing_workflow_and_event_sha(self) -> None:
        for key in ("GITHUB_WORKFLOW_SHA", "EVENT_SHA"):
            for sha in ("b" * 40, "", None):
                with self.subTest(key=key, sha=sha):
                    self.run_guard({key: sha}, None)

    def test_other_events_cannot_prepare(self) -> None:
        for event in ("push", "pull_request_target", "workflow_call", "workflow_run", "schedule", "", None):
            with self.subTest(event=event):
                self.run_guard({"GITHUB_EVENT_NAME": event}, None)


class PreparationWorkflowContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self.workflow = WORKFLOW.read_text()
        self.prepare = block(self.workflow, "  prepare:")
        self.steps = steps(self.prepare)

    def test_runner_paths_use_step_env_and_job_env_uses_supported_contexts(self) -> None:
        job_env = block(self.prepare, "    env:")
        for expression in re.findall(r"\$\{\{(.*?)\}\}", job_env, re.DOTALL):
            self.assertNotRegex(expression, r"\b(?:runner|job|steps|env)\b",
                                "job env cannot reference step/runtime contexts")
        binding_env = block(self.steps[MODE_STEP], "        env:")
        for name, suffix in {
            "CANDIDATE_DIR": "academy-source-candidate",
            "EVIDENCE_DIR": "academy-source-evidence",
            "EXTRACTED_DIR": "academy-runtime-source",
            "RUNTIME_DIR": "academy-runtime-candidate",
            "BUNDLED_DIR": "academy-runtime-extracted",
        }.items():
            with self.subTest(path=name):
                self.assertNotRegex(job_env, rf"(?m)^\s*{name}:")
                self.assertEqual(value(binding_env, name, 10), "${{ runner.temp }}/" + suffix)

    def test_only_read_permissions_and_no_host_or_secret_authority(self) -> None:
        declarations = re.findall(r"(?m)^( *)permissions: *(.*)$", self.workflow)
        self.assertTrue(declarations)
        for indent, inline in declarations:
            self.assertEqual(inline, "", "shorthand permissions need explicit review")
            permissions = block(self.workflow, f"{indent}permissions:")
            self.assertEqual(textwrap.dedent(permissions).strip(), "contents: read")
        self.assertEqual(set(re.findall(r"(?m)^  ([\w-]+):", block(self.workflow, "jobs:"))),
                         {"supply-chain", "prepare"})
        self.assertNotRegex(self.workflow, r"(?m)^\s*(?:environment|id-token|secrets):")
        self.assertNotRegex(self.workflow, r"\bsecrets(?:\.|\[)")
        self.assertNotRegex(self.workflow, r"ACTIONS_ID_TOKEN_|AWS_(?:ACCESS_KEY|SECRET|ROLE_ARN)")
        commands = "\n".join(script(body) for body in self.steps.values()
                             if re.search(r"(?m)^        run:", body))
        self.assertNotRegex(commands, r"\b(?:aws|ssh|scp|sftp|rsync|kubectl|helm|terraform|"
                                     r"ansible(?:-playbook)?|systemctl|sudo|psql|pg_restore)\b")
        self.assertNotRegex(commands, r"(?:migrate\.sh|gh\s+(?:api|release)|curl\s|wget\s)")

    def test_external_actions_are_pinned_and_limited_to_preparation(self) -> None:
        references = re.findall(r"(?m)^\s*uses:\s+([^\s#]+)", self.workflow)
        self.assertTrue(references)
        allowed = {"actions/checkout", "pnpm/action-setup", "actions/setup-node", "actions/upload-artifact"}
        for reference in references:
            with self.subTest(reference=reference):
                if reference.startswith("./"):
                    self.assertEqual(reference, "./.github/workflows/supply-chain-gate.yml")
                else:
                    self.assertRegex(reference, r"^[^@]+@[0-9a-f]{40}$")
                    self.assertIn(reference.split("@", 1)[0], allowed)

    def test_existing_admission_gate_binds_the_exact_event_and_lockfile(self) -> None:
        gate = block(self.workflow, "  supply-chain:")
        self.assertEqual(value(gate, "uses", 4), "./.github/workflows/supply-chain-gate.yml")
        self.assertEqual(value(gate, "checkout_ref", 6), "${{ github.sha }}")
        base = value(gate, "base_ref", 6)
        self.assertIn("github.event.pull_request.base.sha", base)
        self.assertIn("format('{0}^', github.sha)", base)
        self.assertEqual(value(self.prepare, "needs", 4), "supply-chain")
        self.assertNotRegex(self.prepare, r"(?:continue-on-error:|always\(\)|failure\(\)|cancelled\(\))")
        admission = self.steps[ADMISSION_STEP]
        self.assertNotRegex(admission, r"(?m)^        if:")
        self.assertEqual(script(admission).strip(), "python3 tools/supply-chain-gate/verify_install_admission.py")
        for key, expression in {
            "ADMISSION_RESULT": "needs.supply-chain.result",
            "ADMISSION_STATUS": "needs.supply-chain.outputs.status",
            "ADMITTED_SHA": "needs.supply-chain.outputs.commit_sha",
        }.items():
            self.assertEqual(value(admission, key, 10), "${{ " + expression + " }}")
        self.assertEqual(value(self.prepare, "EVENT_SHA", 6), "${{ github.sha }}")
        self.assertEqual(value(self.prepare, "ADMITTED_LOCK_SHA256", 6),
                         "${{ needs.supply-chain.outputs.lockfile_sha256 }}")

    def test_exact_checkout_and_both_guards_precede_package_tools_or_cache(self) -> None:
        names = list(self.steps)
        checkout = self.steps["Check out the exact admitted event"]
        self.assertEqual(value(checkout, "ref", 10), "${{ github.sha }}")
        self.assertEqual(value(checkout, "fetch-depth", 10), "0")
        self.assertEqual(value(checkout, "persist-credentials", 10), "false")
        self.assertEqual(names[:3], ["Check out the exact admitted event", ADMISSION_STEP, MODE_STEP])
        for index, (name, body) in enumerate(self.steps.items()):
            if re.search(r"(?:uses: (?:pnpm/|actions/(?:setup-node|cache))|\bcache:|\bpnpm )", body):
                with self.subTest(step=name):
                    self.assertGreater(index, names.index(MODE_STEP))
        self.assertEqual(script(self.steps["Install admitted dependencies"]).strip(),
                         "pnpm install --frozen-lockfile")

    def test_pr_evidence_is_separate_from_guarded_source_artifact_retention(self) -> None:
        uploads = [body for body in self.steps.values() if "uses: actions/upload-artifact@" in body]
        self.assertEqual(len(uploads), 3)
        evidence = self.steps["Retain validation evidence"]
        candidate = self.steps["Retain merged-main source artifacts"]
        self.assertEqual(value(evidence, "path", 10), "${{ env.EVIDENCE_DIR }}")
        self.assertEqual(value(candidate, "path", 10), "${{ env.CANDIDATE_DIR }}")
        self.assertEqual(value(candidate, "if", 8),
                         "github.event_name == 'workflow_dispatch' && steps.context.outputs.mode == 'release'")
        package = self.steps["Prepare and verify exact source artifacts"]
        self.assertEqual(value(package, "PREPARATION_MODE", 10), "${{ steps.context.outputs.mode }}")
        commands = script(package)
        self.assertIn("release_candidate.py package", commands)
        self.assertIn("release_candidate.py verify", commands)
        self.assertEqual(commands.count('--source-commit "$EVENT_SHA" --mode "$PREPARATION_MODE"'), 2)
        self.assertIn('--candidate-sha256 "$digest"', commands)
        self.assertLess(commands.index("release_candidate.py verify"), commands.index("archive.extractall"))
        self.assertIn('os.environ["ADMITTED_LOCK_SHA256"]', commands)
        self.assertNotIn("actions/download-artifact", self.workflow)

    def test_complete_runtime_is_verified_and_extracted_before_retention(self) -> None:
        names = list(self.steps)
        package_name = "Package and verify the complete installed runtime"
        smoke_name = "Validate imports and assets from the final extracted bundle"
        package = script(self.steps[package_name])
        self.assertLess(names.index("Validate isolated production dependency installation"), names.index(package_name))
        self.assertLess(names.index(package_name), names.index(smoke_name))
        self.assertLess(names.index(smoke_name), names.index("Retain merged-main runtime artifacts"))
        for operation in ("package", "verify", "extract"):
            self.assertIn(f"runtime_candidate.py {operation}", package)
        self.assertLess(package.index("runtime_candidate.py verify"), package.index("runtime_candidate.py extract"))
        self.assertEqual(package.count('--source-commit "$EVENT_SHA" --mode "$PREPARATION_MODE"'), 3)
        self.assertEqual(package.count('--candidate-sha256 "$digest"'), 2)
        self.assertIn('--source-candidate-sha256 "$source_digest"', package)
        self.assertIn('--destination "$BUNDLED_DIR"', package)
        self.assertIn('runtime_source_smoke.mjs "$BUNDLED_DIR" --bundled', script(self.steps[smoke_name]))
        retained = self.steps["Retain merged-main runtime artifacts"]
        self.assertEqual(value(retained, "if", 8),
                         "github.event_name == 'workflow_dispatch' && steps.context.outputs.mode == 'release'")
        self.assertEqual(value(retained, "path", 10), "${{ env.RUNTIME_DIR }}")

    def test_preparation_changes_trigger_validation_and_academy_e2e(self) -> None:
        triggers = block(self.workflow, "on:")
        self.assertEqual(set(re.findall(r"(?m)^  ([\w-]+):", triggers)), {"pull_request", "workflow_dispatch"})
        for path in (WORKFLOW, ROOT / ".github/workflows/academy-e2e.yml"):
            with self.subTest(workflow=path.name):
                pull_request = block(block(path.read_text(), "on:"), "  pull_request:")
                paths = re.findall(r'(?m)^      - "([^"]+)"$', pull_request)
                self.assertIn(".github/workflows/academy-release.yml", paths)
                self.assertIn("deploy/academy/**", paths)


if __name__ == "__main__":
    unittest.main()
