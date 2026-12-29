# Dimfall

A stealth and scavenging shooter by Matthew: leave home, take what matters, get back. It plays in first or third person with the look of a 1990s console game, and is made for a laptop with a mouse and keyboard.

Play it: https://accipiter117.github.io/Atlas/dimfall/

- Stealth is never taken away: if you are not seen or heard, nobody reacts.
- What you carry home is yours. What you had on you when you died is not.
- Controls are on the title screen, under the settings.

## Moving saves

Browsers keep saves for each site separately. "Move your saves" on the title screen turns them into text: copy it on one page, paste it on the other.

## How it is built

Plain scripts sharing one set of globals, loaded in order by `index.html`, with three.js r128 (MIT licence, `vendor/three.min.js`). There is no build step and there are no art or sound files: every model, texture, sound and voice is made by the code as it runs.

It is built and tested on claude.ai, and finished versions are copied here whole.
