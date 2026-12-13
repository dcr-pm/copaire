import Link from "next/link";
import type { RewardsView, Reward } from "@/lib/data/rewards";
import { jarLine, nextTarget, progressTo, REWARD_LIMIT, TIERS, TOP_PRIZE, tierLabel, type Tier } from "@/lib/rewards";
import { formatLocalDate, localDate } from "@/lib/time";
import { Jar, JarCount, Trophy } from "@/components/rewards";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input } from "@/components/ui/field";
import { ChevronIcon } from "@/components/ui/icons";
import { RewardForm } from "./reward-form";

export function RewardsScreen({ view, timeZone }: { view: RewardsView; timeZone: string }) {
  const { balance } = view;
  const next = nextTarget(balance);
  const toNext = next ? progressTo(balance, next.cost) : 1;
  const topReady = balance >= TOP_PRIZE.cost;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href="/today" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-accent">
          <ChevronIcon dir="left" className="h-4 w-4" /> Today
        </Link>
        <h1 className="text-3xl">Your rewards</h1>
        <p className="text-muted">
          Every entry you log puts a flower in your jar. Spend them on treats you choose for yourself.
        </p>
      </header>

      <section aria-labelledby="jar-heading" className="rise-in grid grid-cols-[auto_1fr] items-center gap-4 rounded-3xl bg-surface p-4">
        <Jar fill={toNext} flowers={balance} />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 id="jar-heading" className="leading-tight">
            <span className="block font-display text-4xl font-semibold text-accent">
              <JarCount value={balance} />
            </span>
            <span className="text-base">{balance === 1 ? "flower" : "flowers"} in your jar</span>
          </h2>
          <p className="text-sm text-muted">{jarLine(balance)}</p>
          {next ? (
            <div
              className="h-2.5 overflow-hidden rounded-full bg-sun-soft"
              role="progressbar"
              aria-label={`Towards ${tierLabel(next.tier).toLowerCase()}`}
              aria-valuemin={0}
              aria-valuemax={next.cost}
              aria-valuenow={balance}
            >
              <div className="shimmer h-full rounded-full bg-sun transition-[width] duration-700" style={{ width: `${Math.max(toNext * 100, 4)}%` }} />
            </div>
          ) : null}
        </div>
      </section>

      <TopPrize balance={balance} ready={topReady} />

      {TIERS.map((tier, t) => (
        <TierSection
          key={tier.key}
          index={t}
          tier={tier}
          rewards={view.rewards.filter((r) => r.tier === tier.key)}
          balance={balance}
        />
      ))}

      <section aria-labelledby="add-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-4">
        <h2 id="add-heading" className="text-lg">
          Add a reward
        </h2>
        {view.rewards.length >= REWARD_LIMIT ? (
          <p className="text-sm text-muted">You have {REWARD_LIMIT} rewards. Remove one to add another.</p>
        ) : (
          <RewardForm>
            <Field label="What's the treat?" hint="Something just for you. Keep it to 60 characters.">
              <Input name="title" maxLength={60} required placeholder="A morning at the pool" />
            </Field>
            <TierChoice name="tier" checked="small" />
            <Button type="submit" name="op" value="add" className="self-start">
              Add reward
            </Button>
          </RewardForm>
        )}
      </section>

      <section aria-labelledby="history-heading" className="flex flex-col gap-2">
        <h2 id="history-heading" className="text-lg">
          Treats you&apos;ve claimed
        </h2>
        {view.claims.length === 0 ? (
          <p className="rounded-3xl border-2 border-dashed border-border p-4 text-muted">
            Nothing claimed yet. Your first small treat is {TIERS[0].cost} flowers away from an empty jar.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {view.claims.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-2">
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-bold">{c.title}</span>
                  <br />
                  <span className="text-xs text-muted">
                    {formatLocalDate(localDate(c.claimedAt, timeZone), { weekday: "short", month: "short", day: "numeric" })} ·{" "}
                    {c.cost} flowers
                  </span>
                  {c.thanks.map((t) => (
                    <span key={t.from} className="mt-1 block text-sm text-goal">
                      {t.gift ? (
                        <>
                          {t.from}&apos;s gift: &ldquo;{t.gift}&rdquo;
                        </>
                      ) : (
                        <>{t.from} said thanks</>
                      )}
                    </span>
                  ))}
                </span>
                <RewardForm>
                  <Button variant="quiet" type="submit" name="op" value={`undo:${c.id}`} className="text-sm" aria-label={`Undo claim: ${c.title}`}>
                    Undo
                  </Button>
                </RewardForm>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-muted">
        Your jar and your list of treats are yours alone. When you claim a treat, the other parent sees what you earned
        and can say thanks, or offer a gift. Flowers come from the entries you log: {view.earned} so far.
      </p>
    </>
  );
}

function TopPrize({ balance, ready }: { balance: number; ready: boolean }) {
  const pct = Math.round(progressTo(balance, TOP_PRIZE.cost) * 100);
  return (
    <section
      aria-labelledby="top-heading"
      className={`rise-in relative flex flex-col gap-3 overflow-hidden rounded-3xl bg-goal-soft p-4 ${ready ? "ready-pulse" : ""}`}
      style={{ "--i": 1 } as React.CSSProperties}
    >
      <div className="flex items-center gap-3">
        <Trophy size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-goal">The top prize · {TOP_PRIZE.cost} flowers</p>
          <h2 id="top-heading" className="text-xl leading-tight">
            {TOP_PRIZE.label}
          </h2>
          <p className="text-sm text-muted">{TOP_PRIZE.hint}</p>
        </div>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-label="Towards the top prize"
        aria-valuemin={0}
        aria-valuemax={TOP_PRIZE.cost}
        aria-valuenow={Math.min(balance, TOP_PRIZE.cost)}
      >
        <div className="shimmer h-full rounded-full bg-goal transition-[width] duration-700" style={{ width: `${Math.max(pct, 3)}%` }} />
      </div>
      {ready ? (
        <RewardForm>
          <Field label="What would you like?" hint="Anything at all. It's yours to choose.">
            <Input name="title" maxLength={60} required placeholder="A weekend away" />
          </Field>
          <Button type="submit" name="op" value="claim-top" className="self-start">
            Claim the top prize
          </Button>
        </RewardForm>
      ) : (
        <p className="text-sm">
          <span className="font-bold">
            {Math.min(balance, TOP_PRIZE.cost)} of {TOP_PRIZE.cost}
          </span>{" "}
          <span className="text-muted">When you get there, you choose what it is.</span>
        </p>
      )}
    </section>
  );
}

function TierSection({
  tier,
  rewards,
  balance,
  index,
}: {
  tier: (typeof TIERS)[number];
  rewards: Reward[];
  balance: number;
  index: number;
}) {
  const ready = balance >= tier.cost;
  return (
    <section aria-labelledby={`tier-${tier.key}`} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={`tier-${tier.key}`} className="text-lg">
          {tier.label}
        </h2>
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-sm font-bold ${ready ? "bg-sun text-on-sun" : "bg-surface text-muted"}`}
        >
          {tier.cost} flowers
        </span>
      </div>
      <p className="-mt-1 text-sm text-muted">{tier.hint}</p>
      {rewards.length === 0 ? (
        <p className="rounded-3xl border-2 border-dashed border-border p-4 text-sm text-muted">
          No ideas here yet. Add one below.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rewards.map((r, i) => (
            <li
              key={r.id}
              className="rise-in lift flex flex-col gap-1 rounded-3xl bg-surface px-4 pt-3 pb-1"
              style={{ "--i": index * 2 + i } as React.CSSProperties}
            >
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 font-bold leading-snug">{r.title}</span>
                {ready ? (
                  <RewardForm>
                    <Button type="submit" name="op" value={`claim:${r.id}`} className="ready-pulse px-4 text-sm" aria-label={`Claim ${r.title}`}>
                      Claim
                    </Button>
                  </RewardForm>
                ) : (
                  <span className="shrink-0 text-sm text-muted">{tier.cost - balance} to go</span>
                )}
              </div>
              {ready ? null : (
                <span className="h-1.5 overflow-hidden rounded-full bg-sun-soft" aria-hidden="true">
                  <span className="block h-full rounded-full bg-sun" style={{ width: `${progressTo(balance, tier.cost) * 100}%` }} />
                </span>
              )}
              <details>
                <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-accent">Edit</summary>
                <RewardForm className="pt-1">
                  <Field label="Reward">
                    <Input name="title" defaultValue={r.title} maxLength={60} required />
                  </Field>
                  <TierChoice name="tier" checked={r.tier} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" name="op" value={`save:${r.id}`}>
                      Save changes
                    </Button>
                    <Button type="submit" variant="secondary" name="op" value={`remove:${r.id}`} formNoValidate>
                      Remove
                    </Button>
                  </div>
                </RewardForm>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TierChoice({ name, checked }: { name: string; checked: Tier }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-bold">How big is it?</legend>
      <div className="flex flex-wrap gap-2">
        {TIERS.map((t) => (
          <Chip key={t.key} type="radio" name={name} value={t.key} defaultChecked={t.key === checked}>
            {t.label.replace(/s$/, "")} · {t.cost}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}
