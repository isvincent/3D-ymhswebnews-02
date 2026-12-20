/**
 * 星際軌道全息資訊觀測站 — 主控制器 (main.js)
 * 整合 Three.js 3D 場景、OrbitControls 桌機/手機觸控、GSAP 自動與手動鏡頭導覽、
 * Tone.js 音訊回饋、3D 角色對話互動、近 30 天最新消息即時篩選與 PWA 安裝支援。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HoloWorld, TERMINAL_COUNT } from './world.js';
import { soundEngine } from './audio.js';
import { getCategoryStyle } from './textures.js';

const PANORAMA_POS = new THREE.Vector3(0, 22, 42);
const PANORAMA_TARGET = new THREE.Vector3(0, 2.4, 0);

class AppController {
  constructor() {
    this.dataset = null;
    this.allItems = [];
    this.filteredItems = [];
    this.currentBatchIndex = 0; // 每批 24 座 3D 全息終端
    this.selectedItem = null;

    // 篩選狀態
    this.searchQuery = '';
    this.activeCategory = 'ALL';
    this.activeUnit = 'ALL';
    this.sortBy = 'date'; // 'date' | 'clicks' | 'pinned'

    // 自動導覽狀態
    this.isAutoTour = false;
    this.tourStops = [];
    this.tourIndex = 0;
    this.tourTimer = null;
    this.activeTween = null;

    // 指標點擊判定（防止拖曳旋轉誤觸點擊）
    this.pointerDownPos = { x: 0, y: 0, time: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.hoveredObject = null;

    // PWA 安裝事件暫存
    this.deferredInstallPrompt = null;

    this._cacheDOM();
    this._init3D();
    this._bindEvents();
    this._initPWA();
    this._loadNewsData();
  }

  _cacheDOM() {
    this.dom = {
      canvasWrap: document.getElementById('canvas-container'),
      loader: document.getElementById('loading-overlay'),
      loaderText: document.getElementById('loading-status'),
      tooltip: document.getElementById('holo-tooltip'),

      // 頂部狀態與操作按鈕
      statTotal: document.getElementById('stat-total'),
      statClicks: document.getElementById('stat-clicks'),
      statPinned: document.getElementById('stat-pinned'),
      statUpdated: document.getElementById('stat-updated'),

      btnAudio: document.getElementById('btn-audio'),
      btnInstall: document.getElementById('btn-install-pwa'),
      btnDrawerToggle: document.getElementById('btn-toggle-drawer'),
      btnDrawerClose: document.getElementById('btn-close-drawer'),

      // 底部導覽主控列
      btnPanorama: document.getElementById('btn-panorama'),
      btnAutoTour: document.getElementById('btn-autotour'),
      btnPrevBatch: document.getElementById('btn-prev-batch'),
      btnNextBatch: document.getElementById('btn-next-batch'),
      batchIndicator: document.getElementById('batch-indicator'),
      quickJumpBar: document.getElementById('quick-jump-bar'),

      // 自動導覽字幕與站點控制浮層
      tourBanner: document.getElementById('tour-banner'),
      tourStepBadge: document.getElementById('tour-step-badge'),
      tourTitle: document.getElementById('tour-title'),
      tourDesc: document.getElementById('tour-desc'),
      btnTourPrev: document.getElementById('btn-tour-prev'),
      btnTourNext: document.getElementById('btn-tour-next'),
      btnTourOpenNews: document.getElementById('btn-tour-open-news'),
      btnTourStop: document.getElementById('btn-tour-stop'),

      // 側邊／底部 RWD 消息檢索抽屜
      newsDrawer: document.getElementById('news-drawer'),
      searchInput: document.getElementById('search-input'),
      unitSelect: document.getElementById('unit-select'),
      sortSelect: document.getElementById('sort-select'),
      categoryChips: document.getElementById('category-chips'),
      newsListContainer: document.getElementById('news-list'),
      filterCountLabel: document.getElementById('filter-count-label'),

      // 公告完整內文與附件詳情彈窗
      newsModal: document.getElementById('news-modal'),
      modalCategory: document.getElementById('modal-category'),
      modalDate: document.getElementById('modal-date'),
      modalTitle: document.getElementById('modal-title'),
      modalUnit: document.getElementById('modal-unit'),
      modalPublisher: document.getElementById('modal-publisher'),
      modalClicks: document.getElementById('modal-clicks'),
      modalBody: document.getElementById('modal-body'),
      modalAttachmentsWrap: document.getElementById('modal-attachments-wrap'),
      modalAttachmentsList: document.getElementById('modal-attachments-list'),
      modalOriginLink: document.getElementById('modal-origin-link'),
      btnModalClose: document.getElementById('btn-close-modal'),

      // 角色互動對話面板
      charDialog: document.getElementById('character-dialog'),
      charAvatarBadge: document.getElementById('char-avatar-badge'),
      charName: document.getElementById('char-name'),
      charRole: document.getElementById('char-role'),
      charSpeech: document.getElementById('char-speech'),
      charActions: document.getElementById('char-actions'),
      btnCharClose: document.getElementById('btn-close-char'),

      // 即時訊息吐司
      toast: document.getElementById('holo-toast')
    };
  }

  _init3D() {
    this.world = new HoloWorld(this.dom.canvasWrap);

    this.controls = new OrbitControls(this.world.camera, this.world.renderer.domElement);
    this.controls.target.copy(PANORAMA_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 82;
    this.controls.maxPolarAngle = Math.PI * 0.488; // 防止穿入甲板下方，同時保有水平仰視視野

    // 明確設定桌機滑鼠與手機單指旋轉、雙指縮放平移
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    // 當使用者手動拖曳或滾輪操作時，若處於自動導覽則優雅交還手動控制權
    this.controls.addEventListener('start', () => {
      if (this.isAutoTour) {
        this.stopAutoTour(true);
      }
    });

    // 啟動渲染迴圈
    const animate = () => {
      requestAnimationFrame(animate);
      this.world.update();
      this.controls.update();
      this.world.render();
    };
    animate();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.world.resize());

    const canvasEl = this.world.renderer.domElement;

    // 首次任意點擊若尚未初始化音訊上下文則預備好（不強制出聲，尊重使用者音效開關，或讓按鈕一鍵開關）
    canvasEl.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
    });

    canvasEl.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this._handlePointerHover(e);
    });

    canvasEl.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const dist = Math.hypot(dx, dy);
      const elapsed = performance.now() - this.pointerDownPos.time;

      // 位移小於 8px 且時間短於 500ms 視為精準點擊（非拖曳旋轉鏡頭）
      if (dist < 8 && elapsed < 500) {
        this._handleCanvasClick(e);
      }
    });

    // 音效開關
    this.dom.btnAudio.addEventListener('click', async () => {
      const active = await soundEngine.toggle();
      this.dom.btnAudio.classList.toggle('is-active', active);
      this.dom.btnAudio.querySelector('.btn-label').textContent = active ? '音效：開啟' : '音效：靜音';
      this._showToast(active ? '🔊 已啟動 Tone.js 星際全息音訊引擎' : '🔇 已將場景音訊靜音');
    });

    // 一鍵回到全景
    this.dom.btnPanorama.addEventListener('click', () => {
      if (this.isAutoTour) this.stopAutoTour(false);
      this.closeCharacterDialog();
      soundEngine.playFly();
      this.flyTo(PANORAMA_POS, PANORAMA_TARGET, 1.35);
      this._showToast('🌌 已回到星際觀測站全景視角');
    });

    // 自動巡航導覽開關
    this.dom.btnAutoTour.addEventListener('click', () => {
      if (this.isAutoTour) {
        this.stopAutoTour(false);
      } else {
        this.startAutoTour();
      }
    });

    this.dom.btnTourPrev.addEventListener('click', () => this._stepAutoTour(-1));
    this.dom.btnTourNext.addEventListener('click', () => this._stepAutoTour(1));
    this.dom.btnTourStop.addEventListener('click', () => this.stopAutoTour(false));
    this.dom.btnTourOpenNews.addEventListener('click', () => {
      const stop = this.tourStops[this.tourIndex];
      if (stop && stop.item) {
        this.openNewsModal(stop.item);
      }
    });

    // 星環 24 座資訊艙批次切換
    this.dom.btnPrevBatch.addEventListener('click', () => this.switchBatch(-1));
    this.dom.btnNextBatch.addEventListener('click', () => this.switchBatch(1));

    // 快速視角跳轉列（儀表板、核心、人物角色）
    this.dom.quickJumpBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jump]');
      if (!btn) return;
      const targetKey = btn.dataset.jump;
      this._handleQuickJump(targetKey);
    });

    // 消息檢索抽屜開關
    this.dom.btnDrawerToggle.addEventListener('click', () => {
      soundEngine.playSelect();
      this.dom.newsDrawer.classList.toggle('is-open');
    });
    this.dom.btnDrawerClose.addEventListener('click', () => {
      this.dom.newsDrawer.classList.remove('is-open');
    });

    // 搜尋、處室與排序篩選
    this.dom.searchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this._applyFilters();
    });
    this.dom.unitSelect.addEventListener('change', (e) => {
      this.activeUnit = e.target.value;
      this._applyFilters();
    });
    this.dom.sortSelect.addEventListener('change', (e) => {
      this.sortBy = e.target.value;
      this._applyFilters();
    });

    // 彈窗與角色對話關閉
    this.dom.btnModalClose.addEventListener('click', () => this.closeNewsModal());
    this.dom.newsModal.addEventListener('click', (e) => {
      if (e.target === this.dom.newsModal) this.closeNewsModal();
    });
    this.dom.btnCharClose.addEventListener('click', () => this.closeCharacterDialog());

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeNewsModal();
        this.closeCharacterDialog();
        this.dom.newsDrawer.classList.remove('is-open');
      }
    });
  }

  _initPWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => reg.update())
          .catch((err) => {
            console.warn('[PWA] Service Worker 註冊略過：', err);
          });
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      this.dom.btnInstall.hidden = false;
    });

    this.dom.btnInstall.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      this.dom.btnInstall.hidden = true;
    });
  }

  async _loadNewsData() {
    try {
      this.dom.loaderText.textContent = '正在同步楊梅高中近 30 日最新消息星鏈資料...';
      const resp = await fetch(`./data/news.json?t=${Date.now()}`, { cache: 'no-cache' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      this._hydrateDataset(data);
    } catch (err) {
      console.error('[資料載入] 讀取失敗，嘗試讀取離線快取：', err);
      try {
        const fallbackResp = await fetch('./data/news.json');
        const data = await fallbackResp.json();
        this._hydrateDataset(data);
      } catch (err2) {
        this.dom.loaderText.textContent = '無法載入 data/news.json，請確認本機 HTTP 伺服器或網路狀態。';
      }
    }
  }

  _hydrateDataset(dataset) {
    this.dataset = dataset;
    this.allItems = dataset.items || [];

    // 更新頂部統計數據列
    const stats = dataset.stats || {};
    const source = dataset.source || {};
    this.dom.statTotal.textContent = `${stats.total_count || this.allItems.length}`;
    this.dom.statClicks.textContent = `${(stats.total_clicks || 0).toLocaleString()}`;
    this.dom.statPinned.textContent = `${stats.pinned_count || 0}`;
    this.dom.statUpdated.textContent = source.updated_at_display || source.end_date || '-';

    // 建立處室選單與類別篩選晶片
    this._populateFilterControls(stats);

    // 建立 4 座大型 3D 空間數據儀表台與高空 316 顆星鏈資料晶體
    this.world.buildSpatialDashboards(dataset);

    // 套用初始篩選並載入首批 24 座 3D 全息資訊艙
    this._applyFilters(true);

    // 淡出載入畫面並執行開場鏡頭推進動畫
    setTimeout(() => {
      this.dom.loader.classList.add('is-hidden');
      this.world.camera.position.set(0, 36, 62);
      this.flyTo(PANORAMA_POS, PANORAMA_TARGET, 1.8);
    }, 350);
  }

  _populateFilterControls(stats) {
    // 處室下拉選單
    const units = stats.top_units || [];
    this.dom.unitSelect.innerHTML = '<option value="ALL">全部發佈單位</option>';
    units.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.unit;
      opt.textContent = `${u.unit} (${u.count})`;
      this.dom.unitSelect.appendChild(opt);
    });

    // 類別晶片按鈕
    const cats = stats.categories || [];
    const chipDefs = [
      { key: 'ALL', label: `全部 (${this.allItems.length})` },
      { key: 'PINNED', label: `★ 置頂 (${stats.pinned_count || 0})` },
      ...cats.map((c) => ({ key: c.category, label: `${c.category} (${c.count})` }))
    ];

    this.dom.categoryChips.innerHTML = '';
    chipDefs.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${ch.key === this.activeCategory ? ' is-active' : ''}`;
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        soundEngine.playSelect();
        this.activeCategory = ch.key;
        this.dom.categoryChips.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this._applyFilters();
      });
      this.dom.categoryChips.appendChild(btn);
    });
  }

  _applyFilters(isInitial = false) {
    let list = this.allItems.filter((item) => {
      if (this.activeCategory === 'PINNED' && !item.is_pinned) return false;
      if (this.activeCategory !== 'ALL' && this.activeCategory !== 'PINNED' && item.category !== this.activeCategory) {
        return false;
      }
      if (this.activeUnit !== 'ALL' && item.unit !== this.activeUnit) return false;
      if (this.searchQuery) {
        const hay = `${item.title} ${item.unit} ${item.category} ${item.summary}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (this.sortBy === 'clicks') {
      list.sort((a, b) => b.clicks - a.clicks || b.date.localeCompare(a.date));
    } else if (this.sortBy === 'pinned') {
      list.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.date.localeCompare(a.date) || Number(b.id) - Number(a.id));
    } else {
      list.sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id));
    }

    this.filteredItems = list;
    this.currentBatchIndex = 0;
    this._renderCurrentBatchTo3D();
    this._renderDrawerList();

    if (!isInitial) {
      soundEngine.playBatchSwitch();
    }
  }

  _renderCurrentBatchTo3D() {
    const totalBatches = Math.max(1, Math.ceil(this.filteredItems.length / TERMINAL_COUNT));
    if (this.currentBatchIndex >= totalBatches) this.currentBatchIndex = 0;
    if (this.currentBatchIndex < 0) this.currentBatchIndex = totalBatches - 1;

    const start = this.currentBatchIndex * TERMINAL_COUNT;
    const batchItems = this.filteredItems.slice(start, start + TERMINAL_COUNT);

    if (!this.selectedItem && batchItems[0]) {
      this.selectedItem = batchItems[0];
    }

    this.world.populateTerminals(batchItems, this.selectedItem?.id || null);
    if (this.selectedItem) {
      this.world.highlightSelectedItem(this.selectedItem);
    }

    const endNum = Math.min(start + TERMINAL_COUNT, this.filteredItems.length);
    const startNum = this.filteredItems.length > 0 ? start + 1 : 0;
    this.dom.batchIndicator.textContent = `星環艙段 ${this.currentBatchIndex + 1}/${totalBatches}（第 ${startNum}-${endNum} 則 / 共 ${this.filteredItems.length} 則）`;
  }

  switchBatch(delta) {
    if (this.filteredItems.length === 0) return;
    const totalBatches = Math.max(1, Math.ceil(this.filteredItems.length / TERMINAL_COUNT));
    this.currentBatchIndex = (this.currentBatchIndex + delta + totalBatches) % totalBatches;
    soundEngine.playBatchSwitch();
    this._renderCurrentBatchTo3D();
    this._showToast(`🔄 已切換至第 ${this.currentBatchIndex + 1} 批 3D 全息公告資訊艙`);
  }

  _renderDrawerList() {
    this.dom.filterCountLabel.textContent = `符合條件：共 ${this.filteredItems.length} 則近 30 天消息`;
    const frag = document.createDocumentFragment();

    this.filteredItems.forEach((item, idx) => {
      const style = getCategoryStyle(item.category, item.is_pinned);
      const card = document.createElement('article');
      card.className = `drawer-news-card${this.selectedItem?.id === item.id ? ' is-selected' : ''}`;
      card.dataset.id = item.id;

      const attBadge = item.attachments && item.attachments.length > 0
        ? `<span class="meta-pill attach">📎 ${item.attachments.length}</span>`
        : '';
      const pinBadge = item.is_pinned ? `<span class="meta-pill pin">★ 置頂</span>` : '';

      card.innerHTML = `
        <div class="card-top">
          <span class="cat-dot" style="background:${style.hex}"></span>
          <span class="cat-name" style="color:${style.hex}">${this._escapeHTML(item.category)}</span>
          ${pinBadge}
          <span class="card-date">${this._escapeHTML(item.date)}</span>
        </div>
        <h4 class="card-title">${this._escapeHTML(item.title)}</h4>
        <div class="card-bottom">
          <span class="meta-unit">◈ ${this._escapeHTML(item.unit)}</span>
          <div class="meta-right">
            ${attBadge}
            <span class="meta-clicks">👁 ${item.clicks}</span>
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        this._focusNewsItemIn3D(item, idx, true);
        // 在手機窄螢幕點擊清單項目後自動收起抽屜以展現 3D 飛行過程
        if (window.innerWidth < 860) {
          this.dom.newsDrawer.classList.remove('is-open');
        }
      });

      frag.appendChild(card);
    });

    this.dom.newsListContainer.innerHTML = '';
    this.dom.newsListContainer.appendChild(frag);
  }

  /**
   * 在 3D 空間中定位並飛往指定公告終端機
   */
  _focusNewsItemIn3D(item, indexInFiltered = -1, openDetailAfterFly = false) {
    if (this.isAutoTour) this.stopAutoTour(false);
    this.closeCharacterDialog();

    let idx = indexInFiltered;
    if (idx < 0) {
      idx = this.filteredItems.findIndex((it) => it.id === item.id);
    }

    this.selectedItem = item;

    if (idx >= 0) {
      const targetBatch = Math.floor(idx / TERMINAL_COUNT);
      const slotIdx = idx % TERMINAL_COUNT;
      if (targetBatch !== this.currentBatchIndex) {
        this.currentBatchIndex = targetBatch;
        this._renderCurrentBatchTo3D();
      } else {
        this.world.highlightSelectedItem(item);
      }

      const term = this.world.terminals[slotIdx];
      if (term) {
        soundEngine.playFly();
        this.flyTo(term.screenMesh.userData.focusPos, term.screenMesh.userData.targetPos, 1.15, () => {
          if (openDetailAfterFly) this.openNewsModal(item);
        });
      }
    } else {
      // 若該公告不在當前篩選範圍內，直接更新中央主全息巨幕並飛往主螢幕
      this.world.highlightSelectedItem(item);
      soundEngine.playFly();
      this.flyTo(
        this.world.mainHoloMesh.userData.focusPos,
        this.world.mainHoloMesh.userData.targetPos,
        1.15,
        () => {
          if (openDetailAfterFly) this.openNewsModal(item);
        }
      );
    }

    // 同步抽屜選取樣式
    this.dom.newsListContainer.querySelectorAll('.drawer-news-card').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.id === item.id);
    });
  }

  /**
   * 3D 畫布滑鼠懸停提示
   */
  _handlePointerHover(e) {
    const rect = this.world.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.world.camera);
    const hits = this.raycaster.intersectObjects(this.world.interactables, false);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const label = hitObj.userData?.label;
      if (this.hoveredObject !== hitObj) {
        this.hoveredObject = hitObj;
        soundEngine.playHover();
      }
      this.world.renderer.domElement.style.cursor = 'pointer';
      if (label) {
        this.dom.tooltip.textContent = label;
        this.dom.tooltip.style.left = `${e.clientX}px`;
        this.dom.tooltip.style.top = `${e.clientY - 16}px`;
        this.dom.tooltip.classList.add('is-visible');
      }
    } else {
      this.hoveredObject = null;
      this.world.renderer.domElement.style.cursor = 'grab';
      this.dom.tooltip.classList.remove('is-visible');
    }
  }

  /**
   * 3D 畫布物件點擊互動分派
   */
  _handleCanvasClick(e) {
    const rect = this.world.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.world.camera);
    const hits = this.raycaster.intersectObjects(this.world.interactables, false);
    if (!hits.length) return;

    const hitObj = hits[0].object;
    const ud = hitObj.userData || {};

    if (this.isAutoTour) {
      this.stopAutoTour(false);
    }

    switch (ud.interactType) {
      case 'terminal': {
        if (!ud.item) return;
        soundEngine.playSelect();
        const alreadyFocused = this.selectedItem && this.selectedItem.id === ud.item.id;
        this.selectedItem = ud.item;
        this.world.highlightSelectedItem(ud.item);
        this.flyTo(ud.focusPos, ud.targetPos, 1.0, () => {
          this.openNewsModal(ud.item);
        });
        if (alreadyFocused) {
          this.openNewsModal(ud.item);
        }
        break;
      }

      case 'crystal': {
        if (!ud.item) return;
        soundEngine.playSelect();
        this._focusNewsItemIn3D(ud.item, -1, true);
        break;
      }

      case 'mainScreen': {
        soundEngine.playSelect();
        this.flyTo(ud.focusPos, ud.targetPos, 1.0);
        if (this.selectedItem) {
          this.openNewsModal(this.selectedItem);
        }
        break;
      }

      case 'dashboard': {
        soundEngine.playFly();
        this.closeCharacterDialog();
        this.flyTo(ud.focusPos, ud.targetPos, 1.15);
        this._showToast(`📊 聚焦檢視：${ud.label.replace(/（.*?）/, '')}`);
        break;
      }

      case 'character': {
        this._interactWithCharacter(ud.roleId);
        break;
      }

      case 'core': {
        const isOver = this.world.triggerCoreOverclock();
        soundEngine.playMechAction('core');
        this._showToast(isOver ? '⚡ 量子陀螺儀核心已進入【超頻掃描模式】！' : '💠 量子陀螺儀核心已恢復【穩定巡航模式】');
        break;
      }

      case 'robotArm': {
        this.world.triggerRoboticArm(ud.armIndex);
        soundEngine.playMechAction('servo');
        this._showToast('🦾 雙關節機械手臂正在執行全息資料艙雷射校準！');
        break;
      }

      case 'drone': {
        this.world.triggerDroneTrick(ud.droneIndex);
        soundEngine.playMechAction('servo');
        this._showToast('🛸 巡邏探照無人機收到指令，執行 360° 空中戰術翻滾！');
        break;
      }

      case 'maglev': {
        this.world.triggerMaglevBoost();
        soundEngine.playMechAction('servo');
        this._showToast('🚄 磁浮資料同步列車已啟動渦輪加速推進！');
        break;
      }
    }
  }

  /**
   * 快速視角跳轉處理
   */
  _handleQuickJump(key) {
    if (this.isAutoTour) this.stopAutoTour(false);

    if (key === 'mainScreen') {
      this.closeCharacterDialog();
      soundEngine.playFly();
      this.flyTo(this.world.mainHoloMesh.userData.focusPos, this.world.mainHoloMesh.userData.targetPos, 1.15);
      return;
    }

    if (key.startsWith('dash:')) {
      const dKey = key.slice(5);
      const dash = this.world.dashboards[dKey];
      if (dash) {
        this.closeCharacterDialog();
        soundEngine.playFly();
        this.flyTo(dash.focusPos, dash.targetPos, 1.2);
        this._showToast(`📊 已切換視角至：${dash.title}`);
      }
      return;
    }

    if (key.startsWith('char:')) {
      const roleId = key.slice(5);
      this._interactWithCharacter(roleId);
    }
  }

  /**
   * 與 4 位擬真角色進行動態數據對話互動
   */
  _interactWithCharacter(roleId) {
    const charObj = this.world.characters[roleId];
    if (!charObj || !this.dataset) return;

    soundEngine.playCharacterVoice(roleId);
    const { focusPos, targetPos } = this.world.getCharacterFocusTargets(roleId);
    this.world.triggerCharacterGreeting(roleId, focusPos);
    this.flyTo(focusPos, targetPos, 1.1);

    const stats = this.dataset.stats || {};
    const topHot = stats.hottest && stats.hottest[0];
    const topUnit1 = stats.top_units && stats.top_units[0];
    const topUnit2 = stats.top_units && stats.top_units[1];
    const pinnedItems = this.allItems.filter((it) => it.is_pinned);
    const collegeItems = this.allItems.filter((it) =>
      it.category === '升學' || /大學|營|工作坊|競賽|招生/.test(it.title)
    );
    const honorItems = this.allItems.filter((it) => it.category === '榮譽榜' || it.board === '榮譽榜');

    let avatarIcon = '👩‍🚀';
    let speech = '';
    let actions = [];

    if (roleId === 'commander') {
      avatarIcon = '👩‍🚀';
      speech = `歡迎來到星際全息資訊觀測站！目前系統已自動同步楊梅高中最近 30 天的校園公告，共計 ${stats.total_count} 則消息（含 ${stats.pinned_count} 則重要置頂），累計達 ${(stats.total_clicks || 0).toLocaleString()} 次點閱。${topHot ? `近期最受矚目的焦點為「${topHot.title}」（${topHot.clicks} 次點閱）。` : ''}需要我為您啟動全站自動巡航導覽嗎？`;
      actions = [
        {
          label: '🎬 啟動全站自動導覽',
          onClick: () => {
            this.closeCharacterDialog();
            this.startAutoTour();
          }
        },
        {
          label: '🔥 查看最高點閱公告',
          onClick: () => {
            this.closeCharacterDialog();
            const item = this.allItems.find((i) => i.id === topHot?.id) || this.allItems[0];
            if (item) this._focusNewsItemIn3D(item, -1, true);
          }
        },
        {
          label: '⚡ 切換量子核心超頻',
          onClick: () => {
            const ov = this.world.triggerCoreOverclock();
            soundEngine.playMechAction('core');
            this._showToast(ov ? '⚡ 指揮官已授權量子核心超頻運轉！' : '💠 量子核心已切回標準功率');
          }
        }
      ];
    } else if (roleId === 'engineer') {
      avatarIcon = '🧑‍🔧';
      speech = `資料鏈路一切正常！GitHub Actions 每日排程皆會自動巡檢官網並更新資料庫。近 30 天發佈最活躍的單位依序為「${topUnit1?.unit || '教學組'}」（${topUnit1?.count || 0} 則）與「${topUnit2?.unit || '活動組'}」（${topUnit2?.count || 0} 則），且我們已完整解析出 ${stats.attachment_count || 0} 份 PDF 與公文附件連結！`;
      actions = [
        {
          label: '📊 檢視處室能量 3D 儀表板',
          onClick: () => {
            this.closeCharacterDialog();
            this._handleQuickJump('dash:units');
          }
        },
        {
          label: '📌 查看最新重要置頂公告',
          onClick: () => {
            this.closeCharacterDialog();
            const target = pinnedItems[0] || this.allItems[0];
            if (target) this._focusNewsItemIn3D(target, -1, true);
          }
        },
        {
          label: '🦾 啟動雙機械臂雷射校準',
          onClick: () => {
            this.world.triggerRoboticArm(0);
            this.world.triggerRoboticArm(1);
            soundEngine.playMechAction('servo');
            this._showToast('🦾 工程師凱伊已同步啟動雙舷機械臂校準程序！');
          }
        }
      ];
    } else if (roleId === 'navigator') {
      avatarIcon = '🧑‍🚀';
      const pick = collegeItems[Math.floor(Math.random() * Math.max(1, collegeItems.length))] || this.allItems[0];
      speech = `我正在透過星圖分析近期校園動態！最近 30 天內共有 ${collegeItems.length} 則與大學營隊、升學工作坊及競賽相關的訊息。特別推薦您關注：「${pick ? pick.title : '近期多元選修與大學營隊活動'}」，很適合師生提早規劃報名！`;
      actions = [
        {
          label: '🎓 開啟推薦活動公告詳情',
          onClick: () => {
            this.closeCharacterDialog();
            if (pick) this._focusNewsItemIn3D(pick, -1, true);
          }
        },
        {
          label: '📈 飛往 30 日發佈趨勢儀表板',
          onClick: () => {
            this.closeCharacterDialog();
            this._handleQuickJump('dash:trend');
          }
        }
      ];
    } else {
      // 助理機器人嗶波 B1-BO
      avatarIcon = '🤖';
      const randomItem = honorItems[0] || this.allItems[Math.floor(Math.random() * Math.max(1, this.allItems.length))];
      speech = `嗶波嗶波～！我是巡邏機器人 B1-BO！高空星鏈光環上的 ${this.allItems.length} 顆發光晶體每一顆都代表一則真實公告喔！${honorItems.length > 0 ? `另外近 30 天榮譽榜共有 ${honorItems.length} 則捷報！` : ''}要不要讓我隨機帶你飛去看一則精選消息？`;
      actions = [
        {
          label: '✨ 帶我飛去看精選消息',
          onClick: () => {
            this.closeCharacterDialog();
            if (randomItem) this._focusNewsItemIn3D(randomItem, -1, true);
          }
        },
        {
          label: '🔄 切換下一批 24 座全息艙',
          onClick: () => {
            this.switchBatch(1);
          }
        },
        {
          label: '🚄 讓磁浮列車渦輪加速',
          onClick: () => {
            this.world.triggerMaglevBoost();
            soundEngine.playMechAction('servo');
            this._showToast('🚄 嗶波已發送磁浮軌道全速推進訊號！');
          }
        }
      ];
    }

    this.dom.charAvatarBadge.textContent = avatarIcon;
    this.dom.charName.textContent = charObj.name;
    this.dom.charRole.textContent = charObj.roleTag;
    this.dom.charSpeech.textContent = speech;

    this.dom.charActions.innerHTML = '';
    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'char-action-btn';
      btn.textContent = act.label;
      btn.addEventListener('click', act.onClick);
      this.dom.charActions.appendChild(btn);
    });

    this.dom.charDialog.classList.add('is-visible');
  }

  closeCharacterDialog() {
    this.dom.charDialog.classList.remove('is-visible');
  }

  /**
   * GSAP 平滑 3D 鏡頭導覽飛行
   */
  flyTo(targetCamPos, targetLookAt, duration = 1.25, onComplete = null) {
    const gsap = window.gsap;
    if (!gsap) {
      this.world.camera.position.copy(targetCamPos);
      this.controls.target.copy(targetLookAt);
      if (onComplete) onComplete();
      return;
    }

    if (this.activeTween) {
      this.activeTween.kill();
    }

    const tl = gsap.timeline({
      onComplete: () => {
        this.activeTween = null;
        if (onComplete) onComplete();
      }
    });

    tl.to(
      this.world.camera.position,
      {
        x: targetCamPos.x,
        y: targetCamPos.y,
        z: targetCamPos.z,
        duration,
        ease: 'power3.inOut'
      },
      0
    );

    tl.to(
      this.controls.target,
      {
        x: targetLookAt.x,
        y: targetLookAt.y,
        z: targetLookAt.z,
        duration,
        ease: 'power3.inOut'
      },
      0
    );

    this.activeTween = tl;
  }

  /**
   * 自動巡航導覽（Auto Tour）：組裝精選站點並自動流暢運鏡解說
   */
  startAutoTour() {
    if (!this.dataset) return;
    this.closeNewsModal();
    this.closeCharacterDialog();

    this.tourStops = this._buildAutoTourStops();
    this.tourIndex = 0;
    this.isAutoTour = true;

    this.dom.btnAutoTour.classList.add('is-active');
    this.dom.btnAutoTour.querySelector('.btn-label').textContent = '停止導覽';
    this.dom.tourBanner.classList.add('is-visible');

    soundEngine.playConfirm();
    this._runCurrentTourStop();
  }

  stopAutoTour(byManualControl = false) {
    this.isAutoTour = false;
    if (this.tourTimer) {
      clearTimeout(this.tourTimer);
      this.tourTimer = null;
    }
    if (this.activeTween && byManualControl) {
      this.activeTween.kill();
      this.activeTween = null;
    }

    this.dom.btnAutoTour.classList.remove('is-active');
    this.dom.btnAutoTour.querySelector('.btn-label').textContent = '自動導覽';
    this.dom.tourBanner.classList.remove('is-visible');

    if (byManualControl) {
      this._showToast('🖐️ 已偵測到手動操作，切換為自由探索模式');
    }
  }

  _stepAutoTour(delta) {
    if (!this.isAutoTour || !this.tourStops.length) return;
    if (this.tourTimer) clearTimeout(this.tourTimer);
    this.tourIndex = (this.tourIndex + delta + this.tourStops.length) % this.tourStops.length;
    this._runCurrentTourStop();
  }

  _buildAutoTourStops() {
    const stops = [];
    const stats = this.dataset.stats || {};

    // 站點 1：指揮官簡報
    stops.push({
      title: '觀測站總指揮官・艾莉絲簡報',
      desc: `已同步近 30 天共 ${stats.total_count} 則最新消息、累計 ${(stats.total_clicks || 0).toLocaleString()} 次點閱。`,
      getDynamicTargets: () => {
        const t = this.world.getCharacterFocusTargets('commander');
        this.world.triggerCharacterGreeting('commander', t.focusPos);
        return t;
      },
      dwell: 5200
    });

    // 站點 2：30 日趨勢 3D 儀表板
    if (this.world.dashboards.trend) {
      stops.push({
        title: '3D 空間儀表板：近 30 日發佈趨勢波形',
        desc: '即時呈現過去 30 天每日校園公告發佈數量曲線與單日峰值指標。',
        focusPos: this.world.dashboards.trend.focusPos,
        targetPos: this.world.dashboards.trend.targetPos,
        dwell: 5200
      });
    }

    // 站點 3~6：當前批次前 4 則重點／高點閱全息消息終端逐一巡禮
    const batchStart = this.currentBatchIndex * TERMINAL_COUNT;
    const batchSlice = this.filteredItems.slice(batchStart, batchStart + TERMINAL_COUNT);
    const featuredIndices = [];
    batchSlice.forEach((it, idx) => {
      if (featuredIndices.length < 4 && (it.is_pinned || it.clicks >= 20 || idx < 4)) {
        featuredIndices.push(idx);
      }
    });

    featuredIndices.forEach((slotIdx, order) => {
      const term = this.world.terminals[slotIdx];
      const item = term?.item;
      if (term && item) {
        stops.push({
          title: `焦點公告巡禮 (${order + 1}/${featuredIndices.length})：${item.unit}`,
          desc: `[${item.date}] ${item.title}（點閱：${item.clicks}）`,
          focusPos: term.screenMesh.userData.focusPos,
          targetPos: term.screenMesh.userData.targetPos,
          item,
          dwell: 5800
        });
      }
    });

    // 站點 7：處室發佈能量 3D 儀表板
    if (this.world.dashboards.units) {
      stops.push({
        title: '3D 空間儀表板：各處室單位發佈能量矩陣',
        desc: `涵蓋全校 ${stats.unit_count} 個活躍發佈單位之公告佔比環狀圖與排行。`,
        focusPos: this.world.dashboards.units.focusPos,
        targetPos: this.world.dashboards.units.targetPos,
        dwell: 5200
      });
    }

    // 站點 8：中央主投影幕與雙機械臂核心區
    stops.push({
      title: '中央全息主投影巨幕與量子陀螺儀核心',
      desc: '雙關節機械手臂、磁浮資料列車與自主探照無人機全天候協同運作。',
      focusPos: new THREE.Vector3(0, 7.6, 12.5),
      targetPos: new THREE.Vector3(0, 5.2, -2.5),
      dwell: 5400
    });

    // 站點 9：熱門點閱排行榜 3D 儀表板
    if (this.world.dashboards.hot) {
      stops.push({
        title: '3D 空間儀表板：熱門點閱 TOP 6 排行榜',
        desc: '快速掌握全校師生最關注的高點閱考程、專車、選修與活動資訊。',
        focusPos: this.world.dashboards.hot.focusPos,
        targetPos: this.world.dashboards.hot.targetPos,
        dwell: 5200
      });
    }

    // 站點 10：助理機器人嗶波互動與全景巡禮
    stops.push({
      title: '智慧巡邏機器人・嗶波 B1-BO',
      desc: '高空星鏈光環承載全部近 30 天資料晶體，隨時點擊任一目標即可深入探索。',
      getDynamicTargets: () => {
        const t = this.world.getCharacterFocusTargets('droid');
        this.world.triggerCharacterGreeting('droid', t.focusPos);
        return t;
      },
      dwell: 5000
    });

    stops.push({
      title: '星際軌道全息觀測站・全景鳥瞰',
      desc: '即將開始下一輪自動巡航，您可隨時拖曳畫面切換為手動導覽。',
      focusPos: PANORAMA_POS,
      targetPos: PANORAMA_TARGET,
      dwell: 4800
    });

    return stops;
  }

  _runCurrentTourStop() {
    if (!this.isAutoTour || !this.tourStops.length) return;
    const stop = this.tourStops[this.tourIndex];

    this.dom.tourStepBadge.textContent = `導覽站點 ${this.tourIndex + 1} / ${this.tourStops.length}`;
    this.dom.tourTitle.textContent = stop.title;
    this.dom.tourDesc.textContent = stop.desc;
    this.dom.btnTourOpenNews.hidden = !stop.item;

    if (stop.item) {
      this.selectedItem = stop.item;
      this.world.highlightSelectedItem(stop.item);
    }

    const targets = stop.getDynamicTargets
      ? stop.getDynamicTargets()
      : { focusPos: stop.focusPos, targetPos: stop.targetPos };

    soundEngine.playFly();
    this.flyTo(targets.focusPos, targets.targetPos, 1.45, () => {
      if (!this.isAutoTour) return;
      this.tourTimer = setTimeout(() => {
        if (!this.isAutoTour) return;
        this.tourIndex = (this.tourIndex + 1) % this.tourStops.length;
        this._runCurrentTourStop();
      }, stop.dwell || 5200);
    });
  }

  /**
   * 開啟公告詳細內文與附件下載視窗
   */
  openNewsModal(item) {
    if (!item) return;
    const style = getCategoryStyle(item.category, item.is_pinned);

    this.dom.modalCategory.textContent = item.is_pinned ? `★ 置頂・${item.category}` : item.category;
    this.dom.modalCategory.style.backgroundColor = `rgba(${style.rgb}, 0.2)`;
    this.dom.modalCategory.style.color = style.hex;
    this.dom.modalCategory.style.borderColor = style.hex;

    this.dom.modalDate.textContent = item.published_at || item.date;
    this.dom.modalTitle.textContent = item.title;
    this.dom.modalUnit.textContent = item.unit;
    this.dom.modalPublisher.textContent = item.publisher || item.unit;
    this.dom.modalClicks.textContent = `${item.clicks} 次`;
    this.dom.modalOriginLink.href = item.url || item.official_detail_url;

    // 安全渲染公告內文
    if (item.content_html && item.content_html.trim()) {
      this.dom.modalBody.innerHTML = item.content_html;
      // 確保內文所有超連結皆另開新分頁且安全
      this.dom.modalBody.querySelectorAll('a').forEach((a) => {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      });
    } else if (item.content_text && item.content_text.trim()) {
      this.dom.modalBody.innerHTML = item.content_text
        .split('\n')
        .map((ln) => `<p>${this._escapeHTML(ln)}</p>`)
        .join('');
    } else {
      this.dom.modalBody.innerHTML = `<p>${this._escapeHTML(item.summary || '請點擊下方按鈕開啟楊梅高中原始公告檢視完整內容。')}</p>`;
    }

    // 渲染附件下載清單
    const attachments = item.attachments || [];
    if (attachments.length > 0) {
      this.dom.modalAttachmentsWrap.hidden = false;
      this.dom.modalAttachmentsList.innerHTML = attachments
        .map((att) => {
          const sizeStr = att.size_bytes > 0 ? ` (${(att.size_bytes / 1024).toFixed(1)} KB)` : '';
          return `
            <li>
              <a href="${this._escapeHTML(att.url)}" target="_blank" rel="noopener noreferrer" class="attach-download-link">
                <span class="attach-icon">📄</span>
                <span class="attach-name">${this._escapeHTML(att.name)}${sizeStr}</span>
                <span class="attach-action">下載 / 檢視 ↗</span>
              </a>
            </li>
          `;
        })
        .join('');
    } else {
      this.dom.modalAttachmentsWrap.hidden = true;
      this.dom.modalAttachmentsList.innerHTML = '';
    }

    this.dom.newsModal.classList.add('is-open');
  }

  closeNewsModal() {
    this.dom.newsModal.classList.remove('is-open');
  }

  _showToast(message) {
    this.dom.toast.textContent = message;
    this.dom.toast.classList.add('is-visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.dom.toast.classList.remove('is-visible');
    }, 3200);
  }

  _escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.ymhsHoloApp = new AppController();
});
