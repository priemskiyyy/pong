---
description: "The way of a message from your transaction to a provider, what the database holds meanwhile, and which test guards each law."
---

# How it works

This page is for whoever wants to know why Pong can be trusted, or wants to change it.

## The way of a message

1. **You send.** `notify.chat.newMessage(...)` writes one row for the message and one for each channel, in your transaction. No provider is called. If you roll back, there never was a message.
2. **A worker finds what is due.** It takes a delivery with a lease, so that two workers never have the same one. If the worker dies, the lease ends and another one takes over.
3. **It asks everybody again.** The person, the entities, `access` and `relevant` are read now, and not when you sent. Then the plugins speak: quiet hours, switches, limits.
4. **It renders.** `content` and the channel make the words, in the language that the person has today.
5. **The last look.** One short transaction checks that nothing has changed: not read, not cancelled, not switched off, not expired. It writes down the exact request.
6. **The request leaves.** Only after that transaction.
7. **The answer is written down.** It becomes an outcome, and wakes a channel that waited for this one with `unless`.

A group of messages is one delivery with several messages in it. An outcome belongs to a message on a channel, so a group can come apart without losing its history.

## Why nothing goes twice

A worker can die after the provider took the message and before anybody wrote that down. Nobody can tell this apart from a request that never arrived.

- If the provider remembers a key, the very same request goes again with the same key. That is why step 5 writes it down first. It ends when the provider forgets the key.
- If it does not, the message is `indeterminate`, and it never goes again by itself.
- "Busy" is not a doubt. The provider took nothing, so the next try is a new request with fresh words.

## What the database holds

| Table                 | One row for                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `message`             | a person and what they were sent: the ids of people and entities, and your other fields as you sent them. Secrets are sealed |
| `delivery`            | an envelope on one channel, when it is due, and the request that left                                                        |
| `delivery_message`    | which messages are in which envelope                                                                                         |
| `history`             | each outcome, in order. `explain()` reads it                                                                                 |
| `preference`, `token` | what a person switched off, and their links to leave                                                                         |
| `pace`, `batch`       | how fast a channel may go, and many deliveries in one request                                                                |

The address and the words are in none of them for long. They are written down right before the request leaves, so that a second try is the same, and they go when the outcome is known. Only what an inbox shows stays. [Postgres](/running/postgres#how-long-it-remembers) says how long the rest is kept, and `forget()` deletes everything about one person.

## The laws, and the tests that guard them

Each law has a test that somebody can read. Most have more: generated histories, races between servers, or a run that kills them. A script breaks each law on purpose and fails if nobody notices.

| Law                                                                 | One of its tests                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Rolled back means never sent                                     | `rolled back means never sent`                                                                    |
| 2. Not allowed, deleted or no longer true means not sent            | `not allowed to see it: nothing is sent`                                                          |
| 3. A message in a group never decides for another                   | `a hidden or deleted message in a group does not take the others with it, and is not counted`     |
| 4. A secret reaches only channels that may carry secrets            | `a channel that may not carry secrets never receives the secret, whatever the types say`          |
| 5. News only after a yes, and a complaint is a no                   | `newsletter: a link to leave, and a spam complaint means the same`                                |
| 6. Development never reaches anybody else                           | `staging: real channels, but only for Ann`                                                        |
| 7. The same data for the same person is one message                 | `the same message twice is one`                                                                   |
| 8. Without a key, nothing goes again after a doubt                  | `a crash after a push: never twice. After an email: tried again, still once`                      |
| 9. After a doubt, exactly the same request. After "busy", a new one | `a real HTTP provider that is slow, busy, broken and forgetful: every email arrives exactly once` |
| 10. Two transactions that send into one group make one delivery     | `two servers send into one group at the same time: one email`                                     |
| 11. Every committed message ends in an outcome                      | `a server dies in the middle of anything: nothing is lost, and nothing comes twice`               |
| 12. `submitted` is only said when the provider said yes             | `nobody heard back, and after that the provider is only busy: it says why nobody knows`           |
| 13. An error in your code is heard                                  | `your own code throws: tried again, then given up, and you hear about it every time`              |
| 14. A deploy loses nothing silently                                 | `a deploy changed a notification, and removed another, while messages were waiting`               |
| 15. Urgent never waits behind anything else                         | `5,000 newsletters are leaving at 10 a second: a code still goes first`                           |
| 16. Nothing is tried again once it is useless                       | `the provider is down: a code is not tried again once it is useless`                              |
| 17. Quiet hours are those of the person, in their zone              | `at night the push waits, the inbox and the code do not`                                          |
| 18. The order of plugins changes nothing                            | `several plugins want to wait: the latest one decides, wherever it stands`                        |
| 19. A plugin of yours can do what a built-in one does               | `a plugin of your own can do what limits() does`                                                  |
| 20. Switched off means not sent, whichever switch it was            | `a settings screen: read, switch one, switch all push off and on again`                           |
| 21. What was read in the app is not sent anywhere else              | `an inbox: the newest first, a red number, one read, all read, and no email for what was read`    |
| 22. After `forget`, nothing about the person is left                | `somebody deletes the account: nothing is sent and nothing is left`                               |

## Where to look in the code

[CONTRIBUTING.md](https://github.com/priemskiyyy/pong/blob/main/CONTRIBUTING.md) has the map of the folders and what each check is for.
