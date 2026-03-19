# Link Inc Influencer Media Theme App Extension

This extension is part of www.link.inc, a SaaS platform for adding influencer content to webshops. When a product page contains the `link_influencer` URL parameter, the extension calls the Link Inc API to fetch influencer-specific content and attribution for the product.

This extension prepends Link Inc influencer images and videos to the existing Shopify product media gallery when a `userId` query parameter is present on the product page URL.

## Blocks

### Influencer Media
Prepends influencer images/videos to the product gallery when a `userId` query parameter is present.

### Presented by Influencer
Displays influencer attribution (name and optional image) on the product page when the `link_influencer` URL parameter is present. The block is configurable via theme customizer (prefix/suffix text, show image). See `blocks/presented-by-influencer.liquid` for implementation details. The block fetches influencer data via the App Proxy endpoint `/apps/linkinc/?productId=...&influencerId=...`.

## Configuration

1. Add the **Influencer Media** block to the product section (`main-product`) in your theme customizer.
2. Configure the optional settings:
   - **Enable influencer media** – toggle the feature on/off without removing the block.
   - **Gallery CSS selector** – override the element used to find the product gallery (defaults to `media-gallery`).
   - **Shop identifier override** – manually supply the identifier passed to the Link Inc API (defaults to the shop’s permanent domain).
   - **API base URL** – base endpoint for the Link Inc influencer media API (defaults to `https://www.link.inc/api/shopify`).
   - **Request timeout (ms)** – client-side timeout for the API request.
   - **Maximum media items to prepend** – limit how many influencer media assets are added ahead of the native product media.

## API Contract

When the product page is loaded with `?userId=123`, the extension requests:

```
GET {API_BASE_URL}/{shopId}/{productId}/{userId}
```

Where:

- `API_BASE_URL` defaults to `https://www.link.inc/api/shopify`.
- `shopId` is either the configured override or the shop’s permanent domain.
- `productId` is the numeric Shopify product ID for the current page.

The endpoint should return a JSON array of media objects in the order they should appear (first item will be the first slide):

```json
[
  {
    "type": "video",
    "url": "https://www.link.inc/profiles/example/video.mp4",
    "previewImageUrl": "https://www.link.inc/profiles/example/video-thumbnail.png",
    "alt": "Optional accessible description",
    "mimeType": "video/mp4",
    "height": 1920,
    "width": 1080
  },
  {
    "type": "image",
    "url": "https://www.link.inc/profiles/example/image.jpg",
    "alt": "Optional accessible description",
    "height": 1024,
    "width": 1024
  }
]
```

| Field     | Required | Notes                                                                                 |
|-----------|----------|---------------------------------------------------------------------------------------|
| `type`    | Yes      | Must be `"image"` or `"video"` (case-insensitive).                                    |
| `url`     | Yes      | Direct URL to the media asset.                                                        |
| `previewImageUrl`   | Optional | Thumbnail/poster image for videos. Falls back to `url` when omitted.        |
| `alt`     | Optional | Accessible description, applied to `<img>` or `<video>` elements when provided.       |
| `mimeType`| Optional | MIME type for videos. Defaults to `video/mp4` when not supplied.                      |
| `height`  | Optional | Height for the media                                                                  |
| `width`   | Optional | Width for the media                                                                   |

Only valid entries are injected; invalid items or empty responses leave the gallery unchanged.

## Error Handling

- Missing `userId`, `productId`, or `shopId` aborts the fetch.
- Non-200 responses, request timeouts, or malformed payloads are logged to the console and surface a brief status message (hidden by default so it does not affect layout).
- Successful injections hide the status element and rely wholly on the theme’s existing gallery styling/behavior.


