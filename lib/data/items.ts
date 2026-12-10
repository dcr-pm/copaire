import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryKey } from "@/lib/categories";
import { ITEM_COLUMNS, resolve } from "./occurrences";
import { parseOccurrenceKey, seriesOccurrenceStart, type ItemRecord, type OccurrenceRef, type Planned } from "@/lib/occurrences";
import { formatRule, parseRule, type Rule } from "@/lib/recurrence";
import { addDays, localDate } from "@/lib/time";
import { getSession } from "./session";
import { UserFacingError, type Household, type Occurrence } from "./types";

export type NewItem = {
  category: CategoryKey;
  title: string | null;
  childIds: string[];
  startsAt: Date;
  responsibleMemberId: string | null;
  note: string | null;
  /** Repeat weekly on these days, or null for a one-off item. */
  rule: Rule | null;
};

export type Scope = "one" | "future";

const GONE = "That item no longer exists. Refresh the page to see the latest.";

async function client(): Promise<SupabaseClient> {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

function itemFields(input: NewItem) {
  return {
    category: input.category,
    title: input.title,
    child_ids: input.childIds,
    starts_at: input.startsAt.toISOString(),
    responsible_member_id: input.responsibleMemberId,
    note: input.note,
  };
}

/** Adds a one-off item, or a series when `rule` is set. */
export async function createItem(household: Household, input: NewItem): Promise<void> {
  const supabase = await client();
  const { error } = await supabase.from("item").insert({
    family_id: household.family.id,
    ...itemFields(input),
    recurrence_rule: input.rule ? formatRule(input.rule) : null,
    created_by: household.me.id,
  });
  if (error) throw new Error("Could not save item");
}

async function getItem(supabase: SupabaseClient, household: Household, id: string): Promise<ItemRecord | null> {
  const { data, error } = await supabase
    .from("item")
    .select(ITEM_COLUMNS)
    .eq("id", id)
    .eq("family_id", household.family.id)
    .maybeSingle();
  if (error) throw new Error("Could not load item");
  return data as ItemRecord | null;
}

async function getSeries(supabase: SupabaseClient, household: Household, id: string): Promise<ItemRecord> {
  const s = await getItem(supabase, household, id);
  if (!s || !s.recurrence_rule) throw new UserFacingError(GONE);
  return s;
}

/**
 * The stored item behind an occurrence, saving an occurrence row first if the
 * occurrence so far exists only in its series' rule. Safe to call twice.
 */
export async function ensureItem(household: Household, ref: OccurrenceRef): Promise<ItemRecord> {
  const supabase = await client();
  if (ref.kind === "item") {
    const item = await getItem(supabase, household, ref.itemId);
    if (!item || item.recurrence_rule) throw new UserFacingError(GONE);
    return item;
  }
  const series = await getSeries(supabase, household, ref.seriesId);
  const { data: existing, error: findErr } = await supabase
    .from("item")
    .select(ITEM_COLUMNS)
    .eq("series_id", series.id)
    .eq("occurrence_date", ref.date)
    .maybeSingle();
  if (findErr) throw new Error("Could not load item");
  if (existing) return existing as ItemRecord;

  const { data, error } = await supabase
    .from("item")
    .insert({
      family_id: household.family.id,
      category: series.category,
      title: series.title,
      child_ids: series.child_ids,
      starts_at: seriesOccurrenceStart(series, ref.date, household.family.timeZone).toISOString(),
      responsible_member_id: series.responsible_member_id,
      note: series.note,
      series_id: series.id,
      occurrence_date: ref.date,
      created_by: household.me.id,
    })
    .select(ITEM_COLUMNS)
    .single();
  if (error) {
    // Someone else saved it a moment ago.
    if (error.code === "23505") {
      const { data: again } = await supabase
        .from("item")
        .select(ITEM_COLUMNS)
        .eq("series_id", series.id)
        .eq("occurrence_date", ref.date)
        .single();
      if (again) return again as ItemRecord;
    }
    throw new Error("Could not save item");
  }
  return data as ItemRecord;
}

function refOrThrow(key: string): OccurrenceRef {
  const ref = parseOccurrenceKey(key);
  if (!ref) throw new UserFacingError(GONE);
  return ref;
}

export type EditableOccurrence = Occurrence & {
  /** Rule of the series this belongs to, or null for a one-off item. */
  rule: Rule | null;
  /** First date of the series, so the form can say "this is the first one". */
  seriesFirstDate: string | null;
};

/** One occurrence, for the edit screen. */
export async function getOccurrence(household: Household, key: string): Promise<EditableOccurrence | null> {
  const ref = parseOccurrenceKey(key);
  if (!ref) return null;
  const supabase = await client();
  const tz = household.family.timeZone;

  let record: ItemRecord | null = null;
  let series: ItemRecord | null = null;
  let date: string;
  if (ref.kind === "item") {
    record = await getItem(supabase, household, ref.itemId);
    if (!record || record.recurrence_rule || record.status === "cancelled") return null;
    if (record.series_id) series = await getItem(supabase, household, record.series_id);
    date = record.occurrence_date ?? localDate(new Date(record.starts_at), tz);
  } else {
    series = await getItem(supabase, household, ref.seriesId);
    if (!series || !series.recurrence_rule) return null;
    // If it has been stored since the link was made, use the stored row.
    const { data } = await supabase
      .from("item")
      .select(ITEM_COLUMNS)
      .eq("series_id", series.id)
      .eq("occurrence_date", ref.date)
      .maybeSingle();
    record = (data as ItemRecord | null) ?? null;
    if (record?.status === "cancelled") return null;
    date = ref.date;
  }

  const src = record ?? series!;
  const rule = series ? parseRule(series.recurrence_rule) : null;
  const planned: Planned = {
    key: record ? `i.${record.id}` : key,
    itemId: record?.id ?? null,
    seriesId: series?.id ?? null,
    date,
    startsAt: record ? new Date(record.starts_at) : seriesOccurrenceStart(series!, date, tz),
    category: src.category,
    title: src.title,
    childIds: src.child_ids,
    responsibleId: src.responsible_member_id,
    note: src.note,
    status: record?.status === "skipped" ? "skipped" : "planned",
    rule,
  };
  const [occ] = await resolve(supabase, household, [planned]);
  return { ...occ, rule, seriesFirstDate: series ? localDate(new Date(series.starts_at), tz) : null };
}

/** Ends a series so its last occurrence is the day before `date`, and returns the old rule. */
async function endSeriesBefore(supabase: SupabaseClient, series: ItemRecord, date: string): Promise<Rule> {
  const rule = parseRule(series.recurrence_rule);
  if (!rule) throw new UserFacingError(GONE);
  const until = addDays(date, -1);
  const newUntil = rule.until && rule.until < until ? rule.until : until;
  const { error } = await supabase
    .from("item")
    .update({ recurrence_rule: formatRule({ ...rule, until: newUntil }) })
    .eq("id", series.id);
  if (error) throw new Error("Could not save item");
  return rule;
}

/** Removes stored occurrences from `date` on that were only plans: not done, not skipped. */
async function dropFuturePlans(supabase: SupabaseClient, seriesId: string, date: string): Promise<void> {
  const { data, error } = await supabase
    .from("item")
    .select("id, completion(id)")
    .eq("series_id", seriesId)
    .gte("occurrence_date", date)
    .eq("status", "planned");
  if (error) throw new Error("Could not save item");
  const ids = (data as { id: string; completion: { id: string }[] }[])
    .filter((r) => r.completion.length === 0)
    .map((r) => r.id);
  if (ids.length > 0) {
    const { error: delErr } = await supabase.from("item").delete().in("id", ids);
    if (delErr) throw new Error("Could not save item");
  }
}

/**
 * Changes an occurrence. For a repeating item, "one" changes only this date and
 * "future" changes this date and every one after it, and can change the repeat days.
 */
export async function updateOccurrence(household: Household, key: string, input: NewItem, scope: Scope): Promise<void> {
  const supabase = await client();
  const ref = refOrThrow(key);
  const current = ref.kind === "item" ? await getItem(supabase, household, ref.itemId) : null;
  if (ref.kind === "item" && (!current || current.recurrence_rule)) throw new UserFacingError(GONE);

  // A one-off item.
  if (current && !current.series_id) {
    if (input.rule) {
      const { data: done } = await supabase.from("completion").select("id").eq("item_id", current.id).maybeSingle();
      if (done) {
        throw new UserFacingError("This one is already done, so it can't start repeating. Add a new repeating item instead.");
      }
    }
    const { error } = await supabase
      .from("item")
      .update({ ...itemFields(input), recurrence_rule: input.rule ? formatRule(input.rule) : null })
      .eq("id", current.id);
    if (error) throw new Error("Could not save item");
    return;
  }

  const seriesId = ref.kind === "series" ? ref.seriesId : current!.series_id!;
  const date = ref.kind === "series" ? ref.date : current!.occurrence_date!;

  if (scope === "one") {
    const row = await ensureItem(household, { kind: "series", seriesId, date });
    const { error } = await supabase.from("item").update(itemFields(input)).eq("id", row.id);
    if (error) throw new Error("Could not save item");
    return;
  }

  // This and future ones: end the old series the day before, start a new one from here,
  // and move stored occurrences from this date on to the new series.
  const series = await getSeries(supabase, household, seriesId);
  const oldRule = await endSeriesBefore(supabase, series, date);
  await dropFuturePlans(supabase, series.id, date);

  if (!input.rule) {
    // No longer repeating: this one becomes a one-off item.
    const row = await ensureItem(household, { kind: "series", seriesId, date });
    const { error } = await supabase
      .from("item")
      .update({ ...itemFields(input), series_id: null, occurrence_date: null })
      .eq("id", row.id);
    if (error) throw new Error("Could not save item");
    return;
  }

  const rule: Rule = { ...input.rule, until: input.rule.until ?? oldRule.until };
  const { data: created, error } = await supabase
    .from("item")
    .insert({
      family_id: household.family.id,
      ...itemFields(input),
      recurrence_rule: formatRule(rule),
      created_by: household.me.id,
    })
    .select("id")
    .single();
  if (error) throw new Error("Could not save item");
  const { error: moveErr } = await supabase
    .from("item")
    .update({ series_id: created.id })
    .eq("series_id", series.id)
    .gte("occurrence_date", date);
  if (moveErr) throw new Error("Could not save item");
}

/** Marks an occurrence as skipped, or back to planned. */
export async function setSkipped(household: Household, key: string, skipped: boolean): Promise<void> {
  const supabase = await client();
  const row = await ensureItem(household, refOrThrow(key));
  if (skipped) {
    const { data: done } = await supabase.from("completion").select("id").eq("item_id", row.id).maybeSingle();
    if (done) throw new UserFacingError("This one is already done. Undo it in the effort log first if it didn't happen.");
  }
  const { error } = await supabase
    .from("item")
    .update({ status: skipped ? "skipped" : "planned" })
    .eq("id", row.id);
  if (error) throw new Error("Could not save item");
}

/**
 * Removes an occurrence from the calendar. Entries already in the effort log stay there.
 * For a repeating item, "future" stops the series from this date on.
 */
export async function removeOccurrence(household: Household, key: string, scope: Scope): Promise<void> {
  const supabase = await client();
  const ref = refOrThrow(key);

  if (ref.kind === "item") {
    const item = await getItem(supabase, household, ref.itemId);
    if (!item || item.recurrence_rule) throw new UserFacingError(GONE);
    if (!item.series_id) {
      const { error } = await supabase.from("item").delete().eq("id", item.id);
      if (error) throw new Error("Could not remove item");
      return;
    }
    if (scope === "one") {
      const { error } = await supabase.from("item").update({ status: "cancelled" }).eq("id", item.id);
      if (error) throw new Error("Could not remove item");
      return;
    }
    return removeFuture(supabase, household, item.series_id, item.occurrence_date!);
  }

  if (scope === "one") {
    const row = await ensureItem(household, ref);
    const { error } = await supabase.from("item").update({ status: "cancelled" }).eq("id", row.id);
    if (error) throw new Error("Could not remove item");
    return;
  }
  return removeFuture(supabase, household, ref.seriesId, ref.date);
}

async function removeFuture(supabase: SupabaseClient, household: Household, seriesId: string, date: string) {
  const series = await getSeries(supabase, household, seriesId);
  await endSeriesBefore(supabase, series, date);
  // Plans from here on go; skipped and done ones stay, so the record stays true.
  await dropFuturePlans(supabase, series.id, date);
}
