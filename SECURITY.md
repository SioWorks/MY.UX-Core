# Security

MY.UX reads and writes files on your computer, and it can keep your keys for an AI. If you find a way around its limits, please tell me before you tell anyone else.

## Where to send it

Use [*Report a vulnerability*](https://github.com/SioWorks/MY.UX-Core/security/advisories/new) here on GitHub. It stays private there. Please don't open an issue, because everyone can see those.

Please write down your version of MY.UX, your system, what someone could do, and the steps to reproduce it. Leave out your real keys and notes.

I read reports, but I can't promise how fast an answer comes.

## Which version gets the fix

I only fix the newest version. To get it, click the name MY.UX, then *Check for updates*. Once a fix is out, [`CHANGES.md`](CHANGES.md) says what it was about.

## What MY.UX does already

- MY.UX's window can't open your files by itself. It has to ask, and there's one list of everything it may ask for ([the bridge](docs/the-bridge.md)).
- It checks that a path is inside your home before it reads or writes there. The few things it does outside your home are listed in [`AGENTS.md`](AGENTS.md).
- Your system locks your keys on this computer. If Linux has no keyring, MY.UX refuses the key ([the AI](docs/the-ai.md)).
- MY.UX itself never runs the code of a repository or a skill you add.
