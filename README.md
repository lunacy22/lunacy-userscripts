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

`youtube_tweaks.user.js` sets your preferred defaults on each video:

| Setting | Choices | Default |
| --- | --- | --- |
| Resolution | 2160p, 1440p, 1080p, 720p, 480p, 360p, Off | 1440p |
| Speed | 1x, 1.25x, 1.5x, 1.75x, 2x, Off | 1.5x |
| View | Theater, Normal, Off | Theater |
| Title fix | On, Off | On |
| Menu items | On, Off | On |

- If a video lacks the chosen resolution, the next one below is used.
- Livestreams stay at 1x unless Speed is Off.
- The title fix stops title clicks from opening the description and shows long titles in full.

**Install:** with Violentmonkey enabled, open
<https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/youtube_tweaks.user.js>

To change settings, click the Violentmonkey icon on a YouTube tab and choose **⚙️ Settings** for dropdowns. With Menu items on, you can also click a setting in that menu to move to its next choice. Choosing Off takes effect from the next video.

**Known limits:** View and the title fix work on the desktop layout only, Shorts are not handled, and a YouTube redesign can break the script.

## X Original Gallery

`x_media_gallery.user.js` adds an original-quality photo gallery to X (x.com and twitter.com). Violentmonkey lists it as **X Full Aspect Ratio & Original Gallery**. It no longer resizes photos or videos in the feed.

- Clicking a post photo opens a gallery with the original-quality image. Posts with several photos also get a **⊞ Gallery** button, including for a quoted post's photos.
- On a profile's Media tab, the gallery moves through the grid and scrolls the page so that more photos load.
- The gallery has zoom and pan, an auto-hiding thumbnail row, and a Retry button if an image fails to load.
- **View post** opens the post of the photo you're viewing in a new tab.
- Photos can be opened in new tabs or downloaded, one at a time or all together. **Download all** saves a single zip.

Originals are fetched only in the gallery or when you open or download them, not while you scroll the feed.

**Install:** with Violentmonkey enabled, open
<https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/x_media_gallery.user.js>

The Violentmonkey menu switches photo clicks between **Gallery** and **As-is** (X's own viewer).

| Gallery control | Action |
| --- | --- |
| ← / → | Previous or next photo |
| Mouse wheel, pinch, + / − | Zoom |
| Drag | Move the image |
| Double-click | Switch between fit and zoomed |
| 0 | Fit to screen |
| Tab / Shift+Tab | Move between buttons |
| Esc, or click the background | Close |

Move the pointer to the bottom edge to bring back the thumbnails.

**Known limits:**

- The gallery holds photos only, and only those X has loaded into the page, so check the count on large posts.
- On the Media tab, only the first photo of a multi-photo post is included, and there is no **Open all**.
- **Download all** keeps every photo in memory until the zip is saved, so very large sets can strain the browser.
- A redesign of X can break the script.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Noncommercial use, changes and sharing are allowed. Commercial use is not.
