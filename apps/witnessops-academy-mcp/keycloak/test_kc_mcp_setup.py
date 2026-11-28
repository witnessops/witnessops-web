import importlib.util
import os
import pathlib
import sys
import unittest


HERE = pathlib.Path(__file__).resolve().parent
os.environ.setdefault("KC_ADMIN_BASE_URL", "http://127.0.0.1:18080")
os.environ.setdefault("ACADEMY_PUBLIC_ORIGIN", "http://127.0.0.1:13000")
os.environ.setdefault("MCP_RESOURCE_URL", "http://127.0.0.1:13002/mcp")

SPEC = importlib.util.spec_from_file_location("academy_kc_mcp_setup", HERE / "kc_mcp_setup.py")
MODULE = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = MODULE
SPEC.loader.exec_module(MODULE)


class ScopeApi:
    def __init__(self, include_offline=True):
        self.scopes = {
            "basic": "scope-basic",
            "academy-mcp": "scope-academy",
            "profile": "scope-profile",
            "address": "scope-address",
        }
        if include_offline:
            self.scopes["offline_access"] = "scope-offline"
        self.defaults = {"basic", "profile", "offline_access"} if include_offline else {"basic", "profile"}
        self.optionals = {"academy-mcp", "address"}
        self.mutations = []

    def __call__(self, method, path, body=None, token=None):
        del body, token
        if method == "GET" and path.endswith("/client-scopes") and "/clients/" not in path:
            return 200, [{"name": name, "id": scope_id} for name, scope_id in self.scopes.items()]
        if method == "GET" and path.endswith("/default-client-scopes"):
            return 200, [{"name": name, "id": self.scopes[name]} for name in sorted(self.defaults)]
        if method == "GET" and path.endswith("/optional-client-scopes"):
            return 200, [{"name": name, "id": self.scopes[name]} for name in sorted(self.optionals)]
        parts = path.split("/")
        scope_id = parts[-1]
        name = next(name for name, value in self.scopes.items() if value == scope_id)
        target = self.defaults if "default-client-scopes" in path else self.optionals
        if method == "DELETE":
            target.discard(name)
        elif method == "PUT":
            target.add(name)
        else:
            raise AssertionError((method, path))
        self.mutations.append((method, path))
        return 204, None


class ClientScopeTests(unittest.TestCase):
    def test_rejects_business_client_id_collision_before_setup(self):
        with self.assertRaisesRegex(SystemExit, "must be distinct"):
            MODULE.validate_profile_client_ids("same-client", "same-client")
        with self.assertRaisesRegex(SystemExit, "must be distinct"):
            MODULE.validate_profile_client_ids(" same-client ", "same-client")

    def test_profile_client_ids_are_trimmed_and_reject_empty_or_list_values(self):
        self.assertEqual(
            MODULE.validate_profile_client_ids(" full-client ", " business-client "),
            ("full-client", "business-client"),
        )
        for full, business in [
            ("", "business-client"),
            ("full-client", "   "),
            ("full-client,other", "business-client"),
            ("full-client", "business-client,other"),
        ]:
            with self.assertRaisesRegex(SystemExit, "one exact OAuth client ID"):
                MODULE.validate_profile_client_ids(full, business)

    def test_business_client_is_separate_public_pkce_client(self):
        representation = MODULE.public_client(
            MODULE.BUSINESS_CLIENT_ID,
            "Restricted",
            ["https://chatgpt.com/connector_platform_oauth_redirect"],
        )
        self.assertEqual(representation["clientId"], "academy-chatgpt-business")
        self.assertTrue(representation["publicClient"])
        self.assertEqual(representation["attributes"]["pkce.code.challenge.method"], "S256")
        self.assertFalse(representation["directAccessGrantsEnabled"])
        self.assertEqual(representation["redirectUris"], ["https://chatgpt.com/connector_platform_oauth_redirect"])

    def test_reconciles_exact_default_and_optional_scopes(self):
        api = ScopeApi()
        original = MODULE.req
        MODULE.req = api
        try:
            MODULE.set_client_scopes("access", "client", ["basic", "academy-mcp"], ["offline_access"])
        finally:
            MODULE.req = original
        self.assertEqual(api.defaults, {"basic", "academy-mcp"})
        self.assertEqual(api.optionals, {"offline_access"})

    def test_missing_offline_scope_fails_before_mutation(self):
        api = ScopeApi(include_offline=False)
        original = MODULE.req
        MODULE.req = api
        try:
            with self.assertRaisesRegex(SystemExit, "client scope missing offline_access"):
                MODULE.set_client_scopes("access", "client", ["basic", "academy-mcp"], ["offline_access"])
        finally:
            MODULE.req = original
        self.assertEqual(api.mutations, [])

    def test_rejects_duplicate_or_overlapping_scope_contracts(self):
        api = ScopeApi()
        original = MODULE.req
        MODULE.req = api
        try:
            with self.assertRaisesRegex(SystemExit, "must not contain duplicates"):
                MODULE.set_client_scopes("access", "client", ["basic", "basic"])
            with self.assertRaisesRegex(SystemExit, "cannot be both default and optional"):
                MODULE.set_client_scopes("access", "client", ["basic"], ["basic"])
        finally:
            MODULE.req = original
        self.assertEqual(api.mutations, [])


if __name__ == "__main__":
    unittest.main()
