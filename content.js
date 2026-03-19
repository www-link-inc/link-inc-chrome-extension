(async function () {
  /* ------------------------------------------------------------
     Helpers: get influencer ID, store, and product ID
  ------------------------------------------------------------ */
  function getInfluencerIdFromUrl() {
    try {
      return new URLSearchParams(window.location.search).get('link_influencer');
    } catch (e) {
      return null;
    }
  }

  function getStore() {
    return window.location.hostname;
  }

  function getProductId() {
    try {
      const id =
        window.ShopifyAnalytics?.meta?.product?.id ||
        window.meta?.product?.id ||
        document.querySelector('[data-product-id]')?.dataset?.productId ||
        document.querySelector('form[action*="/cart/add"] [name="id"]')?.value;
      return id ? String(id) : null;
    } catch (e) {
      return null;
    }
  }

  async function getInfluencerId() {
    const fromUrl = getInfluencerIdFromUrl();
    if (fromUrl && fromUrl.length) return fromUrl;
    return new Promise((resolve) => {
      chrome.storage.local.get('linkinc_influencer_id', (result) => {
        resolve(result.linkinc_influencer_id || null);
      });
    });
  }

  const influencerId = await getInfluencerId();
  if (!influencerId) {
    console.log('[Link.inc] No influencer id present, exiting');
    return;
  }

  const store = getStore();
  const productId = getProductId();
  if (!productId) {
    console.warn('[Link.inc] Could not determine product ID, exiting');
    return;
  }

  async function fetchInfluencer() {
    try {
      const url = `https://www.link.inc/api/${encodeURIComponent(store)}/${encodeURIComponent(influencerId)}/${encodeURIComponent(productId)}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      if (!res.ok) throw new Error('Request failed: ' + res.status);
      return await res.json();
    } catch (e) {
      console.error('[Link.inc] Error loading media items:', e);
      return null;
    }
  }

  const influencer = await fetchInfluencer();
  const mediaItems = influencer?.product?.mediaItems || [];
  if (!mediaItems.length) return;

  /* ============================================================
     BASE TEMPLATES
     Pre-baked HTML strings derived from the Liquid snippets.
     Placeholder tokens like [[MEDIA_ID]] are replaced at runtime
     by fillTemplate().
  ============================================================ */
  const BASE_TEMPLATES = {
    mobile: {
      // influencer-media-slide.liquid — type: image
      slideImage: `<li class="slider__item custom-slide link-custom-item" data-media-id="[[MEDIA_ID]]">
  <div class="product__media media">
    <img
      class="product__media-image"
      src="[[URL]]"
      alt="[[ALT]]"
      loading="lazy"
      width="auto"
      height="auto"
    >
  </div>
</li>`,

      // influencer-media-slide.liquid — type: video
      slideVideo: `<li class="slider__item custom-slide link-custom-item" data-media-id="[[MEDIA_ID]]">
  <div class="product__media media">
    <video
      class="product__media-video"
      data-media-id="[[MEDIA_ID]]"
      poster="[[PREVIEW_IMAGE_URL]]"
      playsinline
      width="100%"
      muted
      loop
    >
      <source src="[[URL]]" type="video/mp4">
    </video>
  </div>
</li>`,

      // influencer-media-thumb.liquid — type: image
      thumbImage: `<li class="slider__item link-custom-item" data-media-id="[[MEDIA_ID]]" style="position: relative;">
  <a href="[[URL]]" class="thumbnail thumbnail--media-image">
    <div class="img-ar img-ar--contain" style="--aspect-ratio:1;">
      <img class="theme-img" src="[[URL]]" alt="" height="80" width="80" />
    </div>
  </a>
</li>`,

      // influencer-media-thumb.liquid — type: video (note: capture used [[THUMBNAIL_URL]] as url param)
      thumbVideo: `<li class="slider__item link-custom-item" data-media-id="[[MEDIA_ID]]" style="position: relative;">
  <a href="[[URL]]" class="thumbnail thumbnail--media-image">
    <div class="img-ar img-ar--contain" style="--aspect-ratio:1;">
      <img class="theme-img" src="[[THUMBNAIL_URL]]" alt="" height="80" width="80" />
    </div>
    <div class="thumbnail__badge">
      <svg class="icon icon--full-color icon-video-badge-full-color" viewBox="0 0 26 26">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M1 25h24V1H1v24z"></path>
        <path class="icon-video-badge-full-color-outline" d="M.5 25v.5h25V.5H.5V25z"></path>
        <path class="icon-video-badge-full-color-element"
          d="M9.718 6.72a1 1 0 0 0-1.518.855v10.736a1 1 0 0 0 1.562.827l8.35-5.677a1 1 0 0 0-.044-1.682l-8.35-5.06z"
          opacity=".6"></path>
      </svg>
    </div>
  </a>
</li>`
    },

    desktop: {
      collageItem: {
        // influencer-media-collage-item.liquid — type: image
        image: `<div class="product-media-collage__item link-custom-item" data-media-id="[[TEMPLATE_MEDIA_ID]]">
  <a class="show-gallery" href="[[URL]]">
    <div id="[[WRAPPER_ID]]" class="product-media-wrapper" data-media-id="[[TEMPLATE_MEDIA_ID]]" tabindex="-1">
      <div class="product-media product-media--image">
        <div class="img-ar img-ar--contain" style="--aspect-ratio: [[ASPECT_RATIO]]">
          <img src="[[URL]]" class="theme-img" width="auto" height="auto" loading="lazy">
        </div>
      </div>
    </div>
  </a>
</div>`,

        // influencer-media-collage-item.liquid — type: video
        video: `<div class="product-media-collage__item link-custom-item" data-media-id="[[TEMPLATE_MEDIA_ID]]">
  <div id="[[WRAPPER_ID]]" class="product-media-wrapper" data-media-id="[[TEMPLATE_MEDIA_ID]]" tabindex="-1">
    <deferred-media
      class="product-media product-media--video product-media--frame video-section video-section--played"
      data-video-type="external"
      data-video-id=""
      data-enable-video-looping="true"
      data-autoplay="true"
      style="padding-bottom: [[ASPECT_RATIO]]%"
      loaded=""
    >
      <div class="product-media__poster img-fill">
        <img src="[[PREVIEW_IMAGE_URL]]" class="theme-img" height="auto" width="auto">
      </div>
      <template>
        <video-component
          class="has-video"
          data-video-id="[[TEMPLATE_MEDIA_ID]]"
          data-autoplay="true"
          data-background="true"
          data-natural-width="true"
        >
          <video playsinline controls autoplay muted loop preload="metadata" preview="[[PREVIEW_IMAGE_URL]]">
            <source src="[[URL]]" type="video/mp4">
          </video>
        </video-component>
      </template>
      <video-component
        class="has-video"
        data-video-id="[[TEMPLATE_MEDIA_ID]]"
        data-autoplay="true"
        data-background="true"
        data-natural-width="true"
      >
        <video playsinline controls autoplay muted loop preload="metadata">
          <source src="[[URL]]" type="video/mp4">
          <img loading="lazy" hidden src="[[PREVIEW_IMAGE_URL]]" height="auto" width="auto">
        </video>
      </video-component>
    </deferred-media>
  </div>
</div>`
      },

      // influencer-media-viewer-thumb.liquid
      viewerThumb: `<button
  class="gallery-viewer__thumb link-custom-item"
  type="button"
  data-custom="true"
  data-media-id="[[MEDIA_ID]]"
  data-zoom-url="[[ZOOM_URL]]"
  aria-label="View influencer media"
>
  <img
    src="[[URL]]"
    alt=""
    loading="lazy"
    width="80"
    height="80"
  >
</button>`,

      carouselSlide: {
        // influencer-media-carousel-slide.liquid — type: image
        image: `<div class="slider__item link-custom-item" role="group" aria-roledescription="Slide" data-media-id="[[MEDIA_ID]]">
  <a class="block show-gallery" href="[[ZOOM_URL]]" aria-label="Load image in gallery view" data-loaded="">
    <div id="[[WRAPPER_ID]]" class="product-media-wrapper" data-media-id="[[TEMPLATE_MEDIA_ID]]" tabindex="-1">
      <div class="product-media product-media--image">
        <div class="img-ar img-ar--contain" style="--aspect-ratio: [[ASPECT_RATIO]]">
          <img
            src="[[URL]]"
            alt="[[ALT]]"
            width="1600"
            height="1600"
            loading="eager"
            sizes="(min-width: 1600px) 800px, (min-width: 768px) 50vw, 100vw"
            class="theme-img"
          >
        </div>
      </div>
    </div>
  </a>
</div>`,

        // influencer-media-carousel-slide.liquid — type: video
        video: `<div class="slider__item link-custom-item" role="group" aria-roledescription="Slide" data-media-id="[[MEDIA_ID]]">
  <a class="block show-gallery" href="[[ZOOM_URL]]" aria-label="Load image in gallery view" data-loaded="">
    <div id="[[WRAPPER_ID]]" class="product-media-wrapper" data-media-id="[[TEMPLATE_MEDIA_ID]]" tabindex="-1">
      <div class="product-media product-media--video">
        <div class="img-ar img-ar--contain" style="position: relative; --aspect-ratio: 1">
          <video
            class="theme-img"
            data-media-id="[[TEMPLATE_MEDIA_ID]]"
            poster="[[PREVIEW_IMAGE_URL]]"
            playsinline
            muted
            loop
            loading="eager"
            style="position: absolute; top: 0; left: 50%; transform: translateX(-50%); height: 100%;"
          >
            <source src="[[URL]]" type="video/mp4">
          </video>
        </div>
      </div>
    </div>
  </a>
</div>`
      },

      carouselThumb: {
        // influencer-media-carousel-thumb.liquid — type: image
        image: `<li class="slider__item link-custom-item" data-media-id="[[MEDIA_ID]]">
  <a class="thumbnail thumbnail--media-image" href="[[ZOOM_URL]]">
    <div class="img-ar img-ar--contain" style="--aspect-ratio: 1">
      <img
        src="[[URL]]"
        alt=""
        width="auto"
        height="auto"
        sizes="65px"
        class="theme-img"
      >
    </div>
  </a>
</li>`,

        // influencer-media-carousel-thumb.liquid — type: video (same structure)
        video: `<li class="slider__item link-custom-item" data-media-id="[[MEDIA_ID]]">
  <a class="thumbnail thumbnail--media-image" href="[[ZOOM_URL]]">
    <div class="img-ar img-ar--contain" style="--aspect-ratio: 1">
      <img
        src="[[URL]]"
        alt=""
        width="auto"
        height="auto"
        sizes="65px"
        class="theme-img"
      >
    </div>
  </a>
</li>`
      }
    },

    motion: {
      slide: {
        // influencer-media-motion-slide.liquid — type: image
        image: `<div class="product-main-slide link-custom-item" data-index="[[INDEX]]">
  <div data-product-image-main="" class="product-image-main">
    <div class="image-wrap" style="height: 0; padding-bottom: [[ASPECT_RATIO_PCT]]%;">
      <image-element data-aos="image-fade-in" data-aos-offset="150">
        <img
          class="photoswipe__image image-element"
          src="[[URL]]"
          alt="[[ALT]]"
          width="1800"
          height="1800"
          loading="eager"
          data-index="[[INDEX]]"
          data-photoswipe-src="[[URL]]"
          data-photoswipe-width="1800"
          data-photoswipe-height="1800"
        >
      </image-element>
      <button type="button" class="btn btn--no-animate btn--body btn--circle js-photoswipe__zoom product__photo-zoom">
        <svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-search" viewBox="0 0 64 64"><title>icon-search</title><path d="M47.16 28.58A18.58 18.58 0 1 1 28.58 10a18.58 18.58 0 0 1 18.58 18.58ZM54 54 41.94 42"></path></svg>
        <span class="icon__fallback-text">Close (esc)</span>
      </button>
    </div>
  </div>
</div>`,

        // influencer-media-motion-slide.liquid — type: video
        video: `<div class="product-main-slide link-custom-item" data-index="[[INDEX]]">
  <div data-product-image-main="" class="product-image-main">
    <div class="image-wrap hide" style="height: 0; padding-bottom: [[ASPECT_RATIO_PCT]]%;">
      <image-element data-aos="image-fade-in" data-aos-offset="150">
        <img
          class="photoswipe__image image-element"
          src="[[PREVIEW_IMAGE_URL]]"
          alt="[[ALT]]"
          width="1800"
          height="1800"
          loading="eager"
          data-index="[[INDEX]]"
          data-photoswipe-src="[[PREVIEW_IMAGE_URL]]"
          data-photoswipe-width="1800"
          data-photoswipe-height="1800"
        >
      </image-element>
    </div>
    <div class="product__video-wrapper" data-video-type="mp4" data-video-style="muted" style="padding-bottom: [[ASPECT_RATIO_PCT]]%;">
      <video
        playsinline
        loop
        muted
        controlslist="nodownload"
        poster="[[PREVIEW_IMAGE_URL]]"
        data-video-type="mp4"
        data-video-style="muted"
        class="product__video"
      >
        <source src="[[URL]]" type="video/mp4">
        Your browser does not support the video tag.
      </video>
    </div>
  </div>
</div>`
      },

      thumb: {
        // influencer-media-motion-thumb.liquid — type: image
        image: `<div class="product__thumb-item link-custom-item" data-index="[[INDEX]]">
  <a href="[[URL]]" data-product-thumb="" class="product__thumb js-no-transition" data-index="[[INDEX]]" data-id="[[MEDIA_ID]]">
    <div class="image-wrap image-wrap__thumbnail loaded" style="height: 0; padding-bottom: [[ASPECT_RATIO_PCT]]%;">
      <image-element data-aos="image-fade-in" data-aos-offset="150">
        <img
          src="[[THUMB_URL]]"
          alt="[[ALT]]"
          width="540"
          height="540"
          loading="eager"
          class="appear-delay-[[INDEX]] image-element"
          sizes="(min-width: 769px) 80px, 100vw"
        >
      </image-element>
    </div>
  </a>
</div>`,

        // influencer-media-motion-thumb.liquid — type: video (adds play icon)
        video: `<div class="product__thumb-item link-custom-item" data-index="[[INDEX]]">
  <a href="[[URL]]" data-product-thumb="" class="product__thumb js-no-transition" data-index="[[INDEX]]" data-id="[[MEDIA_ID]]">
    <div class="image-wrap image-wrap__thumbnail loaded" style="height: 0; padding-bottom: [[ASPECT_RATIO_PCT]]%;">
      <span class="product__thumb-icon">
        <svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-play" viewBox="18.24 17.35 24.52 28.3">
          <path fill="#323232" d="M22.1 19.151v25.5l20.4-13.489-20.4-12.011z"></path>
        </svg>
      </span>
      <image-element data-aos="image-fade-in" data-aos-offset="150">
        <img
          src="[[THUMB_URL]]"
          alt="[[ALT]]"
          width="540"
          height="540"
          loading="eager"
          class="appear-delay-[[INDEX]] image-element"
          sizes="(min-width: 769px) 80px, 100vw"
        >
      </image-element>
    </div>
  </a>
</div>`
      }
    }
  };

  /* Small theme overrides object (expandable) */
  const THEME_OVERRIDES = {
    'Dawn': {},
    'Debut': {},
    'Symmetry': {}
  };

  function getTemplate(componentType, device = 'mobile', themeInfo = null) {
    // theme override first (if present)
    if (themeInfo?.theme) {
      const themeTemplates = THEME_OVERRIDES[themeInfo.theme];
      if (themeTemplates?.[device]?.[componentType]) {
        return themeTemplates[device][componentType];
      }
    }
    return BASE_TEMPLATES[device]?.[componentType] || null;
  }

  /* ============================================================
     THEME + LAYOUT DETECTION (robust, Symmetry-aware)
  ============================================================ */
  function detectThemeAndLayout() {
    const shopifyTheme = window.Shopify?.theme;
    let themeName = shopifyTheme?.name || null;

    // fallback DOM heuristics
    if (!themeName) {
      if (document.querySelector('[data-product-single-media-group]') || document.querySelector('.product-slideshow')) themeName = 'Motion';
      else if (document.querySelector('media-gallery') || document.querySelector('.product-media-collage')) themeName = 'Dawn';
      else if (document.querySelector('.product-single__media') || document.querySelector('.product__photo')) themeName = 'Debut';
      else if (document.querySelector('.product-single__photos')) themeName = 'Brooklyn';
      else themeName = 'default';
    }

    // default layout
    let layout = 'auto';

    // collage (Dawn 2.0)
    const collage = document.querySelector('.product-media-collage');
    if (collage) {
      layout = collage.classList.contains('product-media-collage--style-2') ? 'collage-style-2' : 'collage-style-1';
      return { theme: themeName, layout };
    }

    // carousel with thumbnails detection
    const thumbnails = document.querySelector('.carousel.thumbnails, .thumbnails, .product__thumbs, .product__media-thumbnails, .product__thumbs--left, .product__media-thumbnails--left');

    if (thumbnails) {
      // check explicit media-gallery flags (Symmetry)
      const mediaGallery = document.querySelector('media-gallery');
      const symmetryBeside = mediaGallery?.classList.contains('media-gallery--layout-carousel-beside');
      const symmetryLeft = mediaGallery?.classList.contains('product-column-left');

      // try multiple heuristics
      const classLeft =
        thumbnails.classList.contains('product__thumbs--left') ||
        thumbnails.classList.contains('product__media-thumbnails--left') ||
        thumbnails.classList.contains('thumbnails-left');

      const computedOrderLeft = (() => {
        try {
          return window.getComputedStyle(thumbnails).order === '-1';
        } catch (e) { return false; }
      })();

      // If media-gallery signals "beside" and product-column-left => left
      const isLeft = symmetryBeside && symmetryLeft || classLeft || computedOrderLeft || thumbnails.previousElementSibling == null;

      layout = isLeft ? 'carousel-thumbnails-left' : 'carousel-thumbnails-below';
      return { theme: themeName, layout };
    }

    // column layout fallback (one vs two columns)
    const mainImage = document.querySelector('.main-image, .product__media, .product-single__media');
    if (mainImage) {
      const grid = mainImage.closest('.grid, .product__media-wrapper');
      if (grid) {
        const gridStyle = window.getComputedStyle(grid);
        const columns = (gridStyle.gridTemplateColumns || '').split(/\s+/).filter(Boolean).length || 1;
        layout = columns === 1 ? 'one-column' : 'two-column';
      } else {
        layout = 'one-column';
      }
    }

    return { theme: themeName, layout };
  }

  const themeInfo = detectThemeAndLayout();
  const isMotionTheme = !!document.querySelector('[data-product-single-media-group]');

  /* ============================================================
     Utilities
  ============================================================ */
  function uid(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`; }

  function waitFor(selector, timeout = 2000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const id = setInterval(() => {
        const el = document.querySelector(selector);
        if (el) { clearInterval(id); resolve(el); }
        if (Date.now() - start > timeout) { clearInterval(id); resolve(null); }
      }, 50);
    });
  }

  function waitForMediaLoad(el, timeout = 20000) {
    return new Promise(resolve => {
      if (!el) return resolve();
      try {
        if ((el.tagName === 'IMG' && el.complete) || (el.tagName === 'VIDEO' && el.readyState >= 1)) return resolve();
      } catch (e) { return resolve(); }

      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };

      if (el.tagName === 'IMG') {
        el.addEventListener('load', finish, { once: true });
        el.addEventListener('error', finish, { once: true });
      } else if (el.tagName === 'VIDEO') {
        el.addEventListener('loadedmetadata', finish, { once: true });
        el.addEventListener('error', finish, { once: true });
      }
      setTimeout(finish, timeout);
    });
  }

  function fillTemplate(template, data) {
    if (!template) return '';
    return Object.keys(data).reduce((html, key) => {
      const value = data[key] == null ? '' : String(data[key]);
      const pattern = new RegExp(`\\[\\[${key}\\]\\]`, 'g');
      return html.replace(pattern, value);
    }, template);
  }

  function renderTemplate(template, data = {}) {
    const html = fillTemplate(template, data).trim();
    if (!html) return null;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    return tpl.content.firstElementChild;
  }

  function calculateAspectRatio(item, multiply, fallbackValue) {
    if (!item.height || !item.width) return fallbackValue;
    const ratio = item.height / item.width;
    return multiply ? ratio * 100 : ratio;
  }

  /* ============================================================
     Builder functions
  ============================================================ */

  function buildMobileSlide(item, id) {
    const templateKey = item.type === 'video' ? 'slideVideo' : 'slideImage';
    const template = getTemplate(templateKey, 'mobile', themeInfo);
    if (!template) {
      console.warn('[Link.inc] Missing mobile slide template for', templateKey);
      return null;
    }
    const slideData = {
      MEDIA_ID: id,
      URL: item.url,
      ALT: item.alt || 'Influencer media'
    };
    if (item.type === 'video') {
      slideData.PREVIEW_IMAGE_URL = item.previewImageUrl || '';
      slideData.ASPECT_RATIO = calculateAspectRatio(item, false, 1.7777778);
      slideData.TEMPLATE_ID = `template--${id}__main-${id}`;
    }
    return renderTemplate(template, slideData);
  }

  function buildMobileThumb(item, id, isFirst) {
    const thumbImg = item.type === 'video' ? (item.previewImageUrl || item.url) : item.url;
    const templateKey = item.type === 'video' ? 'thumbVideo' : 'thumbImage';
    const template = getTemplate(templateKey, 'mobile', themeInfo);
    if (!template) {
      console.warn('[Link.inc] Missing mobile thumb template for', templateKey);
      return null;
    }
    const thumb = renderTemplate(template, { MEDIA_ID: id, URL: item.url, THUMBNAIL_URL: thumbImg });
    if (!thumb) return null;
    if (isFirst) {
      const anchor = thumb.querySelector('a');
      if (anchor) anchor.id = 'click-this-id';
      else thumb.id = 'click-this-id';
    }
    return thumb;
  }

  function buildDesktopCollageItem(item, id) {
    const wrapperId = `FeaturedMedia-${id}-wrapper`;
    const templateDataMediaId = `template--${id}__main-${id}`;
    const templateKey = item.type === 'video' ? 'video' : 'image';
    const template = getTemplate('collageItem', 'desktop', themeInfo)?.[templateKey];
    if (!template) return null;
    const data = { WRAPPER_ID: wrapperId, TEMPLATE_MEDIA_ID: templateDataMediaId, URL: item.url };
    if (item.type === 'video') {
      data.PREVIEW_IMAGE_URL = item.previewImageUrl ?? '';
      data.ASPECT_RATIO = calculateAspectRatio(item, true, 177.77778);
    } else {
      data.ASPECT_RATIO = calculateAspectRatio(item, false, 1);
    }
    return renderTemplate(template, data);
  }

  function buildDesktopViewerThumb(item, id, isFirst = false) {
    const template = getTemplate('viewerThumb', 'desktop', themeInfo);
    if (!template) return null;
    const thumb = renderTemplate(template, { URL: item.url, MEDIA_ID: id, ZOOM_URL: item.zoomUrl || item.url });
    if (!thumb) return null;
    if (isFirst) thumb.id = 'click-this-id';
    return thumb;
  }

  function buildDesktopCarouselSlide(item, id) {
    const templateKey = item.type === 'video' ? 'video' : 'image';
    const template = getTemplate('carouselSlide', 'desktop', themeInfo)?.[templateKey];
    if (!template) {
      console.warn('[Link.inc] Missing desktop carousel slide template for', templateKey);
      return null;
    }
    const wrapperId = `FeaturedMedia-template--${id}__main-${id}-wrapper`;
    const templateDataMediaId = `template--${id}__main-${id}`;
    const data = {
      MEDIA_ID: id,
      WRAPPER_ID: wrapperId,
      TEMPLATE_MEDIA_ID: templateDataMediaId,
      URL: item.url,
      ALT: item.alt || 'Influencer media',
      ZOOM_URL: item.zoomUrl || item.url
    };
    if (item.type === 'video') {
      data.PREVIEW_IMAGE_URL = item.previewImageUrl ?? '';
      data.ASPECT_RATIO = calculateAspectRatio(item, false, 1.7777778);
    } else {
      data.ASPECT_RATIO = calculateAspectRatio(item, false, 1);
    }
    const element = renderTemplate(template, data);
    if (!element) console.warn('[Link.inc] Failed to render carousel slide element');
    return element;
  }

  function buildDesktopCarouselThumb(item, id, isFirst = false) {
    const thumbImg = item.type === 'video' ? (item.previewImageUrl || item.url) : item.url;
    const templateKey = item.type === 'video' ? 'video' : 'image';
    const template = getTemplate('carouselThumb', 'desktop', themeInfo)?.[templateKey];
    if (!template) {
      console.warn('[Link.inc] Missing desktop carousel thumb template for', templateKey);
      return null;
    }
    const thumb = renderTemplate(template, { MEDIA_ID: id, URL: thumbImg, ZOOM_URL: item.zoomUrl || item.url, ASPECT_RATIO: calculateAspectRatio(item, false, 1) });
    if (!thumb) {
      console.warn('[Link.inc] Failed to render carousel thumb element');
      return null;
    }
    const anchor = thumb.querySelector('a');
    if (isFirst) {
      if (anchor) anchor.id = 'click-this-id';
      else thumb.id = 'click-this-id';
    }
    return thumb;
  }

  function buildMotionSlide(item, index) {
    const templateKey = item.type === 'video' ? 'video' : 'image';
    const template = BASE_TEMPLATES.motion?.slide?.[templateKey];
    if (!template) {
      console.warn('[Link.inc] Missing Motion slide template for', templateKey);
      return null;
    }
    const aspectRatioPct = calculateAspectRatio(item, true, 140);
    const data = {
      INDEX: index,
      MEDIA_ID: uid(`motion-${index}`),
      URL: item.url,
      ALT: item.alt || 'Influencer media',
      ASPECT_RATIO_PCT: aspectRatioPct
    };
    if (item.type === 'video') {
      data.PREVIEW_IMAGE_URL = item.previewImageUrl || '';
    }
    return renderTemplate(template, data);
  }

  function buildMotionThumb(item, index) {
    const templateKey = item.type === 'video' ? 'video' : 'image';
    const template = BASE_TEMPLATES.motion?.thumb?.[templateKey];
    if (!template) {
      console.warn('[Link.inc] Missing Motion thumb template for', templateKey);
      return null;
    }
    const thumbUrl = item.type === 'video' ? (item.previewImageUrl || item.url) : item.url;
    const aspectRatioPct = calculateAspectRatio(item, true, 140);
    const data = {
      INDEX: index,
      MEDIA_ID: uid(`motion-thumb-${index}`),
      URL: thumbUrl,
      THUMB_URL: thumbUrl,
      ALT: item.alt || 'Influencer media',
      ASPECT_RATIO_PCT: aspectRatioPct,
      PREVIEW_IMAGE_URL: item.previewImageUrl || ''
    };
    return renderTemplate(template, data);
  }

  /* ============================================================
     Central build loop
  ============================================================ */
  const createdSlides = [];
  const createdThumbs = [];
  const createdDesktopCollage = [];
  const createdViewerThumbs = [];
  const createdDesktopCarouselSlides = [];
  const createdDesktopCarouselThumbs = [];
  const createdMotionSlides = [];
  const createdMotionThumbs = [];

  let desktopViewerThumbCount = 0;

  mediaItems.forEach((item, index) => {
    const id = uid(`media-${index}`);

    const slide = buildMobileSlide(item, id);
    if (slide) createdSlides.push(slide);

    const thumb = buildMobileThumb(item, id, index === 0);
    if (thumb) createdThumbs.push(thumb);

    const collageItem = buildDesktopCollageItem(item, id);
    if (collageItem) createdDesktopCollage.push(collageItem);

    const carouselSlide = buildDesktopCarouselSlide(item, id);
    if (carouselSlide) {
      createdDesktopCarouselSlides.push(carouselSlide);
    }

    const carouselThumb = buildDesktopCarouselThumb(item, id, index === 0);
    if (carouselThumb) {
      createdDesktopCarouselThumbs.push(carouselThumb);
    }

    if (item.type === 'image') {
      const viewerThumb = buildDesktopViewerThumb(item, id, desktopViewerThumbCount === 0);
      if (viewerThumb) {
        createdViewerThumbs.push(viewerThumb);
        desktopViewerThumbCount++;
      }
    }

    if (isMotionTheme) {
      const motionSlide = buildMotionSlide(item, index);
      if (motionSlide) createdMotionSlides.push(motionSlide);
      const motionThumb = buildMotionThumb(item, index);
      if (motionThumb) createdMotionThumbs.push(motionThumb);
    }
  });

  /* ============================================================
     MOBILE insertion
  ============================================================ */
  (function initMobileFlow() {
    Promise.all([
      waitFor('carousel-slider.mobile-only .slider__grid', 4000),
      waitFor('carousel-slider.thumbnails.mobile-only ul.slider__grid', 4000),
      waitFor('media-gallery', 4000)
    ]).then(([mainGrid, thumbGrid, galleryEl]) => {
      if (!mainGrid || !thumbGrid) return;

      [...createdSlides].slice().reverse().forEach(n => mainGrid.prepend(n));
      [...createdThumbs].slice().reverse().forEach(n => thumbGrid.prepend(n));

      try { mainGrid.closest('carousel-slider')?.refresh?.(); } catch (e) {}
      try { thumbGrid.closest('carousel-slider')?.refresh?.(); } catch (e) {}

      if (galleryEl) {
        try {
          galleryEl.mediaLists = [
            galleryEl.querySelectorAll('.main-image .slider__item'),
            galleryEl.querySelectorAll('.product-media-collage__item'),
            galleryEl.querySelectorAll('.thumbnails .slider__item')
          ];
        } catch (e) {}
      }

      requestAnimationFrame(() => {
        setTimeout(async () => {
          const firstThumb = document.getElementById('click-this-id');
          const firstMedia = document.querySelector('.custom-slide:first-of-type img, .custom-slide:first-of-type video');
          await waitForMediaLoad(firstMedia);
          firstThumb?.click();
        }, 500);
      });
    }).catch(() => {});
  })();

  /* ============================================================
     Desktop collage insertion
  ============================================================ */
  (function insertDesktopCollage() {
    let attempts = 0;
    const maxAttempts = 600;
    const interval = setInterval(() => {
      attempts++;
      const collage = document.querySelector('.main-image .product-media-collage.desktop-only');
      if (!collage) {
        if (attempts >= maxAttempts) clearInterval(interval);
        return;
      }
      clearInterval(interval);

      const oldActive = collage.querySelector('.is-active');
      if (oldActive) oldActive.classList.remove('is-active');

      if (createdDesktopCollage.length > 0) createdDesktopCollage[0].classList.add('is-active');

      [...createdDesktopCollage].slice().reverse().forEach(el => collage.prepend(el));
    }, 50);
  })();

  /* ============================================================
     Desktop carousel insertion
  ============================================================ */
  (function insertDesktopCarousel() {
    if (createdDesktopCarouselSlides.length === 0 || createdDesktopCarouselThumbs.length === 0) {
      console.warn('[Link.inc] No carousel items to insert!');
      return;
    }

    Promise.all([
      waitFor('.main-image carousel-slider:not(.mobile-only) .slider__grid', 4000),
      waitFor('.thumbnails:not(.mobile-only) ul.slider__grid', 4000),
      waitFor('media-gallery', 4000)
    ]).then(([mainGrid, thumbGrid, galleryEl]) => {
      const mainSlider = mainGrid.closest('carousel-slider');
      const thumbSlider = thumbGrid.closest('carousel-slider');

      // remove old active classes
      const oldActiveSlide = mainGrid.querySelector('.is-active');
      if (oldActiveSlide) { oldActiveSlide.classList.remove('is-active'); console.log('[Link.inc] Removed old active slide'); }
      const oldActiveThumb = thumbGrid.querySelector('.is-active');
      if (oldActiveThumb) { oldActiveThumb.classList.remove('is-active'); console.log('[Link.inc] Removed old active thumb'); }

      // insert slides
      [...createdDesktopCarouselSlides].slice().reverse().forEach((n) => {
        mainGrid.prepend(n);
      });

      // insert thumbs
      [...createdDesktopCarouselThumbs].slice().reverse().forEach((n) => {
        thumbGrid.prepend(n);
      });

      // post-insert activation
      const firstSlide = mainGrid.querySelector('.slider__item:first-of-type');
      const firstThumb = thumbGrid.querySelector('.slider__item:first-of-type');
      if (firstSlide) { firstSlide.classList.add('is-active'); }
      else console.warn('[Link.inc] No first slide found to activate!');

      if (firstThumb) { firstThumb.classList.add('is-active'); }
      else console.warn('[Link.inc] No first thumb found to activate!');

      try { mainSlider?.refresh?.(); } catch (e) { console.warn('[Link.inc] Failed to refresh main slider', e); }
      try { thumbSlider?.refresh?.(); } catch (e) { console.warn('[Link.inc] Failed to refresh thumb slider', e); }

      // update gallery lists if present
      if (galleryEl) {
        try {
          galleryEl.mediaLists = [
            galleryEl.querySelectorAll('.main-image .slider__item'),
            galleryEl.querySelectorAll('.product-media-collage__item'),
            galleryEl.querySelectorAll('.thumbnails .slider__item')
          ];
        } catch (e) { console.warn('[Link.inc] Failed to update gallery media lists', e); }
      }

      // final activation (click the thumb / wait for its media)
      requestAnimationFrame(() => {
        setTimeout(async () => {
          const firstThumbClickable = document.getElementById('click-this-id');
          const firstSlideMedia = mainGrid.querySelector('.slider__item:first-of-type img, .slider__item:first-of-type video');

          if (firstSlideMedia) {
            await waitForMediaLoad(firstSlideMedia);
          }

          if (firstThumbClickable) {
            try { firstThumbClickable.click(); } catch (e) { console.warn('[Link.inc] Click failed', e); }
          } else {
            console.warn('[Link.inc] No click-this-id element found to click');
          }
        }, 500);
      });
    }).catch((error) => {
      console.error('[Link.inc] Error in desktop carousel insertion:', error);
    });
  })();

  /* ============================================================
     Desktop viewer thumbs insertion
  ============================================================ */
  (function insertDesktopViewerThumbs() {
    let attempts = 0;
    const maxAttempts = 600;
    const interval = setInterval(() => {
      attempts++;
      const viewerThumbs = document.querySelector('.gallery-viewer__thumbs');
      if (!viewerThumbs) {
        if (attempts >= maxAttempts) clearInterval(interval);
        return;
      }
      clearInterval(interval);
      if (createdViewerThumbs.length === 0) return;
      const old = viewerThumbs.querySelector('.gallery-viewer__thumb--active');
      if (old) old.classList.remove('gallery-viewer__thumb--active');
      createdViewerThumbs[0].classList.add('gallery-viewer__thumb--active');
      [...createdViewerThumbs].slice().reverse().forEach(t => viewerThumbs.prepend(t));
    }, 50);
  })();

  /* ============================================================
     Desktop viewer warm-up: set initial zoom image
  ============================================================ */
  (function warmDesktopViewer() {
    let warmed = false;
    function w(selector, timeout = 3000) {
      return new Promise((resolve, reject) => {
        const start = Date.now();
        const timer = setInterval(() => {
          const el = document.querySelector(selector);
          if (el) { clearInterval(timer); resolve(el); }
          else if (Date.now() - start > timeout) { clearInterval(timer); reject('timeout'); }
        }, 50);
      });
    }

    Promise.all([w('gallery-viewer.gallery-viewer--zoomable'), w('.gallery-viewer__thumb[data-custom="true"]')])
      .then(([viewerEl, firstThumb]) => {
        if (warmed) return;
        const zoomUrl = firstThumb?.dataset?.zoomUrl;
        const zoomContainer = viewerEl?.querySelector('.gallery-viewer__zoom-container');
        if (zoomUrl && zoomContainer) {
          zoomContainer.innerHTML = `<img src="${zoomUrl}" class="gallery-viewer__zoom-img" style="height:100%;width:auto;position:absolute;left:50%;transform:translateX(-50%);top:0;">`;
        }
        viewerEl?.querySelectorAll('.gallery-viewer__thumb')?.forEach(t => t.classList.remove('gallery-viewer__thumb--active'));
        firstThumb?.classList.add('gallery-viewer__thumb--active');
        warmed = true;
      })
      .catch(() => {});
  })();

  /* ============================================================
     Motion (Archetype) gallery insertion
  ============================================================ */
  (function insertMotionGallery() {
    if (!isMotionTheme) return;
    if (createdMotionSlides.length === 0) return;

    Promise.all([
      waitFor('[data-product-photos]', 4000),
      waitFor('[data-product-thumbs]', 4000)
    ]).then(([slideshowEl, thumbsEl]) => {
      if (!slideshowEl) return;

      const thumbsScroller = thumbsEl ? thumbsEl.querySelector('.product__thumbs--scroller') : null;
      const n = createdMotionSlides.length;
      // img[data-index] is a PhotoSwipe-only counter that only increments for image slides (not video)
      const nImages = createdMotionSlides.filter(el => !el.querySelector('video')).length;

      // Shift data-index on existing slides so our items occupy 0..n-1
      slideshowEl.querySelectorAll('.product-main-slide:not(.link-custom-item)').forEach(slide => {
        const oldIdx = parseInt(slide.dataset.index || '0', 10);
        slide.dataset.index = oldIdx + n;
        // Also shift the img's data-index (PhotoSwipe image counter, images only)
        const img = slide.querySelector('img[data-index]');
        if (img) {
          const oldImgIdx = parseInt(img.dataset.index || '0', 10);
          img.dataset.index = oldImgIdx + nImages;
        }
      });

      // Shift data-index on existing thumbs
      if (thumbsScroller) {
        thumbsScroller.querySelectorAll('.product__thumb-item').forEach(item => {
          const oldIdx = parseInt(item.dataset.index || '0', 10);
          item.dataset.index = oldIdx + n;
        });
        thumbsScroller.querySelectorAll('[data-product-thumb]').forEach(anchor => {
          const oldIdx = parseInt(anchor.dataset.index || '0', 10);
          anchor.dataset.index = oldIdx + n;
        });
      }

      // Insert slides via Flickity API when available, otherwise raw DOM
      const Flkty = window.Flickity;
      const flkty = Flkty ? Flkty.data(slideshowEl) : null;

      if (flkty) {
        flkty.prepend(createdMotionSlides);
      } else {
        [...createdMotionSlides].slice().reverse().forEach(el => slideshowEl.prepend(el));
      }

      // Insert thumbs
      if (thumbsScroller) {
        [...createdMotionThumbs].slice().reverse().forEach(el => thumbsScroller.prepend(el));
      }

      // Activate the first injected slide/thumb
      requestAnimationFrame(() => {
        setTimeout(async () => {
          const firstSlideMedia = slideshowEl.querySelector('.product-main-slide:first-child img, .product-main-slide:first-child video');
          if (firstSlideMedia) await waitForMediaLoad(firstSlideMedia);

          if (flkty) {
            try { flkty.select(0, false, true); } catch (e) {}
            // Also sync the thumb Flickity instance if it exists independently
            if (thumbsEl) {
              const thumbFlkty = Flkty ? Flkty.data(thumbsEl) : null;
              if (thumbFlkty) { try { thumbFlkty.select(0, false, true); } catch (e) {} }
            }
          }

          // Let Motion's own JS handle the thumb click to sync everything.
          // We must wait until Motion has bound its click listener on [data-product-thumb],
          // otherwise clicking the <a> tag will navigate away to the image URL.
          const firstThumb = thumbsScroller ? thumbsScroller.querySelector('[data-product-thumb]') : null;
          if (firstThumb) {
            let attempts = 0;
            const maxAttempts = 40; // 40 * 100ms = 4s max wait
            const tryClick = () => {
              attempts++;
              const evt = new MouseEvent('click', { bubbles: true, cancelable: true });
              const wasHandled = !firstThumb.dispatchEvent(evt);
              if (!wasHandled && attempts < maxAttempts) {
                setTimeout(tryClick, 100);
              } else if (!wasHandled) {
                console.warn('[Link.inc] Motion thumb click not handled after max attempts');
              }
            };
            try { tryClick(); } catch (e) { console.warn('[Link.inc] Motion thumb click failed', e); }
          }
        }, 300);
      });
    }).catch(e => {
      console.error('[Link.inc] Motion gallery insertion error:', e);
    });
  })();

})(); // end IIFE
