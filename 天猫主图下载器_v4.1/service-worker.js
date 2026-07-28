const collectedImages = new Map();

function getTabIdFromUrl(url) {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname;
    if (hostname.includes('tmall') || hostname.includes('taobao')) {
      return hostname + parsed.pathname;
    }
  } catch (e) {}
  return 'default';
}

function normalizeUrl(url) {
  let u = url;
  if (u.startsWith('//')) u = 'https:' + u;
  if (u.startsWith('http:')) u = u.replace('http:', 'https:');
  u = u.replace(/_\d+x\d+[^.]*\./g, '.');
  u = u.replace(/_\d+x\d+\./g, '.');
  u = u.replace(/_[a-z0-9]+\.(jpg|jpeg|png)/gi, '.$1');
  u = u.replace(/\.jpg_\.[a-z]+$/i, '.jpg');
  u = u.replace(/\.jpeg_\.[a-z]+$/i, '.jpg');
  u = u.replace(/\.png_\.[a-z]+$/i, '.png');
  u = u.replace(/\.webp$/i, '.jpg');
  u = u.replace(/\.gif$/i, '.jpg');
  if (!/\.(jpg|jpeg|png)$/i.test(u)) u += '.jpg';
  return u;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = request.url;

  if (url.includes('alicdn.com') && /\.(jpg|jpeg|png|webp|gif)$/i.test(url)) {
    if (url.includes('imgextra')) return;
    if (url.includes('logo') || url.includes('icon') || url.includes('avatar') || url.includes('brand')) return;

    const tabKey = getTabIdFromUrl(request.referrer || url);
    let images = collectedImages.get(tabKey);
    if (!images) {
      images = [];
      collectedImages.set(tabKey, images);
    }

    const originalUrl = normalizeUrl(url);
    if (!images.find(img => img.original === originalUrl)) {
      images.push({ thumbnail: url, original: originalUrl });
    }
  }

  event.respondWith(fetch(request));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_COLLECTED_IMAGES') {
    const tabKey = getTabIdFromUrl(message.url || '');
    const images = collectedImages.get(tabKey) || [];
    sendResponse({ type: 'COLLECTED_IMAGES', images: images.slice(0, 50) });
  }

  if (message.type === 'CLEAR_COLLECTED_IMAGES') {
    const tabKey = getTabIdFromUrl(message.url || '');
    collectedImages.set(tabKey, []);
    sendResponse({ type: 'CLEARED' });
  }

  if (message.type === 'START_COLLECTION') {
    const tabKey = getTabIdFromUrl(message.url || '');
    collectedImages.set(tabKey, []);
    sendResponse({ type: 'STARTED' });
  }
});