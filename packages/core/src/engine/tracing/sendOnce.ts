/** The first call sends. Everybody gets the same answer, however often and however late they ask. */
export const sendOnce = <Value>(send: () => Promise<Value>) => {
  const state: { sending: Promise<Value> | null } = { sending: null };

  return () => {
    const sending = state.sending ?? send();

    state.sending = sending;

    return sending;
  };
};
