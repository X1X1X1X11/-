document.addEventListener('DOMContentLoaded', async () => {
  const fetchGalleryBtn = document.getElementById('fetchGalleryBtn');
  const fetchLongImageBtn = document.getElementById('fetchLongImageBtn');
  const fetchAllBtn = document.getElementById('fetchAllBtn');
  const saveBtn = document.getElementById('saveBtn');
  const selectLocationBtn = document.getElementById('selectLocationBtn');
  const editNamingBtn = document.getElementById('editNamingBtn');
  const statusEl = document.getElementById('status');
  const shopInput = document.getElementById('shopInput');
  const productInput = document.getElementById('productInput');
  const categoryInput = document.getElementById('categoryInput');
  const locationPathEl = document.getElementById('locationPath');
  const thumbnailsEl = document.getElementById('thumbnails');
  const mainThumbsSection = document.getElementById('mainThumbsSection');
  const mainThumbCountEl = document.getElementById('mainThumbCount');
  const namingTreeEl = document.getElementById('namingTree');
  const detailCountEl = document.getElementById('detailCount');
  const detailThumbnailsSection = document.getElementById('detailThumbnailsSection');
  const detailThumbnailsEl = document.getElementById('detailThumbnails');
  const detailThumbCountEl = document.getElementById('detailThumbCount');
  const longImagePreviewSection = document.getElementById('longImagePreviewSection');
  const longImagePreviewImg = document.getElementById('longImagePreviewImg');
  const longImageCount = document.getElementById('longImageCount');

  const imagePreviewModal = document.getElementById('imagePreviewModal');
  const closeImagePreviewBtn = document.getElementById('closeImagePreviewBtn');
  const previewImage = document.getElementById('previewImage');
  const previewInfo = document.getElementById('previewInfo');
  const previewPrevBtn = document.getElementById('previewPrevBtn');
  const previewNextBtn = document.getElementById('previewNextBtn');
  const previewStage = document.getElementById('previewStage');
  const previewZoomOutBtn = document.getElementById('previewZoomOutBtn');
  const previewZoomInBtn = document.getElementById('previewZoomInBtn');
  const previewResetBtn = document.getElementById('previewResetBtn');
  const previewZoomValue = document.getElementById('previewZoomValue');

  const progressBarContainer = document.getElementById('progressBarContainer');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');
  const stopBtn = document.getElementById('stopBtn');

  const namingModal = document.getElementById('namingModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const saveNamingBtn = document.getElementById('saveNamingBtn');
  const resetRulesBtn = document.getElementById('resetRulesBtn');
  const filenameFormatInput = document.getElementById('filenameFormat');
  const fileExtSelect = document.getElementById('fileExt');
  const dirLevel1Select = document.getElementById('dirLevel1');
  const dirLevel2Select = document.getElementById('dirLevel2');
  const modalNamingPreview = document.getElementById('modalNamingPreview');
  const tagEls = document.querySelectorAll('.tag');
  const rulesListEl = document.getElementById('rulesList');
  const addRuleBtn = document.getElementById('addRuleBtn');
  const newRuleKeyword = document.getElementById('newRuleKeyword');
  const newRuleCategory = document.getElementById('newRuleCategory');
  const testTitleInput = document.getElementById('testTitle');

  const DETAIL_COLLECTION_SCHEMA = 5;
  let currentData = null;
  let selectedDirHandle = null;
  let longImagePreviewUrl = null;
  let previewItems = [];
  let previewIndex = 0;
  let previewLabel = '图片';
  let previewSingleInfo = '';
  let previewScale = 1;
  let previewPanX = 0;
  let previewPanY = 0;
  let previewDragging = false;
  let previewDragStartX = 0;
  let previewDragStartY = 0;

  // IndexedDB 持久化存储目录句柄
  const IDB_NAME = 'tmall_downloader';
  const IDB_STORE = 'data';
  const IDB_DIR_KEY = 'dirHandle';
  const IDB_DATA_KEY = 'currentData';

  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 2);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirToIDB(handle) {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(handle, IDB_DIR_KEY);
    return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = reject; });
  }

  async function getDirFromIDB() {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(IDB_DIR_KEY);
    return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  }

  async function removeDirFromIDB() {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(IDB_DIR_KEY);
    return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = reject; });
  }

  async function saveCurrentDataToIDB(data) {
    try {
      const db = await openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      
      const serializable = { ...data };
      serializable._pageUrl = tab?.url || '';
      serializable._saveTime = Date.now();
      serializable._detailSchema = DETAIL_COLLECTION_SCHEMA;
      if (serializable.longImageBlob) {
        // IndexedDB 原生支持 Blob；直接保存可避免超高长图被展开成巨大的数字数组。
        serializable.longImageType = serializable.longImageBlob.type || 'image/jpeg';
        serializable.longImageData = serializable.longImageBlob;
        delete serializable.longImageBlob;
      }
      
      store.put(serializable, IDB_DATA_KEY);
      return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = reject; });
    } catch (e) {
      console.error('保存采集数据失败:', e);
    }
  }

  async function getCurrentDataFromIDB() {
    try {
      const db = await openIDB();
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_DATA_KEY);
      return new Promise((resolve, reject) => {
        req.onsuccess = () => {
          const data = req.result;
          if (data && data.longImageData) {
            data.longImageBlob = data.longImageData instanceof Blob
              ? data.longImageData
              : new Blob([new Uint8Array(data.longImageData)], { type: data.longImageType || 'image/jpeg' });
            delete data.longImageData;
          }
          resolve(data || null);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.error('读取采集数据失败:', e);
      return null;
    }
  }

  async function clearCurrentDataFromIDB() {
    try {
      const db = await openIDB();
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_DATA_KEY);
      return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = reject; });
    } catch (e) {
      console.error('清除采集数据失败:', e);
    }
  }

  const defaultRules = [
    { keywords: ['辅酶Q10', '辅酶q10', 'q10'], category: '辅酶Q10' },
    { keywords: ['鱼油'], category: '鱼油' },
    { keywords: ['镁'], category: '镁' },
    { keywords: ['钙镁锌'], category: '钙镁锌' },
    { keywords: ['维生素D', '维生素d', 'vd'], category: '维生素D' },
    { keywords: ['维生素K', '维生素k', 'vk'], category: '维生素K' },
    { keywords: ['氨糖软骨素'], category: '氨糖软骨素' },
    { keywords: ['nad+', 'nad'], category: 'NAD+' },
    { keywords: ['麦角硫因'], category: '麦角硫因' }
  ];

  const defaultNaming = {
    filenameFormat: '{店铺名}_主图_{序号}',
    fileExt: '.jpg',
    dirLevel1: 'shop',
    dirLevel2: 'product',
    directoryDefaultsVersion: 2
  };

  let namingConfig = { ...defaultNaming };
  let categoryRules = JSON.parse(JSON.stringify(defaultRules));

  try {
    const saved = localStorage.getItem('tmall_naming_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      // 将旧版“店铺名 → 分类”默认组合迁移为新的“店铺名 → 产品名”。
      if (!parsed.directoryDefaultsVersion && parsed.dirLevel1 === 'shop' && parsed.dirLevel2 === 'category') {
        parsed.dirLevel2 = 'product';
      }
      namingConfig = { ...namingConfig, ...parsed, directoryDefaultsVersion: 2 };
      localStorage.setItem('tmall_naming_config', JSON.stringify(namingConfig));
    }
  } catch (e) {}

  try {
    const savedRules = localStorage.getItem('tmall_category_rules');
    if (savedRules) categoryRules = JSON.parse(savedRules);
  } catch (e) {}

  let savedLocationName = '';
  try {
    savedLocationName = localStorage.getItem('tmall_location_name') || '';
  } catch (e) {}

  function sanitize(name) {
    return name.replace(/[\\/:*?"<>|]/g, '_').replace(/[\s]+/g, '_').trim();
  }

  function matchCategory(title) {
    for (const rule of categoryRules) {
      for (const kw of rule.keywords) {
        if (kw && title.toLowerCase().includes(kw.toLowerCase())) {
          return rule.category;
        }
      }
    }
    return '未知品类';
  }

  function buildFilename(shop, product, category, index) {
    let name = namingConfig.filenameFormat;
    name = name.replace(/\{店铺名\}/g, shop);
    name = name.replace(/\{产品名\}/g, product);
    name = name.replace(/\{分类\}/g, category);
    name = name.replace(/\{序号\}/g, String(index));
    return name + namingConfig.fileExt;
  }

  function buildDirPath(shop, category, product) {
    const parts = [];
    const map = { shop, category, product, none: null };
    const l1 = map[namingConfig.dirLevel1];
    const l2 = map[namingConfig.dirLevel2];
    if (l1) parts.push(l1);
    if (l2 && l2 !== l1) parts.push(l2);
    return parts;
  }

  function renderNamingTree(shop, category, product, locationName, count, preview) {
    const dirs = buildDirPath(shop, category, product);
    let tree = `${locationName}/\n`;
    let indent = '';
    dirs.forEach((dir, i) => {
      const prefix = i === dirs.length - 1 ? '└── ' : '├── ';
      tree += `${indent}${prefix}${dir}/\n`;
      indent += i === dirs.length - 1 ? '    ' : '│   ';
    });
    const total = preview ? 3 : count;
    for (let i = 1; i <= total; i++) {
      const fname = buildFilename(shop, product, category, i);
      const prefix = i === total ? '└── ' : '├── ';
      const suffix = preview && i === total ? '\n    ...' : '';
      tree += `${indent}${prefix}${fname}${suffix}\n`;
    }
    return tree.trimEnd();
  }

  function updateNamingPreview() {
    const shop = currentData ? sanitize(currentData.shopName).substring(0, 50) || '店铺名' : '店铺名';
    const category = currentData ? sanitize(currentData.category).substring(0, 50) || '分类' : '分类';
    const product = currentData ? sanitize(currentData.productName).substring(0, 50) || '产品名' : '产品名';
    const locationName = selectedDirHandle ? selectedDirHandle.name : (savedLocationName || '保存位置');
    namingTreeEl.textContent = renderNamingTree(shop, category, product, locationName, 5, false);
  }

  function updateModalPreview() {
    const testTitle = testTitleInput.value || '测试商品标题';
    const testCategory = matchCategory(testTitle);
    const shop = 'NatureMade天维美旗舰店';
    const product = sanitize(testTitle).substring(0, 40) || '产品名';
    modalNamingPreview.textContent = renderNamingTree(shop, testCategory, product, '保存位置', 3, true);
  }

  function renderRulesList() {
    rulesListEl.innerHTML = '';
    categoryRules.forEach((rule, index) => {
      const item = document.createElement('div');
      item.className = 'rule-item';
      item.dataset.index = index;
      item.innerHTML = `
        <span class="rule-keyword" title="${rule.keywords.join(', ')}">${rule.keywords.join(', ')}</span>
        <span class="rule-arrow">→</span>
        <span class="rule-category" title="${rule.category}">${rule.category}</span>
        <div class="rule-actions">
          <button class="rule-btn edit" data-index="${index}" title="编辑">✎</button>
          <button class="rule-btn up" data-index="${index}" title="上移">↑</button>
          <button class="rule-btn down" data-index="${index}" title="下移">↓</button>
          <button class="rule-btn delete" data-index="${index}" title="删除">✕</button>
        </div>
      `;
      rulesListEl.appendChild(item);

      item.addEventListener('dblclick', () => {
        enterEditMode(index);
      });
    });

    rulesListEl.querySelectorAll('.rule-btn.edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = parseInt(e.currentTarget.dataset.index);
        enterEditMode(i);
      });
    });

    rulesListEl.querySelectorAll('.rule-btn.up').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = parseInt(e.currentTarget.dataset.index);
        if (i > 0) {
          [categoryRules[i], categoryRules[i - 1]] = [categoryRules[i - 1], categoryRules[i]];
          renderRulesList();
          updateModalPreview();
        }
      });
    });

    rulesListEl.querySelectorAll('.rule-btn.down').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = parseInt(e.currentTarget.dataset.index);
        if (i < categoryRules.length - 1) {
          [categoryRules[i], categoryRules[i + 1]] = [categoryRules[i + 1], categoryRules[i]];
          renderRulesList();
          updateModalPreview();
        }
      });
    });

    rulesListEl.querySelectorAll('.rule-btn.delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = parseInt(e.currentTarget.dataset.index);
        categoryRules.splice(i, 1);
        renderRulesList();
        updateModalPreview();
      });
    });
  }

  function enterEditMode(index) {
    const rule = categoryRules[index];
    const items = rulesListEl.querySelectorAll('.rule-item');
    const item = items[index];
    if (!item) return;

    item.classList.add('editing');
    item.innerHTML = `
      <input type="text" class="rule-edit-input edit-keyword" value="${rule.keywords.join(', ')}" placeholder="关键词（逗号分隔）">
      <span class="rule-arrow">→</span>
      <input type="text" class="rule-edit-input edit-category" value="${rule.category}" placeholder="分类名">
      <div class="rule-actions">
        <button class="rule-btn save" title="保存">✓</button>
        <button class="rule-btn cancel" title="取消">✕</button>
      </div>
    `;

    const kwInput = item.querySelector('.edit-keyword');
    const catInput = item.querySelector('.edit-category');
    const saveBtn = item.querySelector('.save');
    const cancelBtn = item.querySelector('.cancel');

    function saveEdit() {
      const kw = kwInput.value.trim();
      const cat = catInput.value.trim();
      if (!kw || !cat) {
        alert('请输入关键词和分类名');
        return;
      }
      const keywords = kw.split(/[,，]/).map(s => s.trim()).filter(s => s);
      categoryRules[index] = { keywords, category: cat };
      renderRulesList();
      updateModalPreview();
    }

    function cancelEdit() {
      renderRulesList();
    }

    saveBtn.addEventListener('click', saveEdit);
    cancelBtn.addEventListener('click', cancelEdit);
    catInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveEdit();
      if (e.key === 'Escape') cancelEdit();
    });
    kwInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancelEdit();
    });

    kwInput.focus();
    kwInput.select();
  }

  function openModal() {
    filenameFormatInput.value = namingConfig.filenameFormat;
    fileExtSelect.value = namingConfig.fileExt;
    dirLevel1Select.value = namingConfig.dirLevel1;
    dirLevel2Select.value = namingConfig.dirLevel2;
    renderRulesList();
    updateModalPreview();
    namingModal.classList.remove('hidden');
  }

  function closeModal() {
    namingModal.classList.add('hidden');
  }

  editNamingBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  namingModal.addEventListener('click', (e) => {
    if (e.target === namingModal) closeModal();
  });

  const MIN_PREVIEW_SCALE = 0.2;
  const MAX_PREVIEW_SCALE = 60;

  function applyPreviewTransform() {
    previewImage.style.transform = `translate(${previewPanX}px, ${previewPanY}px) scale(${previewScale})`;
    previewZoomValue.textContent = `${Math.round(previewScale * 100)}%`;
  }

  function resetPreviewTransform() {
    previewScale = 1;
    previewPanX = 0;
    previewPanY = 0;
    previewDragging = false;
    previewStage.classList.remove('is-dragging');
    applyPreviewTransform();
  }

  function changePreviewZoom(factor) {
    const nextScale = Math.max(MIN_PREVIEW_SCALE, Math.min(MAX_PREVIEW_SCALE, previewScale * factor));
    if (Math.abs(nextScale - previewScale) < 0.0001) return;
    previewScale = nextScale;
    applyPreviewTransform();
  }

  function renderImagePreview() {
    if (previewItems.length === 0) return;
    previewIndex = (previewIndex + previewItems.length) % previewItems.length;
    resetPreviewTransform();
    previewImage.src = previewItems[previewIndex];
    previewInfo.textContent = previewItems.length > 1
      ? `${previewLabel} ${previewIndex + 1} / ${previewItems.length}`
      : previewSingleInfo || previewLabel;
    const hideNavigation = previewItems.length <= 1;
    previewPrevBtn.classList.toggle('hidden', hideNavigation);
    previewNextBtn.classList.toggle('hidden', hideNavigation);
  }

  function closeImagePreview() {
    imagePreviewModal.classList.add('hidden');
    previewImage.src = '';
    previewItems = [];
    previewIndex = 0;
    resetPreviewTransform();
  }

  function openImagePreview(url, info) {
    let items = [url];
    let label = '图片';
    if ((info || '').startsWith('主图') && Array.isArray(currentData?.images) && currentData.images.length > 0) {
      items = currentData.images.filter(Boolean);
      label = '主图';
    } else if ((info || '').startsWith('详情页') && Array.isArray(currentData?.detailImages) && currentData.detailImages.length > 0) {
      items = currentData.detailImages.filter(Boolean);
      label = '详情页';
    } else if ((info || '').startsWith('详情长图')) {
      label = '详情长图';
    }
    previewItems = items;
    previewIndex = Math.max(0, items.indexOf(url));
    previewLabel = label;
    previewSingleInfo = info || label;
    renderImagePreview();
    imagePreviewModal.classList.remove('hidden');
  }

  function switchPreview(direction) {
    if (previewItems.length <= 1) return;
    previewIndex += direction;
    renderImagePreview();
  }

  function stopPreviewDrag(e) {
    if (!previewDragging) return;
    previewDragging = false;
    previewStage.classList.remove('is-dragging');
    try { previewStage.releasePointerCapture(e.pointerId); } catch (error) {}
  }

  closeImagePreviewBtn.addEventListener('click', closeImagePreview);
  previewPrevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    switchPreview(-1);
  });
  previewNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    switchPreview(1);
  });
  previewZoomOutBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    changePreviewZoom(1 / 1.5);
  });
  previewZoomInBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    changePreviewZoom(1.5);
  });
  previewResetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    resetPreviewTransform();
  });
  previewStage.addEventListener('wheel', (e) => {
    e.preventDefault();
    changePreviewZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2);
  }, { passive: false });
  previewStage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || previewScale <= 1) return;
    previewDragging = true;
    previewDragStartX = e.clientX - previewPanX;
    previewDragStartY = e.clientY - previewPanY;
    previewStage.classList.add('is-dragging');
    previewStage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  previewStage.addEventListener('pointermove', (e) => {
    if (!previewDragging) return;
    previewPanX = e.clientX - previewDragStartX;
    previewPanY = e.clientY - previewDragStartY;
    applyPreviewTransform();
  });
  previewStage.addEventListener('pointerup', stopPreviewDrag);
  previewStage.addEventListener('pointercancel', stopPreviewDrag);
  previewStage.addEventListener('dblclick', resetPreviewTransform);
  imagePreviewModal.addEventListener('click', (e) => {
    if (e.target === imagePreviewModal) closeImagePreview();
  });
  document.addEventListener('keydown', (e) => {
    if (imagePreviewModal.classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft') switchPreview(-1);
    else if (e.key === 'ArrowRight') switchPreview(1);
    else if (e.key === '+' || e.key === '=') changePreviewZoom(1.5);
    else if (e.key === '-') changePreviewZoom(1 / 1.5);
    else if (e.key === '0') resetPreviewTransform();
    else if (e.key === 'Escape') closeImagePreview();
    else return;
    e.preventDefault();
  });
  tagEls.forEach(tag => {
    tag.addEventListener('click', () => {
      const val = tag.dataset.tag;
      const input = filenameFormatInput;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      input.value = input.value.substring(0, start) + val + input.value.substring(end);
      input.selectionStart = input.selectionEnd = start + val.length;
      input.focus();
      updateModalPreview();
    });
  });

  [filenameFormatInput, fileExtSelect, dirLevel1Select, dirLevel2Select, testTitleInput].forEach(el => {
    el.addEventListener('input', updateModalPreview);
    el.addEventListener('change', updateModalPreview);
  });

  addRuleBtn.addEventListener('click', () => {
    const kw = newRuleKeyword.value.trim();
    const cat = newRuleCategory.value.trim();
    if (!kw || !cat) {
      alert('请输入关键词和分类名');
      return;
    }
    const keywords = kw.split(/[,，]/).map(s => s.trim()).filter(s => s);
    categoryRules.push({ keywords, category: cat });
    newRuleKeyword.value = '';
    newRuleCategory.value = '';
    renderRulesList();
    updateModalPreview();
  });

  newRuleCategory.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addRuleBtn.click();
  });

  resetRulesBtn.addEventListener('click', () => {
    if (confirm('确定恢复默认分类规则吗？')) {
      categoryRules = JSON.parse(JSON.stringify(defaultRules));
      namingConfig = { ...defaultNaming };
      renderRulesList();
      filenameFormatInput.value = namingConfig.filenameFormat;
      fileExtSelect.value = namingConfig.fileExt;
      dirLevel1Select.value = namingConfig.dirLevel1;
      dirLevel2Select.value = namingConfig.dirLevel2;
      updateModalPreview();
    }
  });

  saveNamingBtn.addEventListener('click', () => {
    namingConfig.filenameFormat = filenameFormatInput.value || defaultNaming.filenameFormat;
    namingConfig.fileExt = fileExtSelect.value;
    namingConfig.dirLevel1 = dirLevel1Select.value;
    namingConfig.dirLevel2 = dirLevel2Select.value;
    localStorage.setItem('tmall_naming_config', JSON.stringify(namingConfig));
    localStorage.setItem('tmall_category_rules', JSON.stringify(categoryRules));
    updateNamingPreview();
    if (currentData) {
      currentData.category = matchCategory(currentData.productName + ' ' + (document.title || ''));
      categoryInput.value = currentData.category;
      updateNamingPreview();
    }
    closeModal();
    statusEl.textContent = '*命名规范已保存';
    statusEl.className = 'status success';
  });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isTargetPage = tab && tab.url && /(tmall\.com|tmall\.hk|taobao\.com)/.test(tab.url);

  if (!isTargetPage) {
    fetchGalleryBtn.disabled = true;
    fetchLongImageBtn.disabled = true;
    fetchAllBtn.disabled = true;
    statusEl.textContent = '*请在天猫/淘宝商品页面使用';
    statusEl.className = 'status error';
    return;
  }

  async function pickDirectory() {
    try {
      const dirHandle = await window.showDirectoryPicker({
        id: 'tmall-images',
        mode: 'readwrite'
      });
      // 持久化存储句柄
      await saveDirToIDB(dirHandle);
      selectedDirHandle = dirHandle;
      savedLocationName = dirHandle.name;
      localStorage.setItem('tmall_location_name', dirHandle.name);
      locationPathEl.textContent = dirHandle.name;
      statusEl.textContent = '*位置已选择（已永久记住）';
      statusEl.className = 'status success';
      updateNamingPreview();
      return true;
    } catch (err) {
      if (err.name !== 'AbortError') {
        statusEl.textContent = '*选择位置失败: ' + err.message;
        statusEl.className = 'status error';
      }
      return false;
    }
  }

  async function ensureDirectory() {
    if (selectedDirHandle) {
      try {
        const permission = await selectedDirHandle.queryPermission({ mode: 'readwrite' });
        if (permission === 'granted') {
          statusEl.textContent = '*正在保存到: ' + selectedDirHandle.name;
          return true;
        }
      } catch (e) {}
    }
    // 从 IndexedDB 尝试恢复
    if (savedLocationName) {
      const restored = await getDirFromIDB();
      if (restored) {
        try {
          const permission = await restored.queryPermission({ mode: 'readwrite' });
          if (permission === 'granted') {
            selectedDirHandle = restored;
            locationPathEl.textContent = restored.name;
            statusEl.textContent = '*正在保存到: ' + restored.name;
            return true;
          }
          // 权限过期，请求重新授权
          const newPermission = await restored.requestPermission({ mode: 'readwrite' });
          if (newPermission === 'granted') {
            selectedDirHandle = restored;
            locationPathEl.textContent = restored.name;
            statusEl.textContent = '*正在保存到: ' + restored.name;
            return true;
          }
        } catch (e) {}
      }
    }
    return await pickDirectory();
  }

  selectLocationBtn.addEventListener('click', pickDirectory);

  // 进度条控制
  function showProgress() {
    progressBarContainer.style.display = 'flex';
    progressFill.style.width = '0%';
    progressText.textContent = '0%';
    stopBtn.style.display = 'block';
  }

  function hideProgress() {
    progressBarContainer.style.display = 'none';
    stopBtn.style.display = 'none';
  }

  let stopRequested = false;

  stopBtn.addEventListener('click', async () => {
    stopRequested = true;
    stopBtn.style.display = 'none';
    updateProgress(0, '停止中...');
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        window._stopScroll = true;
      }
    });
  });

  function resetStop() {
    stopRequested = false;
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        window._stopScroll = false;
      }
    });
  }


  function showLongImagePreview(blob) {
    if (!(blob instanceof Blob)) throw new Error('长图生成失败：没有可用的图片数据');
    if (longImagePreviewUrl) URL.revokeObjectURL(longImagePreviewUrl);
    longImagePreviewUrl = URL.createObjectURL(blob);
    longImagePreviewImg.src = longImagePreviewUrl;
    longImagePreviewImg.onclick = () => openImagePreview(longImagePreviewUrl, '详情长图');
    longImagePreviewSection.style.display = 'block';
  }
  function updateProgress(value, text) {
    const pct = Math.max(0, Math.min(100, Math.round(value)));
    progressFill.style.width = pct + '%';
    progressText.textContent = text || (pct + '%');
  }

  // 初始化：从 IndexedDB 恢复目录句柄（不弹窗）
  if (savedLocationName) {
    locationPathEl.textContent = savedLocationName;
    getDirFromIDB().then(handle => {
      if (handle) selectedDirHandle = handle;
    }).catch(() => {});
  }

  // 创建缩略图（自动移除加载错误和空白的图片）
  function createThumbnail(url, altText, onPreview) {
    const div = document.createElement('div');
    div.className = 'thumbnail';
    const img = document.createElement('img');
    img.alt = altText;
    img.referrerPolicy = 'no-referrer';
    
    let removed = false;
    let timeoutId = null;
    
    function removeSelf() {
      if (removed) return;
      removed = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (div.parentNode) div.parentNode.removeChild(div);
    }
    
    function checkAndShow() {
      if (removed) return;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      // 排除尺寸为0或极小的图片
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        removeSelf();
        return;
      }
      // 排除极小图片（小于50x50基本是图标）
      if (img.naturalWidth < 50 && img.naturalHeight < 50) {
        removeSelf();
        return;
      }
    }
    
    img.onerror = removeSelf;
    img.onload = checkAndShow;
    
    // 超时检测：5秒内没加载完就移除
    timeoutId = setTimeout(() => {
      if (!img.complete || img.naturalWidth === 0) {
        removeSelf();
      }
    }, 5000);
    
    img.src = url;
    
    // 如果图片已缓存（complete=true且naturalWidth>0），立即检查
    if (img.complete && img.naturalWidth > 0) {
      checkAndShow();
    }
    
    div.appendChild(img);
    if (onPreview) {
      div.addEventListener('click', () => onPreview());
    }
    return div;
  }

  // 初始化：从 IndexedDB 恢复已采集的数据（仅当页面URL匹配且未超过1天时）
  async function restoreData() {
    try {
      const savedData = await getCurrentDataFromIDB();
      if (!savedData) return;
      
      // 检查是否超过1天（24小时）
      const ONE_DAY = 24 * 60 * 60 * 1000;
      if (savedData._saveTime && (Date.now() - savedData._saveTime > ONE_DAY)) {
        await clearCurrentDataFromIDB();
        return;
      }
      
      // 检查页面URL是否匹配
      if (savedData._pageUrl && tab?.url && savedData._pageUrl === tab.url) {
        // 旧规则可能保存过评论/买家秀图片；升级后只清理详情相关缓存，保留主图和商品信息。
        if (savedData._detailSchema !== DETAIL_COLLECTION_SCHEMA) {
          delete savedData.detailImages;
          delete savedData.longImageBlob;
          delete savedData.longImageData;
          delete savedData.longImageCount;
          savedData._detailSchema = DETAIL_COLLECTION_SCHEMA;
          await saveCurrentDataToIDB(savedData);
        }
        currentData = savedData;
        
        shopInput.value = currentData.shopName || '';
        productInput.value = currentData.productName || '';
        categoryInput.value = currentData.category || '';

        if (currentData.images && currentData.images.length > 0) {
          mainThumbCountEl.textContent = `（${currentData.images.length}张）`;
          thumbnailsEl.innerHTML = '';
          currentData.images.forEach((url, i) => {
            thumbnailsEl.appendChild(createThumbnail(url, `主图${i + 1}`, () => openImagePreview(url, `主图 ${i + 1} / ${currentData.images.length}`)));
          });
          mainThumbsSection.style.display = 'block';
        }

        if (currentData.detailImages && currentData.detailImages.length > 0) {
          const detailCount = currentData.detailImages.length;
          detailCountEl.textContent = `（+${detailCount}张详情图）`;
          detailCountEl.style.display = 'block';
          detailThumbCountEl.textContent = `（${detailCount}张）`;
          detailThumbnailsEl.innerHTML = '';
          currentData.detailImages.forEach((url, i) => {
            detailThumbnailsEl.appendChild(createThumbnail(url, `详情图${i + 1}`, () => openImagePreview(url, `详情页 ${i + 1} / ${detailCount}`)));
          });
          detailThumbnailsSection.style.display = 'block';
        }

        if (currentData.longImageBlob) {
          showLongImagePreview(currentData.longImageBlob);
          longImageCount.textContent = `（${currentData.longImageCount || 0}张）`;
        }

        saveBtn.disabled = false;
        updateNamingPreview();
        
        const hasMain = currentData.images && currentData.images.length > 0;
        const hasDetail = currentData.detailImages && currentData.detailImages.length > 0;
        const hasLong = currentData.longImageBlob;
        let msg = '*已恢复之前采集的数据：';
        if (hasMain) msg += `图集${currentData.images.length}张`;
        if (hasDetail) msg += (hasMain ? ' + ' : '') + `详情页${currentData.detailImages.length}张`;
        if (hasLong) msg += (hasMain || hasDetail ? ' + ' : '') + '长图';
        statusEl.textContent = msg;
        statusEl.className = 'status success';
      }
    } catch (e) {
      console.error('恢复采集数据失败:', e);
    }
  }

  restoreData();

  async function fetchMainImages() {
    // 第一步：尝试点击图集tab，让图片加载出来
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        return new Promise((resolve) => {
          const tabTexts = ['图集', '图片', '图片集'];
          let clicked = false;

          // 方式1：TreeWalker精确找文本节点
          const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            null
          );
          while (walker.nextNode()) {
            const text = walker.currentNode.textContent.trim();
            if (tabTexts.includes(text)) {
              const parent = walker.currentNode.parentElement;
              if (parent && parent.offsetParent !== null) {
                try {
                  parent.click();
                  clicked = true;
                  break;
                } catch (e) {}
              }
            }
          }

          // 方式2：直接找按钮
          if (!clicked) {
            const allBtns = document.querySelectorAll('div, span, a, button, li');
            for (const btn of allBtns) {
              const text = (btn.textContent || '').trim();
              if (tabTexts.includes(text) && btn.offsetParent !== null) {
                try {
                  btn.click();
                  clicked = true;
                  break;
                } catch (e) {}
              }
            }
          }

          // 等待更长时间确保图片加载
          setTimeout(resolve, clicked ? 2500 : 300);
        });
      }
    });

    // 第二步：提取主图数据
    const [execResult] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractPageData,
      args: [categoryRules, false]
    });

    return execResult.result;
  }

  async function validateDetailImageUrls(urls) {
    const DETAIL_WIDTHS = [750, 790, 1440];
    const unique = Array.from(new Set((urls || []).filter(Boolean)));
    const results = new Array(unique.length).fill(false);
    let cursor = 0;

    function isDetailSize(width, height) {
      if (!width || !height) return false;
      const matchesKnownWidth = DETAIL_WIDTHS.some(target => Math.abs(width - target) <= Math.max(24, target * 0.05));
      return matchesKnownWidth || width >= 480;
    }

    async function worker() {
      while (cursor < unique.length) {
        const index = cursor++;
        const url = unique[index];
        results[index] = await new Promise(resolve => {
          const image = new Image();
          const timeout = setTimeout(() => { image.src = ''; resolve(false); }, 6000);
          image.referrerPolicy = 'no-referrer';
          image.onload = () => {
            clearTimeout(timeout);
            resolve(isDetailSize(image.naturalWidth, image.naturalHeight));
          };
          image.onerror = () => { clearTimeout(timeout); resolve(false); };
          image.src = url;
        });
      }
    }

    await Promise.all(Array.from({ length: Math.min(10, unique.length) }, worker));
    return unique.filter((_, index) => results[index]);
  }
  async function fetchDetailImages() {
    async function collectOnce() {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: collectDetailImagesForLongImage
      });
      return results.flatMap(item => Array.isArray(item.result) ? item.result : []);
    }

    // 在主页面和所有可访问的详情 iframe 中触发懒加载。
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: scrollAndLoadDetailImages
    });
    await new Promise(resolve => setTimeout(resolve, 800));

    let allImages = await collectOnce();
    // 某些新版详情模块在第一次滚动结束后才挂载，再补一次短滚动和采集。
    if (allImages.length === 0) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: scrollAndLoadDetailImages
      });
      await new Promise(resolve => setTimeout(resolve, 1000));
      allImages = await collectOnce();
    }

    allImages = await validateDetailImageUrls(allImages);
    const seen = new Set();
    return allImages.filter(url => {
      if (!url || seen.has(url)) return false;
      seen.add(url);
      return true;
    });
  }

  fetchGalleryBtn.addEventListener('click', async () => {
    resetStop();
    fetchGalleryBtn.disabled = true;
    statusEl.textContent = '*正在提取图集信息...';
    statusEl.className = 'status';
    detailCountEl.style.display = 'none';
    showProgress();
    updateProgress(10, '提取中...');

    try {
      const data = await fetchMainImages();
      currentData = currentData || {};
      currentData.shopName = data.shopName;
      currentData.productName = data.productName;
      currentData.category = data.category;
      currentData.images = data.images;

      if (!currentData.images || currentData.images.length === 0) {
        statusEl.textContent = '*未找到图集图片，请确保页面已完全加载';
        statusEl.className = 'status error';
        hideProgress();
        fetchGalleryBtn.disabled = false;
        return;
      }

      updateProgress(70, '加载预览...');

      shopInput.value = currentData.shopName;
      productInput.value = currentData.productName;
      categoryInput.value = currentData.category;

      mainThumbCountEl.textContent = `（${currentData.images.length}张）`;
      thumbnailsEl.innerHTML = '';
      currentData.images.forEach((url, i) => {
        thumbnailsEl.appendChild(createThumbnail(url, `主图${i + 1}`, () => openImagePreview(url, `主图 ${i + 1} / ${currentData.images.length}`)));
      });
      mainThumbsSection.style.display = 'block';

      saveBtn.disabled = false;
      statusEl.textContent = `*已获取到图集（${currentData.images.length}张）`;
      statusEl.className = 'status success';
      updateProgress(100, '完成');
      setTimeout(hideProgress, 800);

      updateNamingPreview();
      await saveCurrentDataToIDB(currentData);
    } catch (err) {
      statusEl.textContent = '*提取失败: ' + (err.message || '未知错误');
      statusEl.className = 'status error';
      hideProgress();
    } finally {
      fetchGalleryBtn.disabled = false;
    }
  });

  saveBtn.addEventListener('click', async () => {
    if (!currentData) return;

    const dirReady = await ensureDirectory();
    if (!dirReady) {
      statusEl.textContent = '*请先选择保存位置';
      statusEl.className = 'status error';
      return;
    }

    saveBtn.disabled = true;
    statusEl.textContent = '*正在保存到本地...';
    statusEl.className = 'status';

    const hasMainImages = currentData.images && currentData.images.length > 0;
    const hasDetailImages = currentData.detailImages && currentData.detailImages.length > 0;
    const hasLongImage = currentData.longImageBlob;

    if (!hasMainImages && !hasDetailImages && !hasLongImage) {
      statusEl.textContent = '*没有可保存的内容，请先获取主图、详情页或拼接长图';
      statusEl.className = 'status error';
      saveBtn.disabled = false;
      return;
    }

    const totalImages = (hasMainImages ? currentData.images.length : 0) +
                        (hasDetailImages ? currentData.detailImages.length : 0) +
                        (hasLongImage ? 1 : 0);
    let processedCount = 0;
    showProgress();

    function updateSaveProgress() {
      processedCount++;
      const pct = Math.round((processedCount / totalImages) * 100);
      updateProgress(pct, `${processedCount}/${totalImages}`);
    }

    try {
      const safeShop = sanitize(currentData.shopName).substring(0, 50) || '未知店铺';
      const safeCategory = sanitize(currentData.category).substring(0, 50) || '未知品类';
      const safeProduct = sanitize(currentData.productName).substring(0, 50) || '未知产品';

      const dirs = buildDirPath(safeShop, safeCategory, safeProduct);
      let currentDir = selectedDirHandle;
      for (const dirName of dirs) {
        currentDir = await currentDir.getDirectoryHandle(dirName, { create: true });
      }

      let successCount = 0;
      let failedCount = 0;

      if (hasMainImages) {
        for (let i = 0; i < currentData.images.length; i++) {
          try {
            const response = await fetch(currentData.images[i], {
              headers: { 'Referer': tab.url }
            });
            if (!response.ok) { failedCount++; updateSaveProgress(); continue; }
            const blob = await response.blob();
            const filename = buildFilename(safeShop, safeProduct, safeCategory, i + 1);
            const fileHandle = await currentDir.getFileHandle(filename, { create: true });
            const writable = await fileHandle.createWritable();
            await writable.write(blob);
            await writable.close();
            successCount++;
          } catch (e) { failedCount++; }
          updateSaveProgress();
        }
      }

      if (hasDetailImages) {
        const detailDir = await currentDir.getDirectoryHandle('详情页', { create: true });
        for (let i = 0; i < currentData.detailImages.length; i++) {
          try {
            const downloadUrl = currentData.detailImages[i];
            const response = await fetch(downloadUrl, {
              headers: { 'Referer': tab.url }
            });
            if (!response.ok) { failedCount++; updateSaveProgress(); continue; }
            const blob = await response.blob();
            const filename = `${safeShop}_详情_${i + 1}${namingConfig.fileExt}`;
            const fileHandle = await detailDir.getFileHandle(filename, { create: true });
            const writable = await fileHandle.createWritable();
            await writable.write(blob);
            await writable.close();
            successCount++;
          } catch (e) { failedCount++; }
          updateSaveProgress();
        }
      }

      if (hasLongImage) {
        try {
          const longImageExt = currentData.longImageBlob.type === 'image/png' ? '.png' : '.jpg';
          const filename = `${safeShop}_详情长图${longImageExt}`;
          const fileHandle = await currentDir.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(currentData.longImageBlob);
          await writable.close();
          successCount++;
        } catch (e) { failedCount++; }
        updateSaveProgress();
      }

      if (successCount > 0) {
        statusEl.textContent = `*保存成功！成功${successCount}张，失败：${failedCount}张`;
        statusEl.className = 'status success';
      } else {
        statusEl.textContent = '*保存失败，所有图片下载失败';
        statusEl.className = 'status error';
      }
      updateProgress(100, '完成');
      setTimeout(hideProgress, 1000);
    } catch (err) {
      if (err.name === 'AbortError') {
        statusEl.textContent = '*已取消保存';
        statusEl.className = 'status';
      } else {
        statusEl.textContent = '*保存失败: ' + (err.message || '未知错误');
        statusEl.className = 'status error';
      }
      hideProgress();
    } finally {
      saveBtn.disabled = false;
    }
  });

  async function encodeTallPng(loadedImages, width, totalHeight) {
    if (typeof CompressionStream !== 'function') {
      throw new Error('当前浏览器不支持超高长图流式编码，请升级 Chrome');
    }

    const encoder = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c >>> 0;
    }

    function crc32(bytes) {
      let crc = 0xffffffff;
      for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
      return (crc ^ 0xffffffff) >>> 0;
    }

    function pngChunk(type, data) {
      const typeBytes = encoder.encode(type);
      const chunk = new Uint8Array(12 + data.length);
      const view = new DataView(chunk.buffer);
      view.setUint32(0, data.length, false);
      chunk.set(typeBytes, 4);
      chunk.set(data, 8);
      view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)), false);
      return chunk;
    }

    const compressor = new CompressionStream('deflate');
    const writer = compressor.writable.getWriter();
    const compressedParts = [];
    const readCompressed = (async () => {
      const reader = compressor.readable.getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value?.length) compressedParts.push(value.slice());
      }
    })();

    const TILE_HEIGHT = 512;
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = width;
    tileCanvas.height = TILE_HEIGHT;
    const tileCtx = tileCanvas.getContext('2d', { willReadFrequently: true });
    if (!tileCtx) throw new Error('无法创建分块长图画布');

    try {
      for (const item of loadedImages) {
        for (let offset = 0; offset < item.height; offset += TILE_HEIGHT) {
          const tileHeight = Math.min(TILE_HEIGHT, item.height - offset);
          tileCtx.clearRect(0, 0, width, TILE_HEIGHT);
          tileCtx.fillStyle = '#ffffff';
          tileCtx.fillRect(0, 0, width, tileHeight);
          const sourceY = offset * item.bitmap.height / item.height;
          const sourceBottom = (offset + tileHeight) * item.bitmap.height / item.height;
          tileCtx.drawImage(item.bitmap, 0, sourceY, item.bitmap.width, sourceBottom - sourceY, 0, 0, width, tileHeight);

          const pixels = tileCtx.getImageData(0, 0, width, tileHeight).data;
          const rowBytes = width * 4;
          const filtered = new Uint8Array((rowBytes + 1) * tileHeight);
          for (let row = 0; row < tileHeight; row++) {
            const sourceOffset = row * rowBytes;
            const targetOffset = row * (rowBytes + 1);
            filtered[targetOffset] = 1;
            for (let x = 0; x < rowBytes; x++) {
              const left = x >= 4 ? pixels[sourceOffset + x - 4] : 0;
              filtered[targetOffset + 1 + x] = (pixels[sourceOffset + x] - left + 256) & 0xff;
            }
          }
          await writer.write(filtered);
        }
        item.bitmap.close();
      }
      await writer.close();
      await readCompressed;
    } catch (error) {
      try { await writer.abort(error); } catch (e) {}
      loadedImages.forEach(item => { try { item.bitmap.close(); } catch (e) {} });
      throw error;
    }

    const ihdr = new Uint8Array(13);
    const ihdrView = new DataView(ihdr.buffer);
    ihdrView.setUint32(0, width, false);
    ihdrView.setUint32(4, totalHeight, false);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const parts = [signature, pngChunk('IHDR', ihdr)];
    for (const compressed of compressedParts) parts.push(pngChunk('IDAT', compressed));
    parts.push(pngChunk('IEND', new Uint8Array(0)));
    return new Blob(parts, { type: 'image/png' });
  }

  async function buildDetailLongImage(detailImages, onProgress) {
    const uniqueImages = Array.from(new Set((detailImages || []).filter(Boolean)));
    if (uniqueImages.length === 0) throw new Error('未找到详情页图片');

    const TARGET_WIDTH = 1440;
    const SAFE_CANVAS_HEIGHT = 30000;
    const loadedImages = [];
    let totalHeight = 0;

    for (let i = 0; i < uniqueImages.length; i++) {
      try {
        const response = await fetch(uniqueImages[i], { headers: { 'Referer': tab.url } });
        if (!response.ok) continue;
        const sourceBlob = await response.blob();
        const bitmap = await createImageBitmap(sourceBlob);
        if (!bitmap.width || !bitmap.height) {
          bitmap.close();
          continue;
        }
        const scaledHeight = Math.max(1, Math.round(bitmap.height * (TARGET_WIDTH / bitmap.width)));
        loadedImages.push({ bitmap, height: scaledHeight });
        totalHeight += scaledHeight;
      } catch (e) {
        console.warn('加载详情图片失败:', uniqueImages[i], e);
      }
      if (onProgress) onProgress(i + 1, uniqueImages.length);
    }

    if (loadedImages.length === 0) throw new Error('详情图片加载失败');
    if (totalHeight <= 0 || totalHeight > 0x7fffffff) {
      loadedImages.forEach(item => item.bitmap.close());
      throw new Error(`长图总高度无效：${totalHeight}px`);
    }

    if (totalHeight > SAFE_CANVAS_HEIGHT) {
      const blob = await encodeTallPng(loadedImages, TARGET_WIDTH, totalHeight);
      return { blob, count: loadedImages.length, width: TARGET_WIDTH, height: totalHeight, format: 'png' };
    }

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_WIDTH;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      loadedImages.forEach(item => item.bitmap.close());
      throw new Error('无法创建长图画布');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, TARGET_WIDTH, totalHeight);

    let y = 0;
    for (const item of loadedImages) {
      ctx.drawImage(item.bitmap, 0, y, TARGET_WIDTH, item.height);
      y += item.height;
      item.bitmap.close();
    }

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('长图生成失败：浏览器未能导出图片');
    return { blob, count: loadedImages.length, width: TARGET_WIDTH, height: totalHeight, format: 'jpg' };
  }
  // 获取详情页长图：复用“获取详情页”的同一套采集结果，再固定为1440宽拼接。
  fetchLongImageBtn.addEventListener('click', async () => {
    resetStop();
    fetchLongImageBtn.disabled = true;
    statusEl.textContent = '*正在获取详情页图片并生成1440宽长图...';
    statusEl.className = 'status';
    showProgress();
    updateProgress(5, '获取详情页...');

    try {
      let detailImages = Array.isArray(currentData?.detailImages)
        ? currentData.detailImages.filter(Boolean)
        : [];
      const reusedDetailImages = detailImages.length > 0;
      if (!reusedDetailImages) {
        detailImages = await fetchDetailImages();
      }
      if (!detailImages || detailImages.length === 0) {
        throw new Error('未找到图文详情容器中的 JPG/PNG 图片');
      }

      currentData = currentData || {};
      currentData.detailImages = detailImages;
      detailCountEl.textContent = `（+${detailImages.length}张详情图）`;
      detailCountEl.style.display = 'block';
      detailThumbnailsEl.innerHTML = '';
      detailThumbnailsSection.style.display = 'block';
      detailThumbCountEl.textContent = `（${detailImages.length}张）`;
      detailImages.forEach((url, i) => {
        detailThumbnailsEl.appendChild(createThumbnail(url, `详情${i + 1}`, () => openImagePreview(url, `详情页 ${i + 1} / ${detailImages.length}`)));
      });

      statusEl.textContent = reusedDetailImages
        ? `*直接使用已获取的${detailImages.length}张详情图，正在按1440宽拼接...`
        : `*找到${detailImages.length}张详情图，正在按1440宽拼接...`;
      updateProgress(50, `0/${detailImages.length}`);
      const longImage = await buildDetailLongImage(detailImages, (done, total) => {
        updateProgress(50 + Math.round(done / total * 45), `${done}/${total}`);
      });

      currentData.longImageBlob = longImage.blob;
      currentData.longImageCount = longImage.count;
      currentData.longImageWidth = longImage.width;
      currentData.longImageHeight = longImage.height;
      showLongImagePreview(longImage.blob);
      longImageCount.textContent = `（${longImage.count}张，1440×${longImage.height}）`;

      saveBtn.disabled = false;
      statusEl.textContent = `*详情长图完成：${longImage.count}张，1440×${longImage.height}px`;
      statusEl.className = 'status success';
      updateProgress(100, '完成');
      setTimeout(hideProgress, 1000);
      await saveCurrentDataToIDB(currentData);
    } catch (err) {
      statusEl.textContent = '*长图拼接失败: ' + (err.message || '未知错误');
      statusEl.className = 'status error';
      hideProgress();
    } finally {
      fetchLongImageBtn.disabled = false;
    }
  });
  // 一键获取：获取图集、详情页、长图
  fetchAllBtn.addEventListener('click', async () => {
    resetStop();
    fetchAllBtn.disabled = true;
    fetchGalleryBtn.disabled = true;
    fetchLongImageBtn.disabled = true;
    statusEl.textContent = '*一键获取中，请稍候...';
    statusEl.className = 'status';
    showProgress();

    try {
      // 步骤1：获取图集（15%）
      updateProgress(5, '获取图集...');
      const galleryData = await fetchMainImages();
      currentData = currentData || {};
      currentData.shopName = galleryData.shopName;
      currentData.productName = galleryData.productName;
      currentData.category = galleryData.category;
      currentData.images = galleryData.images;

      shopInput.value = currentData.shopName;
      productInput.value = currentData.productName;
      categoryInput.value = currentData.category;

      if (currentData.images && currentData.images.length > 0) {
        mainThumbCountEl.textContent = `（${currentData.images.length}张）`;
        thumbnailsEl.innerHTML = '';
        currentData.images.forEach((url, i) => {
          thumbnailsEl.appendChild(createThumbnail(url, `主图${i + 1}`, () => openImagePreview(url, `主图 ${i + 1} / ${currentData.images.length}`)));
        });
        mainThumbsSection.style.display = 'block';
      }

      // 步骤2：与“获取详情页长图”同步——有详情图片就复用，没有才采集。
      let detailImages = Array.isArray(currentData?.detailImages)
        ? currentData.detailImages.filter(Boolean)
        : [];
      const reusedDetailImages = detailImages.length > 0;
      updateProgress(15, reusedDetailImages ? '使用已获取的详情图片...' : '获取详情页...');
      if (!reusedDetailImages) {
        detailImages = await fetchDetailImages();
      }
      currentData.detailImages = detailImages || [];
      if (currentData.detailImages.length === 0) {
        throw new Error('未找到图文详情容器中的 JPG/PNG 图片');
      }

      detailCountEl.textContent = `（+${currentData.detailImages.length}张详情图）`;
      detailCountEl.style.display = 'block';
      detailThumbnailsEl.innerHTML = '';
      detailThumbnailsSection.style.display = 'block';
      detailThumbCountEl.textContent = `（${currentData.detailImages.length}张）`;
      currentData.detailImages.forEach((url, i) => {
        detailThumbnailsEl.appendChild(createThumbnail(url, `详情${i + 1}`, () => openImagePreview(url, `详情页 ${i + 1} / ${currentData.detailImages.length}`)));
      });

      // 步骤3：直接复用步骤2的详情图片，固定按1440宽拼成长图。
      updateProgress(60, '按1440宽拼接长图...');
      const longImage = await buildDetailLongImage(currentData.detailImages, (done, total) => {
        updateProgress(60 + Math.round(done / total * 35), `${done}/${total}`);
      });
      currentData.longImageBlob = longImage.blob;
      currentData.longImageCount = longImage.count;
      currentData.longImageWidth = longImage.width;
      currentData.longImageHeight = longImage.height;
      showLongImagePreview(longImage.blob);
      longImageCount.textContent = `（${longImage.count}张，1440×${longImage.height}）`;
      updateProgress(95, '完成');
      setTimeout(hideProgress, 800);

      saveBtn.disabled = false;
      statusEl.textContent = `*一键获取完成！图集${currentData.images?.length || 0}张 + 详情页${currentData.detailImages?.length || 0}张 + 长图`;
      statusEl.className = 'status success';

      updateNamingPreview();
      await saveCurrentDataToIDB(currentData);
    } catch (err) {
      statusEl.textContent = '*一键获取失败: ' + (err.message || '未知错误');
      statusEl.className = 'status error';
      hideProgress();
    } finally {
      fetchAllBtn.disabled = false;
      fetchGalleryBtn.disabled = false;
      fetchLongImageBtn.disabled = false;
    }
  });

  updateNamingPreview();
});

async function extractPageData(customRules, includeDetail) {
  function getShopName() {
    const selectors = [
      '.slogo-shopname', '.shop-name', '.shopCard-name',
      '[data-spm="shop"] .shop-name', '.shop-info .shop-name',
      '.shop-name-link', '.slogo a', '.shopHeader .shop-name',
      '.shop-info-name', '.shop-header .shop-name', 'a.shopname',
      '.seller-name', '.shop-name-text', '.shopName',
      '.header-shop-info a', '.header-shop-name', '.shop-info-detail a',
      '[class*="shop-name"]', '[class*="shopName"]', '[class*="ShopName"]',
      '#shopName', '.J_ShopName'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = el.textContent.trim();
        if (text && text.length > 2 && text.length < 100) return text;
      }
    }
    const meta = document.querySelector('meta[name="shopName"], meta[name="shopname"]');
    if (meta) return meta.getAttribute('content') || '';
    if (window.g_config) {
      if (window.g_config.shopName) return window.g_config.shopName;
      if (window.g_config.shopName2) return window.g_config.shopName2;
    }
    if (document.title) {
      const titleParts = document.title.split(/[-_|·]/);
      for (const part of titleParts) {
        if (part.includes('店') && part.length > 3 && part.length < 50) return part.trim();
      }
    }
    return '未知店铺';
  }

  function getProductName() {
    const selectors = [
      '.tb-detail-hd h1', '.itemTitle', 'h1[data-spm="title"]', '.sku-name',
      '.tb-tit', 'h1.item-title', '.itemInfo-wrap h1', '.item-title',
      '[data-spm="name"] h1', '.mainTitle', '.ItemHeader--mainTitle',
      'h1[data-spm="1000986"]', '.item-header h1', 'div[data-property="title"]',
      '.product-title', '.title', '.detail-title', '.goods-title',
      '.itemTitle h1', '.tm-clear .tb-item-info h1', '.tb-title',
      'h1[class*="title"]', 'h1[class*="Title"]', '.J_ItemTitle'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = el.textContent.trim();
        if (text && text.length > 5) return text;
      }
    }
    const meta = document.querySelector('meta[name="title"], meta[property="og:title"]');
    if (meta) {
      const content = meta.getAttribute('content');
      if (content && content.length > 5) return content.split(/[-_|·]/)[0].trim();
    }
    if (document.title) {
      const parts = document.title.split(/[-_|·]/);
      return parts[0].trim();
    }
    return '未知产品';
  }

  function getCategory(productName) {
    const selectors = [
      '#J_TbBreadcrumb', '.tb-breadcrumb', '.breadcrumb', '.J_TCrumb',
      '.crumb', '.tm-breadcrumb', '.sui-breadcrumb', '.cat-breadcrumb',
      'nav[aria-label="breadcrumb"]', '.bread-crumb', '.crumbs', '.cat-path',
      '[class*="breadcrumb"]', '[class*="Breadcrumb"]', '[class*="crumb"]',
      '[class*="Crumb"]', '#J_Crumb'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const items = Array.from(el.querySelectorAll('a, span'))
          .map(a => a.textContent.trim())
          .filter(t => t && !['>','/','»','›','首页','天猫','淘宝','详情'].includes(t));
        if (items.length > 0) return items[0];
      }
    }
    const catMeta = document.querySelector('meta[name="category"], meta[property="og:type"]');
    if (catMeta) {
      const content = catMeta.getAttribute('content');
      if (content && !content.includes('product')) return content;
    }
    const fullTitle = (productName || '') + ' ' + (document.title || '');
    const rules = customRules || [];
    for (const rule of rules) {
      for (const kw of rule.keywords) {
        if (kw && fullTitle.toLowerCase().includes(kw.toLowerCase())) {
          return rule.category;
        }
      }
    }
    return '未知品类';
  }

  function extractImages() {
    const images = [];
    const seen = new Set();

    function normalizeUrl(url) {
      if (!url) return null;
      if (url.startsWith('//')) url = 'https:' + url;
      if (url.startsWith('http:')) url = url.replace('http:', 'https:');
      url = url.replace(/_\d+x\d+[^.]*\./, '.');
      url = url.replace(/\.[a-z\d_]+\.(jpg|jpeg|png)/i, '.$1');
      url = url.replace(/.webp$/i, '.jpg');
      url = url.replace(/\.gif$/i, '.jpg');
      if (!/\.(jpg|jpeg|png)$/i.test(url)) url += '.jpg';
      return url;
    }

    function addUrl(url) {
      const normalized = normalizeUrl(url);
      if (normalized && !seen.has(normalized)) { seen.add(normalized); images.push(normalized); }
    }

    for (const key of Object.keys(window)) {
      try {
        const val = window[key];
        if (!val || typeof val !== 'object') continue;
        if (val.auctionImages && Array.isArray(val.auctionImages)) {
          val.auctionImages.forEach(u => { if (typeof u === 'string' && u.includes('alicdn')) addUrl(u); });
        }
        if (val.propertyImages && Array.isArray(val.propertyImages)) {
          val.propertyImages.forEach(u => { if (typeof u === 'string' && u.includes('alicdn')) addUrl(u); });
        }
      } catch (e) {}
    }

    if (images.length < 5) {
      const scripts = document.querySelectorAll('script:not([src])');
      for (const script of scripts) {
        const text = script.textContent;
        if (!text || text.length < 20) continue;
        const patterns = [
          /auctionImages\s*:\s*(\[[^\]]+\])/, /"auctionImages"\s*:\s*(\[[^\]]+\])/,
          /'auctionImages'\s*:\s*(\[[^\]]+\])/, /propertyImages\s*:\s*(\[[^\]]+\])/,
          /"propertyImages"\s*:\s*(\[[^\]]+\])/, /"picList"\s*:\s*(\[[^\]]+\])/,
          /picList\s*:\s*(\[[^\]]+\])/, /"images"\s*:\s*(\[[^\]]+\])/, /images\s*:\s*(\[[^\]]+\])/
        ];
        for (const pattern of patterns) {
          const match = text.match(pattern);
          if (match) {
            try {
              let jsonStr = match[1].replace(/'/g, '"').replace(/,\s*\]/, ']');
              const urls = JSON.parse(jsonStr);
              if (Array.isArray(urls)) {
                urls.forEach(item => {
                  if (typeof item === 'string' && item.includes('alicdn.com')) addUrl(item);
                  else if (item && item.url && typeof item.url === 'string') addUrl(item.url);
                  else if (item && item.imgUrl && typeof item.imgUrl === 'string') addUrl(item.imgUrl);
                });
              }
            } catch (e) {}
          }
        }
        if (images.length >= 5) break;
      }
    }

    if (images.length < 5) {
      const gallerySelectors = [
        '#J_UlThumb', '.tb-gallery #J_UlThumb', '.tb-gallery', '.tb-thumb',
        '.item-pics', '.gallery-wrap', '.tm-gallery', '.pic-gallery',
        '.thumbnails', '.thumb-list', '.small-img-list', '[class*="thumbnail"]',
        '[class*="Thumb"]', '[class*="thumb"]', '[class*="gallery"]',
        '[class*="Gallery"]', '[class*="pic-list"]', '[class*="PicList"]',
        '[class*="image-list"]', 'ul[class*="thumb"]', 'ul[class*="pic"]',
        'div[class*="slider"]', '.J_ItemImg', '.J_ImgList', '.item-img-list',
        '.img-list', '.detail-gallery', '.main-gallery',
        '.PicGallery', '[class*="PicGallery"]', '.picGallery', '[class*="picGallery"]',
        '.PicGallery--main', '.PicGallery--thumb', '[class*="Album"]', '[class*="album"]',
        '[class*="atlas"]', '[class*="Atlas"]', '[data-spm="gallery"]', '[data-spm="mainpic"]'
      ];
      for (const sel of gallerySelectors) {
        if (images.length >= 5) break;
        try {
          const gallery = document.querySelector(sel);
          if (gallery) {
            gallery.querySelectorAll('img').forEach(img => {
              if (images.length >= 5) return;
              const src = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-origin') || img.getAttribute('data-ks-lazyload');
              if (src && src.includes('alicdn.com')) addUrl(src);
            });
          }
        } catch (e) {}
      }
    }

    if (images.length < 5) {
      document.querySelectorAll('img').forEach(img => {
        if (images.length >= 5) return;
        const src = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-origin');
        if (src && src.includes('alicdn.com') && src.includes('imgextra')) {
          const w = parseInt(img.getAttribute('width') || '0');
          const h = parseInt(img.getAttribute('height') || '0');
          if ((w > 0 && w < 40) || (h > 0 && h < 40)) return;
          if (src.includes('logo') || src.includes('icon') || src.includes('avatar')) return;
          addUrl(src);
        }
      });
    }

    return images.slice(0, 5);
  }

  const shopName = getShopName();
  const productName = getProductName();
  const category = getCategory(productName);

  return {
    shopName,
    productName,
    category,
    images: extractImages()
  };
}

// 在页面/iframe框架中收集详情图片（纯收集，不做滚动）
function collectDetailImagesFromFrame() {
  const images = [];
  const seen = new Set();
  const MAX_IMAGES = 100;

  function getOriginalUrl(url) {
    if (!url) return null;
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

  function addImage(thumbnail, original) {
    if (images.length >= MAX_IMAGES) return;
    if (!thumbnail) return;
    if (!thumbnail.includes('alicdn') && !thumbnail.includes('tmall.com') && !thumbnail.includes('taobao.com') && !thumbnail.includes('alibaba.com')) return;
    const key = original || thumbnail;
    if (seen.has(key)) return;
    seen.add(key);
    images.push({ thumbnail, original: original || thumbnail });
  }

  function isExcluded(url) {
    const lower = url.toLowerCase();
    return lower.includes('logo') || lower.includes('icon') || lower.includes('avatar') ||
           lower.includes('brand') || lower.includes('thumb') || lower.includes('header') ||
           lower.includes('sprite') || lower.includes('btn') || lower.includes('button') ||
           lower.includes('loading') || lower.includes('placeholder') ||
           lower.includes('shop') || lower.includes('store') ||
           lower.includes('business') || lower.includes('certificate') || lower.includes('license') ||
           lower.includes('promo') || lower.includes('coupon') || lower.includes('banner') ||
           lower.includes('menu') || lower.includes('footer') || lower.includes('nav') ||
           lower.includes('service') || lower.includes('guarantee') || lower.includes('assure');
  }

  function findDetailSection() {
    const tabTexts = ['图文详情', '商品详情', '产品详情', '详情描述'];
    let detailSection = null;

    for (const text of tabTexts) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.textContent.trim() === text) {
          let el = node.parentElement;
          for (let i = 0; i < 5 && el; i++) {
            const panelId = el.getAttribute('data-target') || el.getAttribute('aria-controls') || el.getAttribute('href');
            if (panelId) {
              const panel = document.querySelector(panelId);
              if (panel && panel.querySelectorAll('img').length > 0) {
                detailSection = panel;
                break;
              }
            }
            el = el.parentElement;
          }
          if (detailSection) break;
        }
      }
      if (detailSection) break;
    }

    if (!detailSection) {
      const idSelectors = ['#description', '#descV8Container', '#J_DescItem', '#detailDesc', '#J_DetailDesc', '#J_DivDesc'];
      for (const sel of idSelectors) {
        const el = document.querySelector(sel);
        if (el && el.querySelectorAll('img').length > 0) {
          detailSection = el;
          break;
        }
      }
    }

    if (!detailSection) {
      const classSelectors = ['.detail-content', '.desc-content', '.item-detail', '.tb-detail-content', '.tm-detail-content', '.desc-lazy-container', '.detail-desc'];
      for (const sel of classSelectors) {
        const el = document.querySelector(sel);
        if (el && el.querySelectorAll('img').length > 0) {
          detailSection = el;
          break;
        }
      }
    }

    return detailSection;
  }

  function collectFromElement(el) {
    if (!el) return;
    el.querySelectorAll('img').forEach(img => {
      if (images.length >= MAX_IMAGES) return;
      const candidates = [
        img.getAttribute('data-origin'), img.getAttribute('data-original'),
        img.getAttribute('data-src-2x'), img.getAttribute('data-src'),
        img.getAttribute('src'), img.getAttribute('data-ks-lazyload'),
        img.getAttribute('data-lazy-src'), img.getAttribute('data-image')
      ].filter(Boolean);
      const thumb = candidates.find(u => u.includes('alicdn') || u.includes('tmall.com') || u.includes('taobao.com') || u.includes('alibaba.com'));
      if (thumb && !isExcluded(thumb)) {
        const w = parseInt(img.getAttribute('width') || '0');
        const h = parseInt(img.getAttribute('height') || '0');
        if ((w > 0 && w < 200) || (h > 0 && h < 200)) return;
        if (img.naturalWidth > 0 && img.naturalWidth < 200) return;
        if (img.naturalHeight > 0 && img.naturalHeight < 200) return;
        addImage(thumb, getOriginalUrl(candidates[0]) || getOriginalUrl(thumb));
      }
    });
  }

  const detailSection = findDetailSection();
  if (detailSection) {
    collectFromElement(detailSection);
  }

  if (detailSection) {
    const iframes = detailSection.querySelectorAll('iframe');
    for (const iframe of iframes) {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (iframeDoc) {
          collectFromElement(iframeDoc.body || iframeDoc);
        }
      } catch (e) {}
    }
  }

  if (images.length < 1) {
    const iframes = document.querySelectorAll('iframe');
    for (const iframe of iframes) {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc) continue;
        const idSelectors = ['#description', '#descV8Container', '#J_DescItem', '#detailDesc', '#J_DetailDesc'];
        let found = false;
        for (const sel of idSelectors) {
          const el = iframeDoc.querySelector(sel);
          if (el && el.querySelectorAll('img').length > 0) {
            collectFromElement(el);
            found = true;
            break;
          }
        }
        if (found) break;
      } catch (e) {}
    }
  }

  // 兜底：从所有iframe中采集大图（仅当前面方式都未找到时）
  if (images.length < 1) {
    const iframes = document.querySelectorAll('iframe');
    for (const iframe of iframes) {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc) continue;
        iframeDoc.querySelectorAll('img').forEach(img => {
          if (images.length >= MAX_IMAGES) return;
          const candidates = [
            img.getAttribute('data-origin'), img.getAttribute('data-original'),
            img.getAttribute('data-src-2x'), img.getAttribute('data-src'),
            img.getAttribute('src'), img.getAttribute('data-ks-lazyload'),
            img.getAttribute('data-lazy-src'), img.getAttribute('data-image')
          ].filter(Boolean);
          const thumb = candidates.find(u => u.includes('alicdn') || u.includes('tmall.com') || u.includes('taobao.com') || u.includes('alibaba.com'));
          if (!thumb || isExcluded(thumb)) return;
          const w = parseInt(img.getAttribute('width') || '0');
          const h = parseInt(img.getAttribute('height') || '0');
          if ((w > 0 && w < 400) || (h > 0 && h < 200)) return;
          if (img.naturalWidth > 0 && img.naturalWidth < 400) return;
          if (img.naturalHeight > 0 && img.naturalHeight < 200) return;
          addImage(thumb, getOriginalUrl(candidates[0]) || getOriginalUrl(thumb));
        });
        if (images.length > 0) break;
      } catch (e) {}
    }
  }

  // 兜底：全页面扫描大图（仅当前面所有方式都未找到时）
  if (images.length < 1) {
    document.querySelectorAll('img').forEach(img => {
      if (images.length >= MAX_IMAGES) return;
      const candidates = [
        img.getAttribute('data-origin'), img.getAttribute('data-original'),
        img.getAttribute('data-src-2x'), img.getAttribute('data-src'),
        img.getAttribute('src'), img.getAttribute('data-ks-lazyload'),
        img.getAttribute('data-lazy-src'), img.getAttribute('data-image')
      ].filter(Boolean);
      const thumb = candidates.find(u => u.includes('alicdn') || u.includes('tmall.com') || u.includes('taobao.com') || u.includes('alibaba.com'));
      if (!thumb || isExcluded(thumb)) return;
      const w = img.naturalWidth || parseInt(img.getAttribute('width') || '0');
      if (w > 0 && w < 400) return;
      const h = img.naturalHeight || parseInt(img.getAttribute('height') || '0');
      if (h > 0 && h < 200) return;
      addImage(thumb, getOriginalUrl(candidates[0]) || getOriginalUrl(thumb));
    });
  }

  // 兜底：Performance API（仅当前面所有方式都未找到时）
  if (images.length < 1) {
    try {
      const entries = performance.getEntriesByType('resource');
      entries.forEach(entry => {
        if (images.length >= MAX_IMAGES) return;
        const url = entry.name;
        if (!url.includes('alicdn') && !url.includes('tmall.com') && !url.includes('taobao.com') && !url.includes('alibaba.com')) return;
        if (!/\.(jpg|jpeg|png|webp)/i.test(url)) return;
        if (isExcluded(url)) return;
        if (entry.transferSize && entry.transferSize < 80000) return;
        addImage(url, getOriginalUrl(url));
      });
    } catch (e) {}
  }

  return images;
}

// 点击图文详情tab，滚动加载所有详情页图片
function scrollAndLoadDetailImages() {
  return (async () => {
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const tabTexts = ['图文详情', '商品详情', '宝贝详情', '产品详情', '详情描述', '详情'];

    let cachedRoots = null;
    function getRoots() {
      if (cachedRoots) return cachedRoots;
      const roots = [document];
      const queue = [document];
      const visited = new Set(queue);
      while (queue.length && roots.length < 80) {
        const root = queue.shift();
        let elements = [];
        try { elements = root.querySelectorAll('*'); } catch (e) {}
        for (const element of elements) {
          if (element.shadowRoot && !visited.has(element.shadowRoot)) {
            visited.add(element.shadowRoot);
            roots.push(element.shadowRoot);
            queue.push(element.shadowRoot);
          }
        }
      }
      cachedRoots = roots;
      return roots;
    }

    function clickDetailTab() {
      for (const root of getRoots()) {
        let elements = [];
        try { elements = root.querySelectorAll('a,button,[role="tab"],li,div,span'); } catch (e) {}
        for (const element of elements) {
          const text = (element.textContent || '').replace(/\s+/g, '').trim();
          if (!text || text.length > 18) continue;
          if (!tabTexts.some(label => text === label || text.includes(label))) continue;
          const clickable = element.closest?.('a,button,[role="tab"],li') || element;
          const rect = clickable.getBoundingClientRect?.();
          if (rect && rect.width === 0 && rect.height === 0) continue;
          try {
            clickable.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
            clickable.click();
            clickable.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
            return true;
          } catch (e) {}
        }
      }
      return false;
    }

    function activateLazyImages() {
      const attrs = ['data-origin', 'data-original', 'data-src-2x', 'data-src', 'data-ks-lazyload', 'data-lazy-src', 'data-image', 'data-url'];
      for (const root of getRoots()) {
        let images = [];
        try { images = root.querySelectorAll('img'); } catch (e) {}
        for (const image of images) {
          const current = image.getAttribute('src') || '';
          if (current && !/placeholder|loading|blank\.gif/i.test(current)) continue;
          const lazyUrl = attrs.map(attr => image.getAttribute(attr)).find(Boolean);
          if (lazyUrl) image.setAttribute('src', lazyUrl);
        }
      }
    }

    function findDetailAnchor() {
      const selectors = [
        '#imageTextInfo-container', '#imageTextInfo-content',
        '#description', '#descV8Container', '#J_DescItem', '#detailDesc', '#J_DetailDesc', '#J_DivDesc',
        '[data-spm*="detail"]', '[data-testid*="detail"]', '[id*="description"]', '[class*="description"]',
        '[id*="detail"]', '[class*="detail"]', '[id*="desc"]', '[class*="desc"]'
      ];
      for (const root of getRoots()) {
        for (const selector of selectors) {
          try {
            const elements = root.querySelectorAll(selector);
            for (const element of elements) {
              const rect = element.getBoundingClientRect?.();
              if (rect && (rect.height > 100 || element.querySelector?.('img,iframe'))) return element;
            }
          } catch (e) {}
        }
      }
      return null;
    }

    clickDetailTab();
    await wait(900);
    cachedRoots = null;
    const anchor = findDetailAnchor();
    if (anchor) anchor.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, Math.max(window.scrollY, window.innerHeight * 1.5));
    await wait(600);

    let stableCount = 0;
    let previousHeight = 0;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (window._stopScroll) break;
      activateLazyImages();
      const pageHeight = Math.max(document.documentElement?.scrollHeight || 0, document.body?.scrollHeight || 0);
      window.scrollBy(0, Math.max(500, window.innerHeight * 0.8));
      window.dispatchEvent(new Event('scroll', { bubbles: true }));
      await wait(350);
      const nextHeight = Math.max(document.documentElement?.scrollHeight || 0, document.body?.scrollHeight || 0);
      const nearBottom = window.scrollY + window.innerHeight >= nextHeight - 80;
      const anchorRect = anchor?.getBoundingClientRect?.();
      const passedDetailBottom = !!anchorRect && window.scrollY + window.innerHeight >= anchorRect.bottom + window.scrollY - 80;
      stableCount = nextHeight === previousHeight ? stableCount + 1 : 0;
      previousHeight = nextHeight;
      if ((nearBottom || passedDetailBottom) && stableCount >= 4) break;
      if (pageHeight === 0 && attempt >= 8) break;
    }

    activateLazyImages();
    await wait(700);
    if (anchor) anchor.scrollIntoView({ block: 'start' });
    return { clicked: true, height: previousHeight };
  })();
}

// 收集详情页图片URL（用于长图拼接，返回纯URL数组）
function collectDetailImagesForLongImage() {
  const images = [];
  const seen = new Set();
  const MAX_IMAGES = 120;
  const supportedHosts = ['alicdn.com', 'tbcdn.cn', 'tmall.com', 'taobao.com', 'alibaba.com'];
  const DETAIL_WIDTHS = [750, 790, 1440];

  function matchesDetailWidth(width) {
    return DETAIL_WIDTHS.some(target => Math.abs(width - target) <= Math.max(24, target * 0.05));
  }

  let cachedRoots = null;
  function getRoots() {
    if (cachedRoots) return cachedRoots;
    const roots = [document];
    const queue = [document];
    const visited = new Set(queue);
    while (queue.length && roots.length < 80) {
      const root = queue.shift();
      let elements = [];
      try { elements = root.querySelectorAll('*'); } catch (e) {}
      for (const element of elements) {
        if (element.shadowRoot && !visited.has(element.shadowRoot)) {
          visited.add(element.shadowRoot);
          roots.push(element.shadowRoot);
          queue.push(element.shadowRoot);
        }
      }
    }
    cachedRoots = roots;
    return roots;
  }

  function normalize(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    let value = rawUrl.trim().replace(/&amp;/g, '&').replace(/\\u002f/gi, '/').replace(/\\\//g, '/');
    if (!value || /^(data|blob|javascript):/i.test(value)) return null;
    try {
      const parsed = new URL(value, window.location.href);
      if (!/^https?:$/.test(parsed.protocol)) return null;
      if (parsed.protocol === 'http:') parsed.protocol = 'https:';
      if (!supportedHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith('.' + host))) return null;
      parsed.hash = '';
      return parsed.href;
    } catch (e) {
      return null;
    }
  }

  function isExcluded(url) {
    let pathname = '';
    try { pathname = new URL(url).pathname.toLowerCase(); } catch (e) { pathname = url.toLowerCase(); }
    return /(?:^|[\/_.-])(logo|icon|avatar|sprite|loading|placeholder|qrcode|barcode|favicon|button|badge|medal)(?:[\/_.-]|$)/i.test(pathname);
  }

  function canonicalKey(url) {
    try {
      const parsed = new URL(url);
      parsed.hash = '';
      parsed.search = '';
      parsed.pathname = parsed.pathname.replace(/_\d+x\d+[^/.]*\.(jpe?g|png|webp|gif|avif)$/i, '.$1');
      return parsed.hostname + parsed.pathname;
    } catch (e) {
      return url;
    }
  }

  function isJpgOrPng(url) {
    try {
      const pathname = new URL(url, window.location.href).pathname;
      return /\.(?:jpe?g|png)(?:_|$)/i.test(pathname);
    } catch (e) {
      return /\.(?:jpe?g|png)(?:_|[?#]|$)/i.test(url || '');
    }
  }

  function add(rawUrl) {
    if (images.length >= MAX_IMAGES) return;
    const url = normalize(rawUrl);
    if (!url || !isJpgOrPng(url) || isExcluded(url)) return;
    const key = canonicalKey(url);
    if (seen.has(key)) return;
    seen.add(key);
    images.push(url);
  }

  function addSrcset(srcset) {
    if (!srcset) return;
    for (const part of srcset.split(',')) add(part.trim().split(/\s+/)[0]);
  }

  function collectImage(image, relaxed) {
    const candidates = [
      image.getAttribute('data-origin'), image.getAttribute('data-original'), image.getAttribute('data-raw'),
      image.getAttribute('data-src-2x'), image.getAttribute('data-lazy-src'), image.getAttribute('data-ks-lazyload'),
      image.getAttribute('data-src'), image.getAttribute('data-image'), image.getAttribute('data-url'),
      image.currentSrc, image.getAttribute('src')
    ].filter(Boolean);
    const rect = image.getBoundingClientRect?.();
    const width = image.naturalWidth || Number(image.getAttribute('width')) || rect?.width || 0;
    const height = image.naturalHeight || Number(image.getAttribute('height')) || rect?.height || 0;
    // 详情图高度不设限制，仅使用原始宽度特征过滤。
    if (width > 0 && !matchesDetailWidth(width) && width < 480) return;
    for (const candidate of candidates) add(candidate);
    addSrcset(image.getAttribute('srcset'));
    addSrcset(image.getAttribute('data-srcset'));
  }

  function collectFromRoot(root, relaxed = false) {
    if (!root || images.length >= MAX_IMAGES) return;
    let imageNodes = [];
    try { imageNodes = root.querySelectorAll('img,source'); } catch (e) {}
    for (const node of imageNodes) {
      if (node.tagName === 'SOURCE') {
        addSrcset(node.getAttribute('srcset'));
        addSrcset(node.getAttribute('data-srcset'));
      } else {
        collectImage(node, relaxed);
      }
      if (images.length >= MAX_IMAGES) break;
    }

    let styledNodes = [];
    try { styledNodes = root.querySelectorAll('[style*="background"], [data-background], [data-bg], [data-bg-src]'); } catch (e) {}
    for (const node of styledNodes) {
      const values = [node.getAttribute('data-background'), node.getAttribute('data-bg'), node.getAttribute('data-bg-src')];
      const style = node.getAttribute('style') || '';
      for (const match of style.matchAll(/url\(["']?([^"')]+)["']?\)/gi)) values.push(match[1]);
      values.filter(Boolean).forEach(add);
    }
  }

  function findExactImageTextContainers() {
    const containers = [];
    const added = new Set();
    for (const root of getRoots()) {
      let nodes = [];
      try { nodes = root.querySelectorAll('#imageTextInfo-container'); } catch (e) {}
      for (const outer of nodes) {
        const tabItem = outer.closest?.('[data-tabindex], .tabDetailItem');
        if (tabItem) {
          const titles = Array.from(tabItem.querySelectorAll('p, [class*="tabDetailItemTitle"]'));
          const hasGraphicDetailTitle = titles.some(node => (node.textContent || '').replace(/\s+/g, '').trim() === '图文详情');
          if (!hasGraphicDetailTitle) continue;
        }
        const content = outer.querySelector('#imageTextInfo-content.desc-root, #imageTextInfo-content, .desc-root') || outer;
        if (!added.has(content)) {
          added.add(content);
          containers.push(content);
        }
      }
    }
    return containers;
  }

  function collectExactImageTextContainers(containers) {
    for (const container of containers) {
      let blocks = [];
      try { blocks = container.querySelectorAll('.descV8-singleImage'); } catch (e) {}
      if (blocks.length > 0) {
        for (const block of blocks) collectFromRoot(block, true);
      } else {
        collectFromRoot(container, true);
      }
    }
  }

  function findGraphicDetailBounds() {
    const starts = [];
    const stopLabels = ['猜你喜欢', '看了又看', '商品推荐', '店铺推荐', '本店推荐', '热销推荐', '宝贝评价', '累计评价', '用户评价', '评价', '买家秀', '晒单', '问大家', '售后保障', '价格说明'];
    const roots = getRoots();

    for (const root of roots) {
      let walker;
      try { walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); } catch (e) { continue; }
      while (walker.nextNode()) {
        const text = (walker.currentNode.textContent || '').replace(/\s+/g, '').trim();
        if (text !== '图文详情') continue;
        const element = walker.currentNode.parentElement;
        const rect = element?.getBoundingClientRect?.();
        if (!rect || (rect.width === 0 && rect.height === 0)) continue;
        const top = rect.top + window.scrollY;
        let score = 0;
        for (const image of document.querySelectorAll('img')) {
          const imageRect = image.getBoundingClientRect?.();
          if (!imageRect) continue;
          const imageTop = imageRect.top + window.scrollY;
          const width = image.naturalWidth || Number(image.getAttribute('width')) || imageRect.width || 0;
          if (imageTop >= top && imageTop <= top + 12000 && (matchesDetailWidth(width) || width >= 480)) score++;
        }
        starts.push({ top, score });
      }
    }
    if (starts.length === 0) return null;
    starts.sort((a, b) => b.score - a.score || b.top - a.top);
    const start = starts[0].top;
    let end = Infinity;

    for (const root of roots) {
      let walker;
      try { walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); } catch (e) { continue; }
      while (walker.nextNode()) {
        const text = (walker.currentNode.textContent || '').replace(/\s+/g, '').trim();
        if (!text || text.length > 20 || !stopLabels.some(label => text === label || text.includes(label))) continue;
        const rect = walker.currentNode.parentElement?.getBoundingClientRect?.();
        if (!rect) continue;
        const top = rect.top + window.scrollY;
        if (top > start + 100 && top < end) end = top;
      }
    }
    return { start, end };
  }

  function isReviewContext(image) {
    let node = image;
    for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
      const identity = [
        node.id, node.className, node.getAttribute?.('data-spm'), node.getAttribute?.('data-module'),
        node.getAttribute?.('data-testid'), node.getAttribute?.('aria-label')
      ].filter(value => typeof value === 'string').join(' ').toLowerCase();
      if (/(rate|review|comment|feedback|buyer|showcase|评价|评论|买家秀|晒单)/i.test(identity)) return true;
    }
    return false;
  }

  function collectWithinGraphicDetail(bounds) {
    const ordered = [];
    for (const root of getRoots()) {
      let nodes = [];
      try { nodes = root.querySelectorAll('img'); } catch (e) {}
      for (const image of nodes) {
        const rect = image.getBoundingClientRect?.();
        if (!rect || isReviewContext(image)) continue;
        const top = rect.top + window.scrollY;
        if (top < bounds.start || top >= bounds.end) continue;
        ordered.push({ image, top, left: rect.left });
      }
    }
    ordered.sort((a, b) => a.top - b.top || a.left - b.left);
    for (const item of ordered) collectImage(item.image, true);
  }
  function findDetailRoots() {
    const selectors = [
      '#description', '#descV8Container', '#J_DescItem', '#detailDesc', '#J_DetailDesc', '#J_DivDesc',
      '[data-spm*="detail"]', '[data-testid*="detail"]', '[data-module*="detail"]',
      '[id*="description"]', '[class*="description"]', '.detail-content', '.desc-content',
      '.item-detail', '.tb-detail-content', '.tm-detail-content', '.desc-lazy-container', '.detail-desc',
      '[class*="detailContent"]', '[class*="contentDetail"]', '[class*="detail-content"]'
    ];
    const found = [];
    const added = new Set();
    for (const root of getRoots()) {
      for (const selector of selectors) {
        let nodes = [];
        try { nodes = root.querySelectorAll(selector); } catch (e) {}
        for (const node of nodes) {
          if (added.has(node)) continue;
          const detailImageCount = Array.from(node.querySelectorAll?.('img') || []).filter(image => {
            const width = image.naturalWidth || Number(image.getAttribute('width')) || 0;
            const height = image.naturalHeight || Number(image.getAttribute('height')) || 0;
            return matchesDetailWidth(width) || width >= 480;
          }).length;
          const iframeCount = node.querySelectorAll?.('iframe').length || 0;
          const rect = node.getBoundingClientRect?.();
          const knownContainer = /^(description|descV8Container|J_DescItem|detailDesc|J_DetailDesc|J_DivDesc)$/.test(node.id || '');
          if (iframeCount > 0 || detailImageCount >= 2 || (knownContainer && rect && rect.height > 300)) {
            added.add(node);
            found.push(node);
          }
        }
      }
    }
    return found;
  }

  function isLikelyDetailFrame() {
    if (window === window.top) return false;
    const identity = `${window.location.href} ${document.title || ''} ${document.body?.id || ''} ${document.body?.className || ''}`.toLowerCase();
    // 评论、买家秀、晒单等 frame 永远不能作为图文详情来源。
    if (/(rate|review|comment|feedback|buyer|showcase|评价|评论|买家秀|晒单)/i.test(identity)) return false;
    // 只接受自身身份明确说明是详情描述的 frame，不再按大图数量猜测。
    return /(detail(?:-?desc)?|desc(?:ription)?|itemdesc|item-detail)/i.test(identity);
  }

  const isMainFrame = window === window.top;
  const exactImageTextContainers = isMainFrame ? findExactImageTextContainers() : [];
  if (exactImageTextContainers.length > 0) {
    collectExactImageTextContainers(exactImageTextContainers);
    // 当前淘宝详情页：只采集“图文详情”标签内 imageTextInfo 容器的 JPG/JPEG/PNG 图片。
    return images.slice(0, MAX_IMAGES);
  }

  const graphicDetailBounds = isMainFrame ? findGraphicDetailBounds() : null;
  if (graphicDetailBounds) {
    collectWithinGraphicDetail(graphicDetailBounds);
    // 已找到页面明确的“图文详情”区段时，只返回该边界内的图片，禁止任何全页兜底。
    return images.slice(0, MAX_IMAGES);
  }

  // 主页面没有明确识别到“图文详情”边界时不做全页猜测；
  // 子 frame 也只允许身份明确的详情描述 frame，评论/买家秀 frame 会返回空。
  if (isMainFrame || !isLikelyDetailFrame()) return [];

  const detailRoots = findDetailRoots();
  for (const root of detailRoots) collectFromRoot(root, true);

  // 仅在确认属于详情内容的 iframe 中扫描整个 frame，避免广告/会员/推荐 iframe 混入。
  const detailFrame = isLikelyDetailFrame();
  if (!isMainFrame && detailFrame) {
    for (const root of getRoots()) collectFromRoot(root, false);
  }

  function scanText(text, requireDetailContext = true) {
    if (!text || images.length >= MAX_IMAGES) return;
    const cleaned = text.replace(/\\u002f/gi, '/').replace(/\\\//g, '/');
    const matches = cleaned.match(/(?:https?:)?\/\/[^"'\s<>,}\]]+?\.(?:jpe?g|png|webp|gif|avif)(?:\?[^"'\s<>,}\]]*)?/gi) || [];
    for (const value of matches) {
      if (requireDetailContext) {
        const index = cleaned.indexOf(value);
        const context = cleaned.slice(Math.max(0, index - 240), index + value.length + 240);
        if (!/(detail|desc|description|图文详情|商品详情|宝贝详情)/i.test(context)) continue;
      }
      const candidate = value.replace(/[}\\\])>,;]+$/g, '');
      if (/\.(?:jpe?g|png|webp|gif|avif)(?:[?_.-]|$)/i.test(candidate)) add(candidate);
    }
  }

  // 新版详情常把图片列表放在 JSON/SSR 数据中，而不是立即创建 img 节点。
  if (images.length < 3) {
    let scripts = [];
    try { scripts = document.querySelectorAll('script:not([src]), script[type="application/json"]'); } catch (e) {}
    for (const script of scripts) {
      if ((script.textContent || '').length > 20) scanText(script.textContent);
      if (images.length >= MAX_IMAGES) break;
    }
  }

  // 最后从已实际加载的网络资源中恢复懒加载图片地址。
  if (images.length < 3 && (detailRoots.length > 0 || detailFrame)) {
    try {
      for (const entry of performance.getEntriesByType('resource')) {
        if (/\.(?:jpe?g|png|webp|gif|avif)(?:[?_.-]|$)/i.test(entry.name)) add(entry.name);
      }
    } catch (e) {}
  }

  return images.slice(0, MAX_IMAGES);
}
