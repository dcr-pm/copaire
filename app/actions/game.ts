"use server";

import { refresh } from "next/cache";
import { requireHousehold } from "@/lib/data/household";
import { saveGameSettings, setCompetition } from "@/lib/data/settings";
import { UserFacingError } from "@/lib/data/types";
import { parseGameSettings } from "@/lib/validation";
import { attempt, type ActionResult } from "./result";

export async function setCompetitionAction(on: boolean): Promise<ActionResult> {
  const result = await attempt(async () => {
    await setCompetition(await requireHousehold(), on);
    return undefined;
  });
  refresh();
  return result;
}

export type GameFormState = { error: string | null; saved: string | null };

export async function saveGameSettingsAction(_prev: GameFormState, formData: FormData): Promise<GameFormState> {
  const result = await attempt(async () => {
    const parsed = parseGameSettings({
      weeklyGoal: formData.get("weeklyGoal"),
      lateWindowMinutes: formData.get("lateWindowMinutes"),
      demeritsOn: formData.get("demeritsOn"),
      split: formData.get("split"),
    });
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    await saveGameSettings(await requireHousehold(), parsed.value);
    return "Game settings saved.";
  });
  refresh();
  return result.ok ? { error: null, saved: result.value } : { error: result.error, saved: null };
}
