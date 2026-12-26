import type { ReactElement } from "react";
import type { Shown } from "src/types/Shown";

type ResendAnswer = {
  data: { id: string } | null;
  error: { name: string; statusCode: number | null } | null;
};

export type ResendOptions = {
  client: () => {
    emails: {
      send: (
        email: object,
        options: { idempotencyKey: string },
      ) => Promise<ResendAnswer>;
    };
  };
  from: string;
  react: {
    render: (body: ReactElement) => Promise<string>;
    toPlainText: (html: string) => string;
  };
  template: (shown: Shown) => ReactElement;
};
