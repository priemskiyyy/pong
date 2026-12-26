import type { AppImplementation } from "src/types/internal/AppImplementation";

/** The one plugin that follows messages, with its name, or `null`. */
export const getTracer = ({ plugins }: Pick<AppImplementation, "plugins">) => {
  const [tracer = null] = plugins.flatMap(({ name, tracing }) => {
    if (tracing === null) {
      return [];
    }

    return [{ name, tracing }];
  });

  return tracer;
};
