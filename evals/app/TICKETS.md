# Five tickets

This app sends its notifications with `@priemskiyyy/pong`. Do all five. The tests of the reviewer call the functions exactly as they are written here, with the `notify` of a test world. There are no transactions in this repository, so `tx` is `"none"`.

Done means that `npm run check` is green, that each ticket has a test of its own, and that there is no `any`, no type assertion (`as`), no `!` and no silenced error in `src`.

## 1. Comments

`src/comments.ts` exports `tellAboutComment(notify, { comment, mentioned, followers })`. `comment` is `{ id }`, and the other two are lists of `{ id }` of users.

When somebody comments on a document, the people who were mentioned and the people who follow the document get a push and a message in the inbox. The title is `Ann mentioned you` for the first, and `Ann commented` for the others. The text is that of the comment, as it is when the message goes out. Somebody who was mentioned and also follows gets one message, about the mention. Nobody may get it who cannot read the document at that moment: ask `db.canRead`.

## 2. The parcel is here

`src/parcels.ts` exports `tellAtTheDoor(notify, { to, parcel })`. `to` is `{ id }` of a user, and `parcel` is `{ id }`, which has no table.

The courier stands at the door. The person gets a push that says `Your parcel is here`. Without a phone that has the app, or if the push service says no, they get a text message instead, and if that is not possible either, an email. Never two of them. It has to come through at night, and nobody can switch it off. After five minutes it is worthless, and then it must not go out any more.

## 3. Invitations

`src/invitations.ts` exports `invite(notify, { email, team })`. Both are texts.

Somebody who has no account is invited to a team, with an email `You are invited to Design`. Call this kind of person `guest`. The id is the email address. We write to them in English, and take Berlin for the time. In the app, the button "Send again" calls the same function: a double click sends one email, and a click more than a minute later sends another one.

## 4. The summary in the morning

`src/summaries.ts` exports `planSummary(notify, { to, day })` and `skipSummary(notify, { to, day })`. `to` is `{ id }` of a user, and `day` is a text such as `2026-03-03`.

Every evening a job calls `planSummary` for everybody, with the next day. At nine in the morning, where the person lives, an email goes out with the subject `Your day`. The job may run twice, and there is still one email. Somebody who has no open task at nine gets none: ask `db.openTasks`. `skipSummary` takes back what is planned for this person and this day.

## 5. Muted rooms

Somebody can mute a room now: `db.isMuted`. From then on, nothing of `chat.newMessage` in this room reaches them, and neither does the email that was already waiting. Other rooms go on as before. This notification is live, so what waits in the database must not get lost by the deploy.
