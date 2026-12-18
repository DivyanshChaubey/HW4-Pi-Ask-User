import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { Agent } from "@mariozechner/pi-agent-core";
import { registerFauxProvider, fauxAssistantMessage, fauxToolCall } from "@mariozechner/pi-ai";
import { discoverAndLoadExtensions, wrapRegisteredTool } from "@mariozechner/pi-coding-agent";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const loaded = await discoverAndLoadExtensions(["./ask-user.js"], cwd, cwd + ".demo-config");
if (loaded.errors.length) throw new Error(loaded.errors[0].error);
const tool = loaded.extensions.find(e => e.path === cwd + "ask-user.js").tools.get("ask_user");
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const ui = {
  async select(title, labels, { signal }) {
    console.log(title);
    labels.forEach((s, i) => console.log("  " + (i === labels.length - 1 ? (i+1) + ". " : "") + s));
    const key = await terminal.question("Choice (Enter to cancel) > ", { signal });
    return labels[Number(key) - 1];
  },
  input: (title, _, opts) => terminal.question(title + " > ", opts)
};

// Only the model is scripted. Pi dispatches the tool and supplies the next turn.
const provider = registerFauxProvider();
const options = ["Access restored", "Account locked", "Still unable to connect"];
provider.setResponses([
  fauxAssistantMessage(fauxToolCall("ask_user", {
    question: "Alex, what happened after signing in again?", options
  }), { stopReason: "toolUse" }),
  ({ messages }) => {
    const last = messages.at(-1);
    if (last.role !== "toolResult" || last.isError) throw new Error(JSON.stringify(last.content));
    const { status, answer } = JSON.parse(last.content[0].text);
    const next = status !== "answered" ? "OPEN | Wait for Alex. No confirmation received."
      : answer === options[0] ? "RESOLVED | Alex confirmed VPN access."
      : answer === options[1] ? "OPEN | Route to Identity Support for account recovery."
      : "OPEN | Send to Network Support for review.";
    return fauxAssistantMessage(next);
  }
]);
const agent = new Agent({ initialState: {
  model: provider.getModel(),
  tools: [wrapRegisteredTool(tool, { createContext: () => ({ hasUI: true, ui }) })]
}});
agent.subscribe(event => {
  if (event.type === "tool_execution_start") console.log("Pi calls " + event.toolName);
  if (event.type === "tool_execution_end") console.log("Tool result > " + event.result.content[0].text);
});
const task = "Review Alex's expired VPN sign-in. Close only if access is restored.";
try {
  console.log("VPN ticket 1042 | Pi offline demo | scripted model");
  console.log("Task > " + task);
  await agent.prompt(task);
  console.log("Agent > " + agent.state.messages.at(-1).content[0].text);
} finally {
  terminal.close();
  provider.unregister();
}
