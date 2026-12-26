import type { Shown } from "@priemskiyyy/pong";
import { Body, Html, Text } from "react-email";

export const Basic = ({ title, text, link }: Shown) => (
  <Html>
    <Body>
      <Text>{title}</Text>
      <Text>{text}</Text>
      <a href={link}>Open</a>
    </Body>
  </Html>
);
