import { expectSame } from "src/testing/store/expectSame";
import type { Register } from "src/testing/store/Register";
import { toEntry } from "src/testing/store/toEntry";

export const registerHistory = (register: Register) => {
  register("the history keeps its order", async ({ run }) => {
    await run(({ history }) => history.add([toEntry("1", 5), toEntry("2", 5)]));
    await run(({ history }) => history.add([toEntry("1", 5), toEntry("1", 4)]));

    expectSame(
      "in the order of adding",
      await run(({ history }) => history.read(["1"])),
      [toEntry("1", 5), toEntry("1", 5), toEntry("1", 4)],
    );
    expectSame(
      "of several messages",
      (await run(({ history }) => history.read(["2", "1"]))).length,
      4,
    );
  });
};
