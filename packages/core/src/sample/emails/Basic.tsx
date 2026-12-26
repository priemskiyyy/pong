import { Body, Button, Heading, Html, Preview, Text } from "react-email";
import { getWords } from "src/sample/getWords";
import type { Shown } from "src/types/Shown";

/** Every notification without an email of its own looks like this. */
export const Basic = ({ to, title, text, link, unsubscribe }: Shown) => (
  <Html lang={to.locale}>
    <Preview>{text}</Preview>
    <Body>
      <Heading>{title}</Heading>
      <Text>{text}</Text>
      <Button href={link}>{getWords(to.locale).open}</Button>
      {unsubscribe === null ? null : (
        <Text>
          {getWords(to.locale).leave} {unsubscribe}
        </Text>
      )}
    </Body>
  </Html>
);
