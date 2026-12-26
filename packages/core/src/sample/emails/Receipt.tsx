import { Body, Heading, Html, Text } from "react-email";

type ReceiptProps = {
  customer: { name: string };
  order: { name: string; total: number };
};

export const Receipt = ({ customer, order }: ReceiptProps) => (
  <Html>
    <Body>
      <Heading>Thank you, {customer.name}</Heading>
      <Text>
        {order.name}: {order.total} €
      </Text>
    </Body>
  </Html>
);
