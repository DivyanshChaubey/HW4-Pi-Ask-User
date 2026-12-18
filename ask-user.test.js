import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import register from "./ask-user.js";

let tool;
register({ registerTool(definition) { tool = definition; } });
const options = ["Keep open", "Close"];
async function ask(ui, choices = options, signal, hasUI = true) {
  const response = await tool.execute("id", { question: "Next step?", options: choices },
    signal, undefined, { ui, hasUI });
  assert.deepEqual(JSON.parse(response.content[0].text), response.details);
  return response.details;
}
const cancelled = { status: "cancelled", answer: null, source: null };

test("Returns the selected option without the menu number", async () => {
  const result = await ask({ select: (title, labels) => {
    assert.equal(title, "Next step?");
    assert.deepEqual(labels, ["1. Keep open", "2. Close", "Write my own answer"]);
    return labels[1];
  }});
  assert.deepEqual(result, { status: "answered", answer: "Close", source: "option" });
});
test("Accepts a custom answer from the menu", async () => {
  const result = await ask({ select: (_, labels) => labels.at(-1), input: () => "  Escalate " });
  assert.deepEqual(result, { status: "answered", answer: "Escalate", source: "custom" });
});
test("Asks directly when there are no choices", async () => {
  assert.equal((await ask({ input: () => "Tomorrow" }, [])).answer, "Tomorrow");
});
test("Cancelling the menu stops the prompt", async () => {
  assert.deepEqual(await ask({ select: () => undefined, input: assert.fail }), cancelled);
});
test("Empty, blank and dismissed answers cancel", async () => {
  for (const value of ["", "   ", undefined]) {
    assert.deepEqual(await ask({ select: (_, labels) => labels.at(-1), input: () => value }), cancelled);
  }
});
test("No interactive UI returns unavailable without prompting", async () => {
  const result = await ask({ select: assert.fail }, options, undefined, false);
  assert.deepEqual(result, { status: "unavailable", answer: null, source: null });
  assert.equal((await ask({})).status, "unavailable");
});
test("An abort discards a late selection", async () => {
  const controller = new AbortController();
  const result = await ask({ select: (_, labels, { signal }) => {
    assert.equal(signal, controller.signal);
    controller.abort();
    return labels[0];
  }}, options, controller.signal);
  assert.deepEqual(result, cancelled);
});
test("A choice can share the custom action name", async () => {
  const result = await ask({ select: (_, labels) => labels[0] }, ["Write my own answer"]);
  assert.equal(result.source, "option");
});
test("Pi loads the extension and acts on the returned answer", { timeout: 15000 }, async t => {
  const child = spawn(process.execPath, ["demo.js"], { signal: t.signal });
  let output = "";
  child.stderr.pipe(process.stderr);
  child.stdout.on("data", chunk => {
    output += chunk;
    if (output.endsWith("cancel) > ")) child.stdin.end("1\n");
  });
  const [code] = await once(child, "close");
  assert.equal(code, 0, output);
  assert.match(output, /Pi calls ask_user/);
  assert.match(output, /Agent > RESOLVED .*confirmed VPN access/);
});
