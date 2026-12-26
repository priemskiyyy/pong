/** One after the other, because a connection answers one question at a time. */
export const askInTurn = async <Asked, Answer>(
  all: Asked[],
  ask: (one: Asked) => Promise<Answer>,
) => {
  const answers: Answer[] = [];

  for (const one of all) {
    answers.push(await ask(one));
  }

  return answers;
};
