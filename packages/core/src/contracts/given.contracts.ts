import { type } from "arktype";
import type { RoomId } from "src/sample/ids/RoomId";
import { RoomId as Room } from "src/sample/ids/RoomId";
import { UserId } from "src/sample/ids/UserId";
import type { GivenOf } from "src/types/internal/GivenOf";
import * as v from "valibot";
import { expectTypeOf } from "vitest";
import { z } from "zod";

/** A caller gives the input of a schema, and a brand of its output counts already there. */
export const verifyGiven = () => {
  const branded = z.object({
    id: Room,
    rooms: z.array(z.object({ id: Room })),
    pair: z.tuple([Room, z.number()]),
    maybe: Room.nullable(),
    either: z.union([Room, UserId]),
  });

  expectTypeOf<GivenOf<typeof branded>>().toEqualTypeOf<{
    id: RoomId;
    rooms: { id: RoomId }[];
    pair: [RoomId, number];
    maybe: RoomId | null;
    either: RoomId | UserId;
  }>();

  const changed = z.object({
    id: Room,
    page: z.number().default(1),
    note: z.string().optional(),
    at: z.string().transform((value) => new Date(value)),
    name: z
      .string()
      .nullable()
      .transform((value) => value ?? ""),
    size: z.string().transform((): "s" | "l" => "s"),
    any: z.unknown(),
  });

  expectTypeOf<GivenOf<typeof changed>>().toEqualTypeOf<{
    id: RoomId;
    page?: number | undefined;
    note?: string | undefined;
    at: string;
    name: string | null;
    size: string;
    any: unknown;
  }>();

  const union = z.discriminatedUnion("type", [
    z.object({ type: z.literal("room"), id: Room }),
    z.object({ type: z.literal("user"), id: UserId }),
    z.object({ type: z.literal("none") }),
  ]);

  expectTypeOf<GivenOf<typeof union>>().toEqualTypeOf<
    | { type: "room"; id: RoomId }
    | { type: "user"; id: UserId }
    | { type: "none" }
  >();

  const at = z.string().transform((value) => new Date(value));

  const beside = z.object({
    slot: z.object({ id: Room, at }).nullable(),
    slots: z.array(z.object({ id: Room, at })).optional(),
    change: z.discriminatedUnion("type", [
      z.object({ type: z.literal("moved"), id: Room, at }),
      z.object({ type: z.literal("gone") }),
    ]),
  });

  expectTypeOf<GivenOf<typeof beside>>().toEqualTypeOf<{
    slot: { id: RoomId; at: string } | null;
    slots?: { id: RoomId; at: string }[] | undefined;
    change: { type: "moved"; id: RoomId; at: string } | { type: "gone" };
  }>();

  const valibot = v.object({ id: v.pipe(v.string(), v.brand("Id")) });

  expectTypeOf<GivenOf<typeof valibot>>().toEqualTypeOf<{
    id: string & v.Brand<"Id">;
  }>();

  const arktype = type({ id: type("string").brand("id") });

  expectTypeOf<GivenOf<typeof arktype>>().toEqualTypeOf<typeof arktype.infer>();
  expectTypeOf<string>().not.toExtend<GivenOf<typeof arktype>["id"]>();
};
