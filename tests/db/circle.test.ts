import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, asUserCommit, createUser, freshDatabase } from "./harness";

const ANA = "00000000-0000-4000-8000-0000000000d1"; // parent
const GRAN = "00000000-0000-4000-8000-0000000000d2"; // invited grandparent
const BEN = "00000000-0000-4000-8000-0000000000d3"; // parent in another family
const LATE = "00000000-0000-4000-8000-0000000000d4"; // tries a used invite

const TOKEN = "a-long-random-token-for-the-test-only-0123456789";
const hash = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");

describe("the family circle", () => {
  let db: PGlite;
  let family: string;
  let otherFamily: string;

  beforeAll(async () => {
    db = await freshDatabase();
    for (const id of [ANA, GRAN, BEN, LATE]) await createUser(db, id);
    family = await asUserCommit(db, ANA, async (q) => {
      const [{ id }] = await q<{ id: string }>("select public.create_family('America/Toronto', 'Ana', array['Mia']) as id");
      await q("insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', private.my_member_id($1))", [id]);
      await q("insert into circle_invite (family_id, token_hash, label, kind) values ($1, $2, 'Grandma Jo', 'grandparent')", [
        id,
        hash(TOKEN),
      ]);
      return id;
    });
    otherFamily = await asUserCommit(db, BEN, async (q) => {
      const [{ id }] = await q<{ id: string }>("select public.create_family('America/Toronto', 'Ben', array['Leo']) as id");
      return id;
    });
  }, 60_000);

  it("never shows the token hash, even to parents", async () => {
    await expect(asUser(db, ANA, (q) => q("select token_hash from circle_invite"))).rejects.toThrow();
    const rows = await asUser(db, ANA, (q) => q("select label, expires_at from circle_invite"));
    expect(rows).toHaveLength(1);
  });

  it("previews a valid invite and nothing for a wrong token", async () => {
    const ok = await asUser(db, GRAN, (q) => q("select * from public.circle_invite_preview($1)", [TOKEN]));
    expect(ok).toEqual([{ inviter_name: "Ana", label: "Grandma Jo", kind: "grandparent" }]);
    const bad = await asUser(db, GRAN, (q) => q("select * from public.circle_invite_preview('nope')"));
    expect(bad).toHaveLength(0);
  });

  it("does not let a parent join a circle as a member", async () => {
    await expect(asUser(db, BEN, (q) => q("select public.join_circle($1, 'Ben')", [TOKEN]))).rejects.toThrow(
      /already belong/,
    );
  });

  it("joins once with the link, then the link stops working", async () => {
    const joined = await asUserCommit(db, GRAN, (q) => q<{ f: string }>("select public.join_circle($1, 'Grandma Jo') as f", [TOKEN]));
    expect(joined[0].f).toBe(family);
    await expect(asUser(db, LATE, (q) => q("select public.join_circle($1, 'Late')", [TOKEN]))).rejects.toThrow(/not valid/);
    const me = await asUser(db, GRAN, (q) => q("select me_kind, is_parent from public.my_circle()"));
    expect(me).toEqual([{ me_kind: "grandparent", is_parent: false }]);
  });

  it("keeps the effort log, items, children and settings from circle members", async () => {
    await asUser(db, GRAN, async (q) => {
      expect(await q("select id from completion")).toHaveLength(0);
      expect(await q("select id from item")).toHaveLength(0);
      expect(await q("select id from child")).toHaveLength(0);
      expect(await q("select id from family")).toHaveLength(0);
      expect(await q("select id from member")).toHaveLength(0);
      expect(await q("select id from circle_invite")).toHaveLength(0);
    });
    await expect(
      asUser(db, GRAN, (q) =>
        q("insert into completion (family_id, category, done_by_member_id) values ($1, 'meal', null)", [family]),
      ),
    ).rejects.toThrow();
    await expect(
      asUser(db, GRAN, (q) => q("insert into circle_invite (family_id, token_hash, label, kind) values ($1, $2, 'X', 'other')", [family, hash("x")])),
    ).rejects.toThrow();
  });

  it("lets circle members post, water once a day and see names, with the author set by the server", async () => {
    await asUser(db, GRAN, async (q) => {
      const [post] = await q<{ author_member_id: string | null; author_circle_member_id: string }>(
        "insert into circle_post (family_id, kind, body) values ($1, 'note', 'Hello from Gran') returning author_member_id, author_circle_member_id",
        [family],
      );
      expect(post.author_member_id).toBeNull();
      expect(post.author_circle_member_id).not.toBeNull();
    });
    await expect(
      asUser(db, GRAN, async (q) => {
        await q("insert into garden_water (family_id) values ($1)", [family]);
        await q("insert into garden_water (family_id) values ($1)", [family]);
      }),
    ).rejects.toThrow();
    const people = await asUser(db, GRAN, (q) => q<{ name: string }>("select name from public.circle_people($1) order by name", [family]));
    expect(people.map((p) => p.name)).toEqual(["Ana", "Grandma Jo"]);
  });

  it("counts a water toward the garden only on a logged day", async () => {
    await asUserCommit(db, GRAN, (q) => q("insert into garden_water (family_id) values ($1)", [family]));
    const [g] = await asUser(db, GRAN, (q) => q<{ flowers: number; logged_days: string[] }>("select * from public.circle_garden($1, '2000-01-01')", [family]));
    // One logged entry today, plus today's water.
    expect(Number(g.flowers)).toBe(2);
    expect(g.logged_days).toHaveLength(1);
  });

  it("lets parents set the weekly challenge and everyone check in once a day", async () => {
    const [{ id }] = await asUserCommit(db, ANA, (q) =>
      q<{ id: string }>("insert into family_challenge (family_id, title, target_days) values ($1, 'Screen-free dinner', 3) returning id", [family]),
    );
    await expect(
      asUser(db, GRAN, (q) => q("insert into family_challenge (family_id, title, target_days) values ($1, 'Mine', 2)", [family])),
    ).rejects.toThrow();
    await expect(
      asUser(db, GRAN, async (q) => {
        await q("insert into challenge_check_in (challenge_id, family_id) values ($1, $2)", [id, family]);
        await q("insert into challenge_check_in (challenge_id, family_id) values ($1, $2)", [id, family]);
      }),
    ).rejects.toThrow(/duplicate|unique/);
    await asUser(db, GRAN, (q) => q("insert into challenge_check_in (challenge_id, family_id) values ($1, $2)", [id, family]));
  });

  it("shows another family nothing and lets them write nothing", async () => {
    await asUser(db, BEN, async (q) => {
      expect(await q("select id from circle_post")).toHaveLength(0);
      expect(await q("select id from circle_member")).toHaveLength(0);
      expect(await q("select id from garden_water")).toHaveLength(0);
      expect(await q("select id from family_challenge")).toHaveLength(0);
      expect(await q("select * from public.circle_people($1)", [family])).toHaveLength(0);
      expect(await q("select * from public.circle_garden($1, '2000-01-01')", [family])).toHaveLength(0);
      expect(await q("delete from circle_member where family_id = $1 returning id", [family])).toHaveLength(0);
    });
    await expect(
      asUser(db, BEN, (q) => q("insert into circle_post (family_id, kind, body) values ($1, 'note', 'Hi')", [family])),
    ).rejects.toThrow();
    await expect(asUser(db, BEN, (q) => q("insert into garden_water (family_id) values ($1)", [family]))).rejects.toThrow();
    expect(otherFamily).not.toBe(family);
  });

  it("lets a member delete only their own posts, and a parent remove anyone", async () => {
    const [{ id: anaPost }] = await asUserCommit(db, ANA, (q) =>
      q<{ id: string }>("insert into circle_post (family_id, kind, body) values ($1, 'note', 'From Ana') returning id", [family]),
    );
    await asUser(db, GRAN, async (q) => {
      expect(await q("delete from circle_post where id = $1 returning id", [anaPost])).toHaveLength(0);
    });
    await asUser(db, ANA, async (q) => {
      expect(await q("delete from circle_member where family_id = $1 returning id", [family])).toHaveLength(1);
    });
  });

  it("never accepts an anonymous visitor", async () => {
    await expect(asUser(db, null, (q) => q("select * from public.circle_invite_preview($1)", [TOKEN]))).rejects.toThrow();
    await expect(asUser(db, null, (q) => q("select id from circle_post"))).rejects.toThrow();
  });
});
