const createFormats = (zone: string | undefined) => {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: zone });

  return {
    time: format({ hour: "2-digit", minute: "2-digit" }),
    day: format({ day: "numeric", month: "short" }),
    date: format({ weekday: "short", day: "numeric", month: "short" }),
  };
};

const known = new Map<string | undefined, ReturnType<typeof createFormats>>();

/** On the clock of this computer, as its owner reads it, or on the one of this zone. */
export const describeMoment = (moment: Date, zone?: string) => {
  const formats = known.get(zone) ?? createFormats(zone);

  known.set(zone, formats);

  return {
    time: formats.time.format(moment),
    day: formats.day.format(moment),
    date: formats.date.format(moment),
  };
};
