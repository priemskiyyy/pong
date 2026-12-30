# Releasing

A push publishes nothing. A release on GitHub does, one package at a time. Its tag is the name of the package without `@priemskiyyy/`, and the version: `pong-postgres-v0.1.0`.

## Each time

1. Write the new version into the `package.json` of the package, and what changed into `CHANGELOG.md`, under `## @priemskiyyy/pong-postgres 0.1.0 - 2027-01-31`. The skills of a package name its version, too.
2. Run `pnpm check`, `pnpm test:mutations`, `pnpm test:mutations:postgres`, `pnpm run:crash` and `pnpm run:load`.
3. Merge that into `main`.
4. Make the release on GitHub, with that tag. A version such as `0.2.0-beta.1` is a pre-release there, and gets the tag `next` on npm.
5. Say yes to the job `publish`, which waits in the environment `npm`.

The workflow looks at the tag, the version and the changelog, runs all checks, and publishes the file that was tested.

`@priemskiyyy/pong` goes first, then `pong-expo`, then the others. Each of them asks for the ones before it, so nobody could install it earlier. `pong-chime` also asks for `@priemskiyyy/chime`, which has to be on npm.

A version that is on npm is never used again. A mistake gets a new one.

As long as the versions begin with `0.`, a new middle number of `pong` needs a release of all that ask for it. They ask for `>=0.2.0 <0.3`, and `0.3.0` does not fit that.

## The first time

**First make the repository public.** From a private one, npm refuses the proof of where a package was built, and GitHub asks nobody before it publishes. The workflow stops there.

Then create the environment `npm` on GitHub, with yourself as the one who has to say yes. Without that, a release is published as soon as its checks pass.

Write `0.1.0` into the `package.json` of each package and into the skills, and `>=0.1.0 <0.2` where a package or `docs/channels/index.md` asks for `>=0.0.0 <0.1`. In `CHANGELOG.md` each package gets its heading with the day.

npm lets a workflow publish only a package that is there already. So somebody publishes the first version of each package by hand, with npm 11.15 or newer:

```sh
npm login
pnpm test:package
npm publish .artifacts/priemskiyyy-pong-0.1.0.tgz --access public
npm trust github @priemskiyyy/pong --file publish.yml --repository priemskiyyy/pong --environment npm --allow-publish
```

`pnpm test:package` refuses a version that the changelog does not know.

These versions get no release on GitHub, because the workflow would try to publish them again.
