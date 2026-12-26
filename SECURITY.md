# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/pong/security/advisories/new), not in a public issue. Include the version, the channels and plugins involved, and the smallest example that shows the problem, with keys, addresses and personal data removed.

Pong decides who gets a message with what your app tells it: `people`, `access` and `relevant`. It asks them again right before every channel, but it cannot know that an answer was wrong. Treat what stands in a notification as readable by whoever holds the phone, the inbox or the lock screen, and put codes and tokens into `secret()`.
