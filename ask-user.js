import { Type } from "typebox";

export default function register(pi) {
  pi.registerTool({
    name: "ask_user",
    label: "Ask user",
    description: "Ask one important unresolved question before proceeding. Offer optional choices or accept free text. Never request secrets. Only an answered result permits using the answer. Otherwise pause the dependent task.",
    parameters: Type.Object({
      question: Type.String({ pattern: "\\S" }),
      options: Type.Optional(Type.Array(Type.String({ pattern: "\\S" })))
    }),

    async execute(_id, { question, options = [] }, signal, _update, ctx) {
      function result(status, answer = null, source = null) {
        const details = { status, answer, source };
        return { content: [{ type: "text", text: JSON.stringify(details) }], details };
      }

      if (signal?.aborted) return result("cancelled");
      if (!ctx.hasUI || !ctx.ui) return result("unavailable");

      const choices = [...new Set(options.map(s => s.trim()).filter(Boolean))];
      const title = question.trim();
      const dialog = { signal };
      try {
        if (choices.length) {
          // Number the labels so a real option can never collide with the action.
          const labels = choices.map((s, i) => (i + 1) + ". " + s);
          const other = "Write my own answer";
          if (!ctx.ui.select) return result("unavailable");
          const selected = await ctx.ui.select(title, [...labels, other], dialog);
          if (signal?.aborted || !selected) return result("cancelled");
          if (selected !== other) {
            const index = labels.indexOf(selected);
            if (index < 0) return result("cancelled");
            return result("answered", choices[index], "option");
          }
        }
        if (!ctx.ui.input) return result("unavailable");
        const answer = await ctx.ui.input(title, "Your answer", dialog);
        if (signal?.aborted || !answer?.trim()) return result("cancelled");
        return result("answered", answer.trim(), "custom");
      } catch (err) {
        if (signal?.aborted || err?.name === "AbortError") return result("cancelled");
        throw err;
      }
    }
  });
}
