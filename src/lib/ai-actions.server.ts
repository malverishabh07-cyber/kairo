import { askForJson } from "./ai-generate.server";
import { parseAssistantAction, type AssistantAction } from "./assistant-action-types";

const SYSTEM = `You route student requests to the Kairo app's existing capabilities.
Reply with JSON only: {"action": null} or {"action": {...}}.

Allowed actions (nothing else exists — never invent one):
1 {"kind":"create_task","title":string,"hours":number|null,"due_date":"YYYY-MM-DD"|null,"priority":"low"|"medium"|"high"}
2 {"kind":"create_plan","title":string,"subject":string|null,"goal":string|null,"start_date":"YYYY-MM-DD"|null,"end_date":"YYYY-MM-DD"|null,"tasks":[3-10 short task titles]}
3 {"kind":"generate_quiz","subject":string,"topic":string,"difficulty":"easy"|"medium"|"hard","count":3-10}
4 {"kind":"generate_roadmap","goal":string,"horizon":string,"level":string}

Return an action ONLY when the user clearly asks the app to create/add/generate something.
Questions, explanations, summaries and general advice return {"action": null}.`;

/** Decides whether a chat turn should also perform a real action in the app. */
export async function detectAssistantAction(
  prompt: string,
  contextText: string,
  today: string,
): Promise<AssistantAction | null> {
  const parsed = (await askForJson(
    SYSTEM,
    `Today is ${today}. User message: """${prompt}"""${
      contextText ? `\n\nAttached document excerpt:\n"""${contextText.slice(0, 4000)}"""` : ""
    }`,
  )) as { action?: unknown } | null;
  return parseAssistantAction(parsed?.action);
}
