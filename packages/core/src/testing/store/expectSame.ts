import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";

/** Works in every test framework, because it needs none. */
export const expectSame = (
  rule: string,
  actual: unknown,
  expected: unknown,
) => {
  const [found, wanted] = [actual, expected].map((value) =>
    toStableJson(toJson(value)),
  );

  if (found !== wanted) {
    throw new Error(`${rule}\nexpected ${wanted}\nreceived ${found}`);
  }
};
