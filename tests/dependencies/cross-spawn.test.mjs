import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const rootRequire = createRequire(new URL("../../package.json", import.meta.url));
const academyRequire = createRequire(new URL("../../apps/witnessops-academy-mcp/package.json", import.meta.url));
const webRequire = createRequire(new URL("../../apps/witnessops-web/package.json", import.meta.url));
const consumers = [
  ["Academy MCP", createRequire(academyRequire.resolve("@modelcontextprotocol/sdk/server/mcp.js"))],
  ["Public MCP", createRequire(webRequire.resolve("@modelcontextprotocol/sdk/server/mcp.js"))],
  ["ESLint", createRequire(rootRequire.resolve("eslint/package.json"))],
];

for (const [name, consumerRequire] of consumers) {
  const crossSpawn = consumerRequire("cross-spawn");
  const dependencyRequire = createRequire(consumerRequire.resolve("cross-spawn"));
  const escape = dependencyRequire("./lib/util/escape.js");

  // Exercise the installed Windows serializer on every host; this does not run cmd.exe.
  test(`${name}: Windows arguments preserve backslash runs at quote boundaries`, () => {
    assert.equal(
      escape.argument(`x${"\\".repeat(2)}" --write`),
      `^"x${"\\".repeat(5)}^"^ --write^"`,
    );
    assert.equal(
      escape.argument(`C:\\work${"\\".repeat(2)}`),
      `^"C:\\work${"\\".repeat(4)}^"`,
    );
  });

  test(`${name}: Windows command serialization rejects CR and LF`, () => {
    for (const separator of ["\r", "\n", "\r\n"]) {
      assert.throws(() => escape.command(`tool${separator}other`), TypeError);
      assert.throws(() => escape.argument(`value${separator}other`), TypeError);
    }
  });

  test(`${name}: batch arguments keep injected quotes balanced and neutralize expansion`, () => {
    assert.equal(
      escape.batchArgument('" & echo sentinel & "'),
      '""" & echo sentinel & """',
    );
    assert.equal(escape.batchArgument("%PAYLOAD%"), '"%%cd:~,%PAYLOAD%%cd:~,%"');
  });

  test(`${name}: a real subprocess receives each ordinary argument unchanged`, () => {
    const args = ["plain", "two words", "", 'a"b', "C:\\work\\\\", "& | %PATH% !name!"];
    const result = crossSpawn.sync(
      process.execPath,
      ["-e", "process.stdout.write(JSON.stringify(process.argv.slice(1)))", "--", ...args],
      { encoding: "utf8", shell: false, windowsHide: true, timeout: 5000 },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), args);
  });
}
