/** What somebody reads who has typed something that is no command, or `--help`. */
export const USAGE = `Usage: pong <command> [--app <file>] [--json]

pong check
  Compares your notifications with pong.lock.json. What waits is stored by name and with its data, so some changes lose it.
  --update            writes the file, if nothing breaks
  --accept <name>     writes it although this one loses what waits. Repeat it for more

pong explain <person> <notification>
  Why it arrived, or not, for example: pong explain user:bob chat.newMessage

pong preview
  Opens a page with all your examples. With --json it prints them.
  --port <number>     4401 if you name none

--app <file>          exports createPreview(served, { examples, people }). pong.config.ts if you name none
--json                prints one JSON object, for a program

Ends with 0 if all is fine, with 1 if something is not, and with 2 if it could not find out.`;
