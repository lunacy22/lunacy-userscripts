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

`x_media_gallery.user.js` adds an original-quality photo gallery to X (`x.com` and `twitter.com`). Version **2.13.5** is listed by Violentmonkey as **X Full Aspect Ratio & Original Gallery**. It does not resize photos or videos in the feed.

- Clicking a post photo opens the gallery. Multi-photo posts also get a **⊞ Gallery** button; quoted-post galleries are supported.
- On a profile's **Media** tab, the gallery moves through the loaded grid tiles and scrolls the page to let X load more. Use **Load all post photos** to add the other photos from the selected post.
- Media-tab post-photo retrieval reads X's in-page Relay data. It does not open a background post tab or use the public syndication endpoint.
- The gallery supports zoom and pan, an auto-hiding thumbnail strip, original-image fallback, and a Retry control when an image fails.
- **View post** opens the post containing the current photo. **Open tab** opens the current original image. **Open all** opens the available images in separate tabs (hidden in Media-tab mode).
- Photos can be downloaded individually or together. **Download all** creates a ZIP archive.

Originals are fetched only when needed by the gallery, an open-tab action, or a download—not while scrolling the feed.

**Install:** with Violentmonkey enabled, open
<https://raw.githubusercontent.com/lunacy22/lunacy-userscripts/main/x_media_gallery.user.js>

The script declares a metadata-only update URL and a separate download URL. Violentmonkey uses the download URL for update checks; Tampermonkey can use the metadata URL to check the version before downloading the full script. Automatic updates require installation from the hosted URL (or a userscript manager configured to use these URLs).

The Violentmonkey menu switches photo clicks between **Gallery** and **As-is** (X's own viewer).

### Gallery shortcuts

Shortcuts work while the gallery is open. They are ignored when focus is in an editable field. Hover over a button to see its shortcut tooltip.

| Shortcut | Action |
| --- | --- |
| `←` / `→` | Previous / next image |
| Mouse wheel, pinch, `+` / `-` | Zoom in / out |
| `F` or `0` | Fit image to window |
| `1` | Display at 100% scale |
| Drag | Pan the image |
| Double-click | Toggle between fit and zoomed view |
| `M` | Load all photos from the current post (when available) |
| `V` | Open the current post in a new tab |
| `O` | Open the current original image in a new tab |
| `A` | Open all available images in separate tabs (not available in Media-tab mode) |
| `D` | Download the current image |
| `Shift+D` | Download all images as a ZIP |
| `R` | Retry loading the current image |
| `Esc` | Close the gallery |
| `Tab` / `Shift+Tab` | Move between gallery controls |

Move the pointer to the bottom edge to bring back the thumbnails.

**Known limits:**

- The gallery handles photos, not videos.
- The Media tab follows X's lazy-loaded/virtualized grid; only tiles encountered as you browse are collected.
- Relay is an undocumented X implementation detail. An X client redesign can change its structure and temporarily break full-post photo retrieval.
- **Download all** keeps downloaded photo data in memory until the ZIP is generated. Very large sets can consume substantial memory, and standard ZIP32 size limits apply.
## License

[PolyForm Noncommercial 1.0.0](LICENSE). Noncommercial use, changes and sharing are allowed. Commercial use is not.
