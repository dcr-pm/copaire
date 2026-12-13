"use server";

import { redirect } from "next/navigation";
import { requireHousehold } from "@/lib/data/household";
import { addReward, claimReward, claimTopPrize, removeReward, sayThanks, undoClaim, updateReward } from "@/lib/data/rewards";
import { refresh } from "next/cache";
import { UserFacingError } from "@/lib/data/types";
import { parseGift, parseReward, parseRewardTitle } from "@/lib/rewards";
import { attempt } from "./result";

export type RewardFormState = { error: string | null; key: number };

/**
 * One action for the rewards screen. The submit button's value says what to do.
 * Success goes back to the screen with a short note, since the form that sent it may be gone
 * (a removed reward, an undone claim). A claim opens the celebration.
 */
export async function rewardAction(_prev: RewardFormState, formData: FormData): Promise<RewardFormState> {
  const [op, id] = String(formData.get("op") ?? "").split(":");
  const result = await attempt(async (): Promise<string> => {
    const household = await requireHousehold();
    switch (op) {
      case "add": {
        const r = parseReward({ title: formData.get("title"), tier: formData.get("tier") });
        if (!r.ok) throw new UserFacingError(r.error);
        await addReward(household, r.value.title, r.value.tier);
        return "done=added";
      }
      case "save": {
        const r = parseReward({ title: formData.get("title"), tier: formData.get("tier") });
        if (!r.ok) throw new UserFacingError(r.error);
        await updateReward(id, r.value.title, r.value.tier);
        return "done=saved";
      }
      case "remove":
        await removeReward(id);
        return "done=removed";
      case "claim": {
        const c = await claimReward(household, id);
        return `claim=${c.id}`;
      }
      case "claim-top": {
        const t = parseRewardTitle(formData.get("title"));
        if (!t.ok) throw new UserFacingError("Write down what you'd like.");
        const c = await claimTopPrize(household, t.value);
        return `claim=${c.id}`;
      }
      case "undo":
        await undoClaim(id);
        return "done=undone";
      default:
        throw new UserFacingError("Something went wrong. Refresh the page and try again.");
    }
  });
  if (!result.ok) return { error: result.error, key: Date.now() };
  redirect(`/rewards?${result.value}`);
}

export type ThanksState = { error: string | null; sent: string | null };

/** Thanks for a treat the other parent earned, with an optional gift. */
export async function thanksAction(_prev: ThanksState, formData: FormData): Promise<ThanksState> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const gift = parseGift(formData.get("gift"));
    if (!gift.ok) throw new UserFacingError(gift.error);
    await sayThanks(household, String(formData.get("claim") ?? ""), gift.value);
    return gift.value ? "Gift sent. They'll see it next time they open Copaire." : "Thanks sent.";
  });
  if (!result.ok) return { error: result.error, sent: null };
  refresh();
  return { error: null, sent: result.value };
}
