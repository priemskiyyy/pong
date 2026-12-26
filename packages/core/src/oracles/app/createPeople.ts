import type { ChannelName } from "src/oracles/types/ChannelName";
import type { PersonName } from "src/oracles/types/PersonName";

type Addresses = { [Name in ChannelName]: string | null };

const createPerson = (id: PersonName, zone: string) => {
  const addresses: Addresses = {
    push: `${id} old`,
    email: `${id} old`,
    sms: `${id} old`,
  };

  return { id, locale: "en", zone, addresses };
};

/** Two people who can move while messages wait for them. Every address says whose it is. */
export const createPeople = () => ({
  bob: createPerson("bob", "Europe/London"),
  ann: createPerson("ann", "Asia/Tokyo"),
});
