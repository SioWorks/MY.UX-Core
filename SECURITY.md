# Security

MY.UX reads and writes files on your computer, and it can keep your keys for an AI. If you find a way around its limits, please tell me before you tell anyone else.

## Where to send it

Use [*Report a vulnerability*](https://github.com/SioWorks/MY.UX-Core/security/advisories/new) here on GitHub. It stays private there. Please don't open an issue, because everyone can see those.

Tell me your version of MY.UX, your system, what someone could do with it, and the steps to see it happen. Leave out your real keys and notes.

I read reports, but I can't promise how fast an answer comes.

## Which version gets the fix

The newest one. Click the name MY.UX, then *Check for updates*. What the fix was about is in [`CHANGES.md`](CHANGES.md) once it's out.

## What MY.UX does already

- Its window can't touch your computer by itself. Everything goes through one list of requests ([the bridge](docs/the-bridge.md)).
- It checks that a path is inside your home before it reads or writes there. [`AGENTS.md`](AGENTS.md) names the few things it does outside.
- Your system locks your keys on this computer. If Linux has no keyring, MY.UX refuses the key ([the AI](docs/the-ai.md)).
- MY.UX itself never runs the code of a repository or a skill you add.
