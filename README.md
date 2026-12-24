# Smart Dark Mode

A simple Firefox extension that turns light websites dark without breaking sections that are already dark.

## How it works

Most dark mode extensions just invert all colors on a page, which ends up turning dark banners bright white or ruining images.

Instead of inverting the whole page, this extension checks elements one by one:
- Light backgrounds get darkened
- Already-dark backgrounds are left alone
- Dark text turns light gray/white
- Images, videos, and icons stay normal
- New content gets handled as you scroll

You can also turn it off globally or disable it for specific sites from the popup menu.

## How to install

1. Download or clone this repo.
2. Open Firefox and go to `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on...**
4. Pick the `manifest.json` file inside the folder.

*Note: Temporary add-ons go away when you close Firefox. If you want to keep it permanently, zip the files and sign it for free as an unlisted add-on on the [Firefox Add-on Developer Hub](https://addons.mozilla.org/developers/).*

## Files

- `manifest.json` - Extension config
- `darkmode.js` - Main script that checks and updates colors
- `popup.html` / `popup.js` - Toolbar popup menu

## License

MIT
