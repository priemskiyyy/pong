/** Whoever holds it is the only one who decides whether something leaves on this channel to this person. */
export const getLeaveLock = ({
  person,
  channel,
}: {
  person: string;
  channel: string;
}) => `leave ${channel} ${person}`;
