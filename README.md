# lunacy-userscripts

## YouTube Live Chat Bubble Overlay

`youtube_chat_overlay.user.js` shows YouTube live chat over the video as translucent bubbles, in normal, theater and fullscreen views. Tested by use in Firefox with Violentmonkey.

**Install:** with a userscript manager enabled, open
<https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/youtube_chat_overlay.user.js>

| Shortcut | Action |
| --- | --- |
| Alt+C | Turn the overlay on or off, or reopen a closed chat |
| Alt+B | Show or hide both chat bars |
| Alt+I | Show or hide the input bar |
| Alt+H | Show or hide the header |
| Alt+P | Let clicks pass through the chat |

Settings are in the `CONFIG` block at the top of the script.

**Known limits:** YouTube may reload the chat when you enter fullscreen, and a YouTube redesign can break the script.

## YouTube Tweaks: Quality, Speed & Title

`youtube_tweaks.user.js` has three features, all on by default:

- **Default 1440p:** picks 1440p, or the next best quality below it.
- **Default 1.5x speed:** livestreams stay at 1x.
- **Title fix:** clicking the video title no longer opens the description, and long titles are not clipped.

**Install:** with Violentmonkey enabled, open
<https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/youtube_tweaks.user.js>

To turn a feature on or off, click the Violentmonkey icon on a YouTube tab. Turning quality or speed off takes effect from the next video.

**Known limits:** the title fix works on the desktop layout only, Shorts are not handled, and a YouTube redesign can break the script.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Noncommercial use, changes and sharing are allowed. Commercial use is not.
