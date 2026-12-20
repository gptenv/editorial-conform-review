# Editorial Conform Review

Compare straight-cut video EDLs using source reel and frame mapping at record positions. Export a JSON report and CSV change list. Paid delivery includes a verified LoaF archive with PNGSpeak or gptgif visual carriers.

## Use

Open the [live app](https://editorial-conform-review.pages.dev/) for a free local review. Paste or load two EDLs and choose the timecode rate. The supported rates are 24, 25, 30 non-drop and 29.97 drop-frame. Drop-frame labels use semicolons. Each EDL is limited to 500 video cuts and 128 KiB.

Only straight video cuts with equal source and record durations are accepted. Transitions, audio tracks, retimes, overlapping events and midnight rollover require manual review. A moved shot can appear as an insertion and removal. Reel names must identify the same source across both lists.

## API

POST JSON with \`before\`, \`after\` and \`fps\` to \`/v1/preview\` for a free ZIP or \`/v1/pack\` for the 30 USDC x402 challenge. Optional \`format\` is \`pngspeak\` or \`gptgif\`. Larger gptgif exports can exceed carrier capacity and are rejected before payment. GET \`/payments\` for payment options. Stripe requires a configured server-side \`STUDIO_STRIPE_SECRET_KEY\`.

The MCP endpoint exposes comparison, EDL parsing, timecode conversion, carrier verification, evidence export and payment information. Paid requests send EDL text to the service.

## Development

Run \`npm ci\`, \`npm test\` and \`npm run build:pages\`. Deploy the \`pages\` directory with Cloudflare Pages advanced mode. LoaF implementation is reused from the [MIT media lab](https://github.com/gptenv/loaf-gptgif-pngspeak-media-lab). Avid documents EDL and change-list export in its [Media Composer editing guide](https://resources.avid.com/SupportFiles/attach/Media_Composer/Media_Composer_v2025.x_Editing_Guide.pdf).

MIT licensed.
