/**
 * Three.js 星際軌道全息觀測甲板（Orbital Holo-Deck）3D 場景建構器
 * 特點：無任何建築物牆體，完全開放式懸浮星際觀測平台；
 * 內含可運轉之量子核心、雙關節機械手臂、巡航探照無人機、磁浮資料列車、通訊碟型天線、
 * 4 座大型 3D 空間數據儀表台、中央主全息巨幕、24 座可升降全息消息終端、全量星鏈資料晶體環，
 * 以及 4 位可互動之多關節人物與助理機器人角色。
 */

import * as THREE from 'three';
import {
  CATEGORY_COLORS,
  getCategoryStyle,
  createDeckFloorTexture,
  createNameplateTexture,
  createTerminalScreenCanvas,
  updateTerminalScreenTexture,
  createMainHoloCanvas,
  updateMainHoloTexture,
  createTrendDashboardTexture,
  createUnitsDashboardTexture,
  createHotDashboardTexture,
  createSystemDashboardCanvas,
  updateSystemDashboardTexture
} from './textures.js';

export const TERMINAL_COUNT = 24;

export class HoloWorld {
  constructor(container) {
    this.container = container;
    this.interactables = []; // 所有支援 Raycaster 拾取的 3D 互動目標
    this.terminals = [];     // 24 座主力全息消息終端
    this.dashboards = {};    // 4 座大型 3D 統計儀表台
    this.characters = {};    // 4 位可互動人物與機器人
    this.roboticArms = [];   // 2 具雙關節機械手臂
    this.drones = [];        // 3 架巡航無人機
    this.maglevPods = [];    // 6 輛磁浮資料列車
    this.antennas = [];      // 2 座深空通訊天線
    this.crystalNodes = [];  // 全量 30 天消息星鏈晶體

    this.coreOverclock = false;
    this.maglevBoost = 1.0;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastSysDashUpdate = 0;
    this.dataset = null;

    this._initScene();
    this._initLights();
    this._buildSpaceEnvironment();
    this._buildOrbitalDeck();
    this._buildQuantumCore();
    this._buildMainHoloProjector();
    this._buildRoboticArms();
    this._buildMaglevSystem();
    this._buildDishAntennas();
    this._buildDrones();
    this._buildNewsTerminals();
    this._buildCharacters();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030712);
    this.scene.fog = new THREE.FogExp2(0x040b1a, 0.0042);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 600);
    this.camera.position.set(0, 22, 42);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.9);
    this.scene.add(hemi);

    // 主恆星斜射光源（產生立體陰影）
    this.sunLight = new THREE.DirectionalLight(0xe0f2fe, 1.85);
    this.sunLight.position.set(28, 42, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 120;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // 側向紫青星雲補光
    const rimLight = new THREE.DirectionalLight(0xa855f7, 0.75);
    rimLight.position.set(-32, 18, -26);
    this.scene.add(rimLight);

    // 中央核心能量點光源
    this.coreLight = new THREE.PointLight(0x22d3ee, 3.2, 32, 1.4);
    this.coreLight.position.set(0, 3.6, 0);
    this.scene.add(this.coreLight);
  }

  /**
   * 建立深空星海、氣態巨行星、行星光環與懸浮星塵（無任何建築背景）
   */
  _buildSpaceEnvironment() {
    this.spaceGroup = new THREE.Group();
    this.scene.add(this.spaceGroup);

    // 2600 顆多彩恆星粒子
    const starCount = 2600;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xbae6fd),
      new THREE.Color(0xfde68a),
      new THREE.Color(0xd8b4fe)
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 110 + Math.random() * 240;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.85,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.spaceGroup.add(this.starField);

    // 遠方壯麗氣態巨行星與雙層行星環
    this.planetGroup = new THREE.Group();
    this.planetGroup.position.set(-58, 26, -115);
    this.planetGroup.rotation.z = 0.28;
    this.planetGroup.rotation.x = 0.18;

    const planetCanvas = document.createElement('canvas');
    planetCanvas.width = 512;
    planetCanvas.height = 256;
    const pctx = planetCanvas.getContext('2d');
    const pgrad = pctx.createLinearGradient(0, 0, 0, 256);
    pgrad.addColorStop(0, '#0f172a');
    pgrad.addColorStop(0.22, '#1e3a8a');
    pgrad.addColorStop(0.42, '#0ea5e9');
    pgrad.addColorStop(0.55, '#312e81');
    pgrad.addColorStop(0.75, '#6366f1');
    pgrad.addColorStop(1, '#090d1a');
    pctx.fillStyle = pgrad;
    pctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 6) {
      pctx.fillStyle = `rgba(255,255,255,${(Math.sin(y * 0.25) + 1) * 0.04})`;
      pctx.fillRect(0, y, 512, 2);
    }
    const planetTex = new THREE.CanvasTexture(planetCanvas);
    planetTex.colorSpace = THREE.SRGBColorSpace;

    this.planetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(22, 48, 32),
      new THREE.MeshStandardMaterial({
        map: planetTex,
        roughness: 0.7,
        metalness: 0.1,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.25
      })
    );
    this.planetGroup.add(this.planetMesh);

    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(27, 38, 80),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.32
      })
    );
    ring1.rotation.x = Math.PI / 2;
    this.planetGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(40, 46, 80),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.2
      })
    );
    ring2.rotation.x = Math.PI / 2;
    this.planetGroup.add(ring2);

    // 伴隨小衛星
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    this.moonMesh.position.set(52, 6, 12);
    this.planetGroup.add(this.moonMesh);

    this.spaceGroup.add(this.planetGroup);
  }

  /**
   * 建立開放式多層圓形星際觀測甲板（無牆壁無建築物）
   */
  _buildOrbitalDeck() {
    this.deckGroup = new THREE.Group();
    this.scene.add(this.deckGroup);

    const floorTex = createDeckFloorTexture();

    // 主圓形合金甲板 (半徑 28)
    const mainDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 26.5, 0.9, 72),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.42,
        metalness: 0.65
      })
    );
    mainDeck.position.y = -0.45;
    mainDeck.receiveShadow = true;
    this.deckGroup.add(mainDeck);

    // 外環裝甲斜邊與反重力推進底座
    const underHull = new THREE.Mesh(
      new THREE.CylinderGeometry(25.5, 14, 3.6, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.5,
        metalness: 0.8
      })
    );
    underHull.position.y = -2.6;
    this.deckGroup.add(underHull);

    // 底部反重力核心推進光環
    const thrusterGlow = new THREE.Mesh(
      new THREE.TorusGeometry(13.5, 0.32, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    thrusterGlow.rotation.x = Math.PI / 2;
    thrusterGlow.position.y = -4.3;
    this.deckGroup.add(thrusterGlow);

    // 中央指揮高台環 (半徑 6.8)
    const centerPlatform = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.4, 0.36, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.75
      })
    );
    centerPlatform.position.y = 0.18;
    centerPlatform.receiveShadow = true;
    this.deckGroup.add(centerPlatform);

    // 發光導引環線
    [6.9, 13.5, 20.5, 27.6].forEach((radius, idx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, idx === 3 ? 0.12 : 0.06, 12, 96),
        new THREE.MeshBasicMaterial({
          color: idx % 2 === 0 ? 0x22d3ee : 0x818cf8
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = idx === 0 ? 0.37 : 0.03;
      this.deckGroup.add(ring);
    });

    // 外緣低矮開放式光束護欄柱（24 根短科技樁，不遮擋開放視野）
    const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.05, 12);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const capGeo = new THREE.SphereGeometry(0.15, 12, 12);
    const capMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const px = Math.cos(angle) * 27.5;
      const pz = Math.sin(angle) * 27.5;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 0.52, pz);
      post.castShadow = true;
      this.deckGroup.add(post);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(px, 1.08, pz);
      this.deckGroup.add(cap);
    }

    // 指揮官前方的弧形全息操作主控桌（精緻物件）
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(0, 0.36, 4.6);
    const deskBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.85, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 })
    );
    deskBase.position.y = 0.42;
    deskBase.castShadow = true;
    consoleGroup.add(deskBase);

    const deskPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 0.75),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      })
    );
    deskPanel.position.set(0, 0.92, 0);
    deskPanel.rotation.x = -Math.PI / 3;
    consoleGroup.add(deskPanel);
    this.deckGroup.add(consoleGroup);
  }

  /**
   * 中央三軸反向旋轉量子陀螺儀能量核心（可點擊切換超頻狀態！）
   */
  _buildQuantumCore() {
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.set(0, 0.36, 0);
    this.scene.add(this.coreGroup);

    // 能量井底座
    const wellBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.1, 0.45, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
    );
    wellBase.position.y = 0.22;
    this.coreGroup.add(wellBase);

    // 底部旋轉渦輪散熱扇葉
    this.coreTurbine = new THREE.Group();
    this.coreTurbine.position.y = 0.48;
    const bladeGeo = new THREE.BoxGeometry(2.1, 0.06, 0.28);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      metalness: 0.7,
      roughness: 0.3
    });
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.rotation.y = (i / 6) * Math.PI;
      this.coreTurbine.add(blade);
    }
    this.coreGroup.add(this.coreTurbine);

    // 三層陀螺儀金屬環
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2
    });
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2
    });

    this.gimbalOuter = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.09, 16, 64), ringMat1);
    this.gimbalOuter.position.y = 3.2;
    this.coreGroup.add(this.gimbalOuter);

    this.gimbalMid = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 16, 64), ringMat2);
    this.gimbalMid.position.y = 3.2;
    this.coreGroup.add(this.gimbalMid);

    this.gimbalInner = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.07, 16, 48), ringMat1);
    this.gimbalInner.position.y = 3.2;
    this.coreGroup.add(this.gimbalInner);

    // 中央八面體量子晶體
    this.coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.88, 0),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.3
      })
    );
    this.coreCrystal.position.y = 3.2;
    this.coreGroup.add(this.coreCrystal);

    // 超頻衝擊波光環（點擊核心時擴散）
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.65, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      })
    );
    this.shockwaveRing.rotation.x = Math.PI / 2;
    this.shockwaveRing.position.y = 0.6;
    this.coreGroup.add(this.shockwaveRing);

    // 註冊互動點擊區域
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.5, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.y = 3.2;
    hitSphere.userData = {
      interactType: 'core',
      label: '量子陀螺儀能量核心（點擊切換超頻掃描）',
      focusPos: new THREE.Vector3(0, 5.5, 10.5),
      targetPos: new THREE.Vector3(0, 3.0, 0)
    };
    this.coreGroup.add(hitSphere);
    this.interactables.push(hitSphere);
  }

  /**
   * 中央上方懸浮巨型主全息投影幕（即時投影當前選取公告）
   */
  _buildMainHoloProjector() {
    this.mainHoloGroup = new THREE.Group();
    this.mainHoloGroup.position.set(0, 8.2, -5.2);
    this.scene.add(this.mainHoloGroup);

    this.mainHoloCanvasObj = createMainHoloCanvas();
    updateMainHoloTexture(this.mainHoloCanvasObj, null, null);

    this.mainHoloMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 5.8),
      new THREE.MeshBasicMaterial({
        map: this.mainHoloCanvasObj.texture,
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    this.mainHoloMesh.userData = {
      interactType: 'mainScreen',
      label: '中央主全息投影幕（點擊閱讀完整公告詳情）',
      focusPos: new THREE.Vector3(0, 8.4, 5.8),
      targetPos: new THREE.Vector3(0, 8.0, -5.2)
    };
    this.mainHoloGroup.add(this.mainHoloMesh);
    this.interactables.push(this.mainHoloMesh);

    // 背板微光邊框支撐條
    const frameBar = new THREE.Mesh(
      new THREE.BoxGeometry(11.9, 0.16, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    frameBar.position.y = 3.0;
    this.mainHoloGroup.add(frameBar);
  }

  /**
   * 建置 2 具雙關節精密工業機械手臂（持續運作並支援點擊互動）
   */
  _buildRoboticArms() {
    const configs = [
      { x: -4.8, z: -1.6, phase: 0, name: '左舷全息校準機械臂 ALPHA' },
      { x: 4.8, z: -1.6, phase: Math.PI, name: '右舷資料封裝機械臂 BETA' }
    ];

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.65,
      roughness: 0.3
    });

    configs.forEach((cfg, idx) => {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0.36, cfg.z);
      this.scene.add(root);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.45, 24), metalMat);
      base.position.y = 0.22;
      base.castShadow = true;
      root.add(base);

      // 旋轉轉盤
      const turret = new THREE.Group();
      turret.position.y = 0.45;
      root.add(turret);

      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.72), accentMat);
      shoulder.position.y = 0.28;
      turret.add(shoulder);

      // 主臂關節
      const lowerPivot = new THREE.Group();
      lowerPivot.position.y = 0.52;
      turret.add(lowerPivot);

      const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 0.36), metalMat);
      lowerArm.position.y = 1.05;
      lowerArm.castShadow = true;
      lowerPivot.add(lowerArm);

      // 肘關節
      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = 2.1;
      lowerPivot.add(elbowPivot);

      const elbowJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.46, 16), accentMat);
      elbowJoint.rotation.z = Math.PI / 2;
      elbowPivot.add(elbowJoint);

      const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.75, 0.26), metalMat);
      foreArm.position.y = 0.88;
      foreArm.castShadow = true;
      elbowPivot.add(foreArm);

      // 腕部雷射掃描夾爪與雷射光束
      const wrist = new THREE.Group();
      wrist.position.y = 1.78;
      elbowPivot.add(wrist);

      const emitter = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.42, 16),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      );
      emitter.rotation.x = Math.PI;
      wrist.add(emitter);

      const laserBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.18, 2.4, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide
        })
      );
      laserBeam.position.y = 1.25;
      wrist.add(laserBeam);

      // 點擊碰撞盒
      const hitBox = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 3.8, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 1.9;
      hitBox.userData = {
        interactType: 'robotArm',
        armIndex: idx,
        label: `${cfg.name}（點擊觸發精密校準掃描）`,
        focusPos: new THREE.Vector3(cfg.x * 1.6, 4.2, cfg.z + 6.5),
        targetPos: new THREE.Vector3(cfg.x, 2.0, cfg.z)
      };
      root.add(hitBox);
      this.interactables.push(hitBox);

      this.roboticArms.push({
        root,
        turret,
        lowerPivot,
        elbowPivot,
        laserBeam,
        phase: cfg.phase,
        overrideTimer: 0
      });
    });
  }

  /**
   * 雙軌磁浮資料膠囊列車環（6 輛流線型資料艙沿甲板磁浮軌道正反向高速穿梭）
   */
  _buildMaglevSystem() {
    const trackConfigs = [
      { radius: 9.6, speed: 0.55, color: 0x22d3ee, count: 3 },
      { radius: 17.2, speed: -0.36, color: 0xa855f7, count: 3 }
    ];

    trackConfigs.forEach((tCfg, tIdx) => {
      // 軌道發光導軌
      const rail = new THREE.Mesh(
        new THREE.TorusGeometry(tCfg.radius, 0.08, 10, 96),
        new THREE.MeshBasicMaterial({ color: tCfg.color, transparent: true, opacity: 0.65 })
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.y = 0.06;
      this.scene.add(rail);

      for (let i = 0; i < tCfg.count; i++) {
        const podGroup = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.24, 0.85, 8, 16),
          new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            metalness: 0.8,
            roughness: 0.2,
            emissive: tCfg.color,
            emissiveIntensity: 0.35
          })
        );
        body.rotation.z = Math.PI / 2;
        podGroup.add(body);

        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.16, 0.34),
          new THREE.MeshBasicMaterial({ color: tCfg.color })
        );
        canopy.position.y = 0.18;
        podGroup.add(canopy);

        podGroup.userData = {
          interactType: 'maglev',
          label: '磁浮資料同步列車（點擊啟動渦輪加速）'
        };
        body.userData = podGroup.userData;
        this.interactables.push(body);

        this.scene.add(podGroup);
        this.maglevPods.push({
          group: podGroup,
          radius: tCfg.radius,
          angle: (i / tCfg.count) * Math.PI * 2 + tIdx * 0.7,
          speed: tCfg.speed
        });
      }
    });
  }

  /**
   * 東西兩側外懸臂深空同步通訊碟型天線陣列
   */
  _buildDishAntennas() {
    [-27.2, 27.2].forEach((xPos, idx) => {
      const group = new THREE.Group();
      group.position.set(xPos, 0.2, 0);
      this.scene.add(group);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.48, 2.6, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
      );
      mast.position.y = 1.3;
      group.add(mast);

      const yawGroup = new THREE.Group();
      yawGroup.position.y = 2.7;
      group.add(yawGroup);

      const dishPivot = new THREE.Group();
      dishPivot.rotation.x = -0.55;
      yawGroup.add(dishPivot);

      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(1.65, 28, 16, 0, Math.PI * 2, 0, 0.85),
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.7,
          roughness: 0.25,
          side: THREE.DoubleSide
        })
      );
      dish.rotation.x = Math.PI;
      dish.position.y = 0.9;
      dishPivot.add(dish);

      const feedHorn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.14, 1.25, 12),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      feedHorn.position.y = 1.1;
      dishPivot.add(feedHorn);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      beacon.position.y = 1.78;
      dishPivot.add(beacon);

      this.antennas.push({ yawGroup, dishPivot, beacon, phase: idx * Math.PI });
    });
  }

  /**
   * 3 架四旋翼自主巡邏探照無人機（附真實聚光燈與點擊空中特技翻滾）
   */
  _buildDrones() {
    const droneConfigs = [
      { radius: 15.5, height: 6.4, speed: 0.32, phase: 0, color: 0x22d3ee, name: '巡航觀測無人機 FALCON-1' },
      { radius: 22.0, height: 7.6, speed: -0.24, phase: 2.1, color: 0xa855f7, name: '星鏈中繼無人機 FALCON-2' },
      { radius: 18.8, height: 5.8, speed: 0.28, phase: 4.2, color: 0xfacc15, name: '資料巡檢無人機 FALCON-3' }
    ];

    droneConfigs.forEach((cfg, idx) => {
      const droneRoot = new THREE.Group();
      this.scene.add(droneRoot);

      const bodyGroup = new THREE.Group();
      droneRoot.add(bodyGroup);

      const hull = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
      );
      hull.scale.set(1.3, 0.55, 1.0);
      bodyGroup.add(hull);

      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 12),
        new THREE.MeshBasicMaterial({ color: cfg.color })
      );
      eye.position.set(0.52, 0, 0);
      bodyGroup.add(eye);

      // 四旋翼支架與螺旋槳
      const rotors = [];
      [
        [0.58, 0.58],
        [0.58, -0.58],
        [-0.58, 0.58],
        [-0.58, -0.58]
      ].forEach(([rx, rz]) => {
        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 0.82, 8),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 })
        );
        arm.position.set(rx * 0.5, 0.05, rz * 0.5);
        arm.rotation.z = Math.PI / 2;
        arm.rotation.y = Math.atan2(rz, rx);
        bodyGroup.add(arm);

        const guard = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.025, 8, 24),
          new THREE.MeshBasicMaterial({ color: cfg.color })
        );
        guard.rotation.x = Math.PI / 2;
        guard.position.set(rx, 0.12, rz);
        bodyGroup.add(guard);

        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.015, 0.06),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
        );
        blade.position.set(rx, 0.13, rz);
        bodyGroup.add(blade);
        rotors.push(blade);
      });

      // 探照光束視覺錐
      const beamCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.6, 5.2, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: 0.09,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beamCone.position.y = -2.65;
      bodyGroup.add(beamCone);

      // 點擊互動碰撞球
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 12, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData = {
        interactType: 'drone',
        droneIndex: idx,
        label: `${cfg.name}（點擊執行空中特技翻滾）`
      };
      bodyGroup.add(hitMesh);
      this.interactables.push(hitMesh);

      this.drones.push({
        root: droneRoot,
        bodyGroup,
        rotors,
        radius: cfg.radius,
        baseHeight: cfg.height,
        speed: cfg.speed,
        angle: cfg.phase,
        rollAnim: 0
      });
    });
  }

  /**
   * 建置雙層環形 24 座高解析度全息消息終端機
   */
  _buildNewsTerminals() {
    // 內環 10 座 (半徑 12.2) + 外環 14 座 (半徑 20.8) 交錯排列
    const layout = [];
    for (let i = 0; i < 10; i++) {
      // 避開正前方入口走道與正後方主螢幕投影視線微調角度
      const angle = (i / 10) * Math.PI * 2 + 0.31;
      layout.push({ radius: 12.2, angle, ring: 'inner' });
    }
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + 0.12;
      layout.push({ radius: 20.8, angle, ring: 'outer' });
    }

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.82,
      roughness: 0.28
    });

    layout.forEach((slot, idx) => {
      const x = Math.cos(slot.angle) * slot.radius;
      const z = Math.sin(slot.angle) * slot.radius;

      const group = new THREE.Group();
      group.position.set(x, 0, z);
      // 讓螢幕面向圓心偏外側最佳觀賞角度（面向圓心讓站在平台中央或鳥瞰皆一目了然）
      group.lookAt(0, 0, 0);
      this.scene.add(group);

      // 八角金屬基座
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.26, 8), pedestalMat);
      base.position.y = 0.13;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      // 地面全息投影光環
      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.98, 1.16, 32),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65
        })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.03;
      group.add(floorRing);

      // 液壓升降支撐柱
      const riserGroup = new THREE.Group();
      group.add(riserGroup);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 12), pedestalMat);
      pillar.position.y = 0.88;
      pillar.castShadow = true;
      riserGroup.add(pillar);

      // 全息螢幕本體
      const screenCanvasObj = createTerminalScreenCanvas();
      const screenW = slot.ring === 'inner' ? 3.1 : 3.4;
      const screenH = screenW * (480 / 768);

      const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(screenW, screenH),
        new THREE.MeshBasicMaterial({
          map: screenCanvasObj.texture,
          transparent: true,
          side: THREE.DoubleSide
        })
      );
      const baseScreenY = slot.ring === 'inner' ? 2.15 : 2.45;
      screenMesh.position.set(0, baseScreenY, 0.08);
      screenMesh.rotation.x = -0.12;
      riserGroup.add(screenMesh);

      // 螢幕金屬背框
      const backFrame = new THREE.Mesh(
        new THREE.BoxGeometry(screenW + 0.14, screenH + 0.14, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.85,
          roughness: 0.25
        })
      );
      backFrame.position.set(0, baseScreenY, 0.02);
      backFrame.rotation.x = -0.12;
      backFrame.castShadow = true;
      riserGroup.add(backFrame);

      // 置頂公告專屬懸浮金色星徽（僅置頂時顯示）
      const pinStar = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      pinStar.position.set(0, baseScreenY + screenH / 2 + 0.36, 0.08);
      pinStar.visible = false;
      riserGroup.add(pinStar);

      // 計算攝影機飛近此終端機時的最佳對焦位置（位於螢幕正前方 5.2 單位並微幅抬高）
      const inwardDir = new THREE.Vector3(-x, 0, -z).normalize();
      const camPos = new THREE.Vector3(x, baseScreenY + 0.9, z).addScaledVector(inwardDir, 5.4);
      const lookPos = new THREE.Vector3(x, baseScreenY, z);

      screenMesh.userData = {
        interactType: 'terminal',
        slotIndex: idx,
        item: null,
        label: `全息公告資訊艙 #${idx + 1}`,
        focusPos: camPos,
        targetPos: lookPos
      };
      this.interactables.push(screenMesh);

      this.terminals.push({
        slotIndex: idx,
        group,
        riserGroup,
        screenMesh,
        floorRing,
        pinStar,
        screenCanvasObj,
        baseScreenY,
        item: null
      });
    });
  }

  /**
   * 建置 4 座大型 3D 空間數據統計儀表台（根據載入的真實統計數據生成紋理）
   */
  buildSpatialDashboards(dataset) {
    this.dataset = dataset;
    const stats = dataset.stats;

    // 若已存在則更新或重建
    if (this.dashboardGroup) {
      this.scene.remove(this.dashboardGroup);
    }
    this.dashboardGroup = new THREE.Group();
    this.scene.add(this.dashboardGroup);

    this.sysDashCanvasObj = createSystemDashboardCanvas(dataset);

    const specs = [
      {
        key: 'trend',
        title: '30 日公告發佈趨勢觀測儀',
        texture: createTrendDashboardTexture(stats),
        pos: new THREE.Vector3(-15.5, 0, -14.5),
        accent: 0x22d3ee
      },
      {
        key: 'units',
        title: '各處室單位發佈能量矩陣',
        texture: createUnitsDashboardTexture(stats),
        pos: new THREE.Vector3(15.5, 0, -14.5),
        accent: 0xa855f7
      },
      {
        key: 'hot',
        title: '熱門點閱焦點公告排行榜',
        texture: createHotDashboardTexture(stats),
        pos: new THREE.Vector3(-16.2, 0, 14.0),
        accent: 0xf59e0b
      },
      {
        key: 'system',
        title: '系統自動同步與類別頻譜監控台',
        texture: this.sysDashCanvasObj.texture,
        pos: new THREE.Vector3(16.2, 0, 14.0),
        accent: 0x34d399
      }
    ];

    specs.forEach((sp) => {
      const holder = new THREE.Group();
      holder.position.copy(sp.pos);
      holder.lookAt(0, 0, 0);
      this.dashboardGroup.add(holder);

      // 重型科技基座
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.42, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
      );
      base.position.y = 0.21;
      base.castShadow = true;
      holder.add(base);

      // 兩側發光支柱
      [-2.65, 2.65].forEach((sx) => {
        const strut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.14, 4.2, 12),
          new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: sp.accent,
            emissiveIntensity: 0.35,
            metalness: 0.8
          })
        );
        strut.position.set(sx, 2.3, 0);
        holder.add(strut);
      });

      // 大型全息數據螢幕 (5.2 x 3.25)
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.25),
        new THREE.MeshBasicMaterial({
          map: sp.texture,
          transparent: true,
          side: THREE.DoubleSide
        })
      );
      screen.position.set(0, 2.65, 0.08);
      holder.add(screen);

      const inward = new THREE.Vector3(-sp.pos.x, 0, -sp.pos.z).normalize();
      const focusPos = sp.pos.clone().add(new THREE.Vector3(0, 3.1, 0)).addScaledVector(inward, 6.8);
      const targetPos = sp.pos.clone().add(new THREE.Vector3(0, 2.55, 0));

      screen.userData = {
        interactType: 'dashboard',
        dashKey: sp.key,
        label: `${sp.title}（點擊聚焦檢視圖表）`,
        focusPos,
        targetPos
      };
      this.interactables.push(screen);
      this.dashboards[sp.key] = { holder, screen, focusPos, targetPos, title: sp.title };
    });

    // 更新主投影幕預設資料與高空 316 顆星鏈資料晶體
    const firstItem = dataset.items && dataset.items[0] ? dataset.items[0] : null;
    updateMainHoloTexture(this.mainHoloCanvasObj, firstItem, dataset);
    this._buildConstellationRing(dataset.items || []);
  }

  /**
   * 將最近 30 天全部（316+ 則）最新消息化為高空雙螺旋星鏈資料晶體環（每一顆皆可懸停預覽與點擊開啟！）
   */
  _buildConstellationRing(items) {
    if (this.constellationGroup) {
      this.crystalNodes.forEach((m) => {
        const idx = this.interactables.indexOf(m);
        if (idx !== -1) this.interactables.splice(idx, 1);
      });
      this.scene.remove(this.constellationGroup);
    }

    this.constellationGroup = new THREE.Group();
    this.constellationGroup.position.y = 12.2;
    this.scene.add(this.constellationGroup);
    this.crystalNodes = [];

    const total = items.length;
    if (!total) return;

    const geo = new THREE.OctahedronGeometry(0.24, 0);

    items.forEach((item, idx) => {
      const t = idx / total;
      const angle = t * Math.PI * 2;
      const layerOffset = idx % 2 === 0 ? 0 : 1.35;
      const radius = 23.5 + Math.sin(t * Math.PI * 6) * 1.4 + (idx % 3) * 0.65;
      const y = layerOffset + Math.cos(t * Math.PI * 8) * 0.55;

      const cStyle = getCategoryStyle(item.category, item.is_pinned);
      const mat = new THREE.MeshStandardMaterial({
        color: cStyle.three,
        emissive: cStyle.three,
        emissiveIntensity: item.is_pinned ? 1.1 : 0.65,
        roughness: 0.2,
        metalness: 0.4
      });

      const crystal = new THREE.Mesh(geo, mat);
      crystal.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      if (item.is_pinned) {
        crystal.scale.setScalar(1.45);
      }

      crystal.userData = {
        interactType: 'crystal',
        item,
        label: `[${item.date}] ${item.title}`
      };

      this.constellationGroup.add(crystal);
      this.crystalNodes.push(crystal);
      this.interactables.push(crystal);
    });
  }

  /**
   * 建置 4 位精緻多關節可互動人物角色與球型助理機器人
   */
  _buildCharacters() {
    // 1. 指揮官 艾莉絲 (Commander Iris) - 站立於中央主控桌前
    const iris = this._createAstronautCharacter({
      suitColor: 0x1e3a8a,
      trimColor: 0x22d3ee,
      visorColor: 0x67e8f9,
      name: '指揮官 艾莉絲',
      roleTag: '觀測站總指揮官',
      accentHex: '#22d3ee'
    });
    iris.root.position.set(0, 0.36, 3.35);
    this._registerCharacter('commander', iris, new THREE.Vector3(0, 2.5, 7.6), new THREE.Vector3(0, 1.45, 3.35));

    // 2. 資料工程師 凱伊 (Engineer Kai) - 在東側處室儀表板與機械臂間自然行走巡檢
    const kai = this._createAstronautCharacter({
      suitColor: 0x334155,
      trimColor: 0xfb923c,
      visorColor: 0xfde047,
      name: '工程師 凱伊',
      roleTag: '資料鏈路與機械工程師',
      accentHex: '#fb923c'
    });
    kai.root.position.set(7.8, 0, -4.5);
    this._registerCharacter('engineer', kai, new THREE.Vector3(10.8, 2.3, -0.5), new THREE.Vector3(7.8, 1.25, -4.5));

    // 3. 領航分析官 諾瓦 (Navigator Nova) - 西側全息星圖儀旁觀測升學與活動趨勢
    const nova = this._createAstronautCharacter({
      suitColor: 0x3b0764,
      trimColor: 0xc084fc,
      visorColor: 0xf0abfc,
      name: '分析官 諾瓦',
      roleTag: '升學與活動領航分析官',
      accentHex: '#c084fc'
    });
    nova.root.position.set(-8.2, 0, -4.2);
    nova.root.rotation.y = 0.55;

    // 諾瓦面前的迷你全息星圖儀
    const astrolabe = new THREE.Group();
    astrolabe.position.set(-7.1, 1.18, -3.4);
    const astroSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.36, 1),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, wireframe: true })
    );
    astrolabe.add(astroSphere);
    this.scene.add(astrolabe);
    this.novaAstrolabe = astroSphere;

    this._registerCharacter('navigator', nova, new THREE.Vector3(-11.2, 2.3, -0.2), new THREE.Vector3(-8.0, 1.25, -4.0));

    // 4. 助理機器人 嗶波 (Droid B1-BO) - 沿內環巡邏滑行、眨眼並可跳躍互動
    const droid = this._createCompanionDroid();
    droid.root.position.set(5.6, 0, 5.6);
    this._registerCharacter('droid', droid, new THREE.Vector3(8.5, 1.9, 8.8), new THREE.Vector3(5.6, 0.85, 5.6));
  }

  _createAstronautCharacter({ suitColor, trimColor, visorColor, name, roleTag, accentHex }) {
    const root = new THREE.Group();
    this.scene.add(root);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.4, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      emissive: trimColor,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7
    });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });

    // 軀幹胸甲
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.46, 8, 16), suitMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    bodyPivot.add(torso);

    // 胸前發光核心徽章
    const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.12), trimMat);
    chestCore.position.set(0, 1.18, 0.24);
    bodyPivot.add(chestCore);

    // 背部維生推進背包
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), jointMat);
    backpack.position.set(0, 1.14, -0.24);
    backpack.castShadow = true;
    bodyPivot.add(backpack);

    // 頭部與太空頭盔面罩
    const headPivot = new THREE.Group();
    headPivot.position.y = 1.62;
    bodyPivot.add(headPivot);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 24, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.3 })
    );
    helmet.castShadow = true;
    headPivot.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 20, 16, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.22, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({
        color: visorColor,
        emissive: visorColor,
        emissiveIntensity: 0.65,
        roughness: 0.08,
        metalness: 0.9
      })
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.z = 0.05;
    headPivot.add(visor);

    // 雙肩與手臂（支援揮手與擺臂動畫）
    const createArm = (side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.36, 1.32, 0);
      bodyPivot.add(shoulderPivot);

      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), trimMat);
      shoulderPivot.add(pauldron);

      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 6, 12), suitMat);
      upperArm.position.y = -0.18;
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const forearmPivot = new THREE.Group();
      forearmPivot.position.y = -0.36;
      shoulderPivot.add(forearmPivot);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 12), suitMat);
      forearm.position.y = -0.16;
      forearmPivot.add(forearm);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), trimMat);
      glove.position.y = -0.32;
      forearmPivot.add(glove);

      return { shoulderPivot, forearmPivot };
    };

    const leftArm = createArm(-1);
    const rightArm = createArm(1);

    // 雙腿與靴子（支援邁步行走動畫）
    const createLeg = (side) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.15, 0.78, 0);
      bodyPivot.add(hipPivot);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 12), suitMat);
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 12), jointMat);
      shin.position.y = -0.52;
      hipPivot.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), trimMat);
      boot.position.set(0, -0.71, 0.04);
      boot.castShadow = true;
      hipPivot.add(boot);

      return { hipPivot };
    };

    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);

    // 頭頂懸浮 3D 名牌
    const plateTex = createNameplateTexture(name, roleTag, accentHex);
    const nameplate = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: plateTex, transparent: true, depthTest: false })
    );
    nameplate.scale.set(2.3, 0.58, 1);
    nameplate.position.set(0, 2.28, 0);
    root.add(nameplate);

    return {
      type: 'humanoid',
      name,
      roleTag,
      root,
      bodyPivot,
      headPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      nameplate,
      waveTimer: 0
    };
  }

  _createCompanionDroid() {
    const root = new THREE.Group();
    this.scene.add(root);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // 球型機身
    const sphereBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.22 })
    );
    sphereBody.position.y = 0.52;
    sphereBody.castShadow = true;
    bodyPivot.add(sphereBody);

    // 機身腰環
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.52;
    bodyPivot.add(belt);

    // 雙側發光平衡輪
    const wheels = [];
    [-0.5, 0.5].forEach((wx) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.1, 24),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.4,
          metalness: 0.8
        })
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.34, 0);
      bodyPivot.add(wheel);
      wheels.push(wheel);
    });

    // 半球磁浮頭部與發光雙眼
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.98;
    bodyPivot.add(headPivot);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.2 })
    );
    headPivot.add(dome);

    const visorBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1 })
    );
    visorBand.position.set(0, 0.1, 0.22);
    headPivot.add(visorBand);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), eyeMat);
    leftEye.position.set(-0.1, 0.1, 0.34);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), eyeMat);
    rightEye.position.set(0.1, 0.1, 0.34);
    headPivot.add(leftEye, rightEye);

    // 頂部小天線
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.02, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
    );
    antenna.position.set(0.08, 0.45, -0.05);
    headPivot.add(antenna);

    const antennaTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    antennaTip.position.set(0.08, 0.63, -0.05);
    headPivot.add(antennaTip);

    const plateTex = createNameplateTexture('機器人 嗶波 B1-BO', '智慧巡邏助理機器人', '#fde047');
    const nameplate = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: plateTex, transparent: true, depthTest: false })
    );
    nameplate.scale.set(2.3, 0.58, 1);
    nameplate.position.set(0, 1.85, 0);
    root.add(nameplate);

    return {
      type: 'droid',
      name: '機器人 嗶波 B1-BO',
      roleTag: '智慧巡邏助理機器人',
      root,
      bodyPivot,
      headPivot,
      wheels,
      leftEye,
      rightEye,
      nameplate,
      patrolAngle: Math.PI * 0.25,
      jumpTimer: 0
    };
  }

  _registerCharacter(roleId, charObj, focusPos, targetPos) {
    const hitCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 2.2, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitCylinder.position.y = 1.1;
    hitCylinder.userData = {
      interactType: 'character',
      roleId,
      label: `${charObj.name} — ${charObj.roleTag}（點擊對話互動）`,
      focusPos,
      targetPos
    };
    charObj.root.add(hitCylinder);
    charObj.hitMesh = hitCylinder;
    this.interactables.push(hitCylinder);
    this.characters[roleId] = charObj;
  }

  /**
   * 將篩選後的某一批次（最多 24 則）公告載入環形 3D 全息資訊艙，並附帶升降動畫
   */
  populateTerminals(batchItems, selectedId = null) {
    const gsap = window.gsap;

    this.terminals.forEach((term, idx) => {
      const item = batchItems[idx] || null;
      term.item = item;
      term.screenMesh.userData.item = item;
      term.screenMesh.userData.label = item
        ? `[${item.date}] ${item.title} (${item.unit})`
        : `待命資訊艙 #${idx + 1}`;

      const isSelected = Boolean(item && item.id === selectedId);
      updateTerminalScreenTexture(term.screenCanvasObj, item, idx, isSelected, false);

      if (item) {
        const style = getCategoryStyle(item.category, item.is_pinned);
        term.floorRing.material.color.setHex(isSelected ? 0xffffff : style.three);
        term.floorRing.material.opacity = isSelected ? 0.95 : 0.65;
        term.pinStar.visible = Boolean(item.is_pinned);
      } else {
        term.floorRing.material.color.setHex(0x334155);
        term.floorRing.material.opacity = 0.22;
        term.pinStar.visible = false;
      }

      // 批次更新時的機械升降微動畫
      if (gsap) {
        gsap.fromTo(
          term.riserGroup.position,
          { y: -0.45 },
          { y: 0, duration: 0.55, delay: idx * 0.015, ease: 'back.out(1.5)' }
        );
      }
    });
  }

  /**
   * 設定目前選取的公告並高亮對應 3D 終端與更新中央主全息巨幕
   */
  highlightSelectedItem(item) {
    if (this.dataset) {
      updateMainHoloTexture(this.mainHoloCanvasObj, item, this.dataset);
    }

    const gsap = window.gsap;
    this.terminals.forEach((term, idx) => {
      const isMatch = Boolean(item && term.item && term.item.id === item.id);
      updateTerminalScreenTexture(term.screenCanvasObj, term.item, idx, isMatch, false);

      if (term.item) {
        const style = getCategoryStyle(term.item.category, term.item.is_pinned);
        term.floorRing.material.color.setHex(isMatch ? 0xffffff : style.three);
        term.floorRing.material.opacity = isMatch ? 1.0 : 0.65;
      }

      if (gsap) {
        gsap.to(term.riserGroup.position, {
          y: isMatch ? 0.36 : 0,
          duration: 0.38,
          ease: 'power2.out'
        });
      }
    });
  }

  /**
   * 互動觸發：量子核心超頻脈衝
   */
  triggerCoreOverclock() {
    this.coreOverclock = !this.coreOverclock;
    const gsap = window.gsap;
    const colorHex = this.coreOverclock ? 0xfb923c : 0x22d3ee;

    this.coreCrystal.material.emissive.setHex(colorHex);
    this.coreLight.color.setHex(colorHex);
    this.coreLight.intensity = this.coreOverclock ? 5.2 : 3.2;

    if (gsap) {
      this.shockwaveRing.scale.set(1, 1, 1);
      this.shockwaveRing.material.opacity = 0.92;
      this.shockwaveRing.material.color.setHex(colorHex);
      gsap.to(this.shockwaveRing.scale, { x: 14, y: 14, duration: 1.35, ease: 'power2.out' });
      gsap.to(this.shockwaveRing.material, { opacity: 0, duration: 1.35, ease: 'power2.out' });
    }
    return this.coreOverclock;
  }

  /**
   * 互動觸發：雙關節機械手臂精密校準掃描
   */
  triggerRoboticArm(armIndex) {
    const arm = this.roboticArms[armIndex];
    if (!arm) return;
    arm.overrideTimer = 2.4;
    const gsap = window.gsap;
    if (gsap) {
      gsap.to(arm.lowerPivot.rotation, { z: 0.45, duration: 0.3, yoyo: true, repeat: 3 });
      gsap.to(arm.elbowPivot.rotation, { z: -0.95, duration: 0.3, yoyo: true, repeat: 3 });
    }
  }

  /**
   * 互動觸發：無人機空中 360 度特技翻滾
   */
  triggerDroneTrick(droneIndex) {
    const drone = this.drones[droneIndex];
    if (!drone) return;
    const gsap = window.gsap;
    if (gsap) {
      gsap.fromTo(
        drone.bodyGroup.rotation,
        { x: 0 },
        { x: Math.PI * 2, duration: 0.9, ease: 'power2.inOut' }
      );
    }
  }

  /**
   * 互動觸發：磁浮資料列車渦輪衝刺
   */
  triggerMaglevBoost() {
    this.maglevBoost = 3.2;
    const gsap = window.gsap;
    if (gsap) {
      gsap.to(this, { maglevBoost: 1.0, duration: 3.5, ease: 'power2.out' });
    }
  }

  /**
   * 互動觸發：人物轉向鏡頭揮手致意 / 機器人開心彈跳旋轉
   */
  triggerCharacterGreeting(roleId, cameraPos) {
    const charObj = this.characters[roleId];
    if (!charObj) return;

    // 計算角色面向攝影機的水平角度
    const dx = cameraPos.x - charObj.root.position.x;
    const dz = cameraPos.z - charObj.root.position.z;
    const targetYaw = Math.atan2(dx, dz);

    const gsap = window.gsap;
    if (charObj.type === 'droid') {
      charObj.jumpTimer = 2.5;
      if (gsap) {
        gsap.to(charObj.root.rotation, { y: targetYaw, duration: 0.35 });
        gsap.fromTo(
          charObj.bodyPivot.position,
          { y: 0 },
          { y: 0.72, duration: 0.28, yoyo: true, repeat: 3, ease: 'power1.out' }
        );
        gsap.to(charObj.headPivot.rotation, {
          y: charObj.headPivot.rotation.y + Math.PI * 2,
          duration: 0.85,
          ease: 'back.out(1.4)'
        });
      }
    } else {
      charObj.waveTimer = 3.0;
      if (gsap) {
        gsap.to(charObj.root.rotation, { y: targetYaw, duration: 0.45, ease: 'power2.out' });
      }
    }
  }

  /**
   * 取得角色當前動態世界座標對應的攝影機對焦點（支援移動中的工程師與機器人！）
   */
  getCharacterFocusTargets(roleId) {
    const charObj = this.characters[roleId];
    if (!charObj) {
      return {
        focusPos: new THREE.Vector3(0, 22, 42),
        targetPos: new THREE.Vector3(0, 2, 0)
      };
    }
    const pos = charObj.root.position.clone();
    const outward = pos.lengthSq() > 0.5 ? pos.clone().normalize() : new THREE.Vector3(0, 0, 1);
    const heightOffset = charObj.type === 'droid' ? 1.55 : 2.15;
    const targetY = charObj.type === 'droid' ? 0.85 : 1.35;
    const focusPos = pos.clone().add(new THREE.Vector3(0, heightOffset, 0)).addScaledVector(outward, 4.2);
    const targetPos = pos.clone().add(new THREE.Vector3(0, targetY, 0));
    return { focusPos, targetPos };
  }

  /**
   * 每幀即時動畫更新迴圈
   */
  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    const t = this.elapsed;

    // 1. 星空與遠方氣態巨行星自轉
    if (this.starField) {
      this.starField.rotation.y = t * 0.008;
    }
    if (this.planetMesh) {
      this.planetMesh.rotation.y = t * 0.04;
    }

    // 2. 量子陀螺儀核心運轉
    const speedMul = this.coreOverclock ? 2.8 : 1.0;
    this.coreTurbine.rotation.y += dt * 2.6 * speedMul;
    this.gimbalOuter.rotation.x = t * 0.7 * speedMul;
    this.gimbalOuter.rotation.y = t * 0.5 * speedMul;
    this.gimbalMid.rotation.y = -t * 0.95 * speedMul;
    this.gimbalMid.rotation.z = t * 0.65 * speedMul;
    this.gimbalInner.rotation.x = -t * 1.25 * speedMul;
    this.gimbalInner.rotation.z = -t * 0.85 * speedMul;
    this.coreCrystal.rotation.y += dt * 1.4 * speedMul;
    this.coreCrystal.position.y = 3.2 + Math.sin(t * 2.4) * 0.18;

    // 3. 中央主投影幕輕微懸浮呼吸
    this.mainHoloGroup.position.y = 8.2 + Math.sin(t * 1.3) * 0.12;

    // 4. 雙關節機械手臂智慧掃描運作
    this.roboticArms.forEach((arm, idx) => {
      if (arm.overrideTimer > 0) {
        arm.overrideTimer -= dt;
      } else {
        const p = t * 0.85 + arm.phase;
        arm.turret.rotation.y = Math.sin(p) * 0.95 + (idx === 0 ? 0.5 : -0.5);
        arm.lowerPivot.rotation.z = Math.sin(p * 1.3) * 0.25 + 0.18;
        arm.elbowPivot.rotation.z = -0.65 + Math.cos(p * 1.5) * 0.28;
      }
      arm.laserBeam.material.opacity = 0.18 + (Math.sin(t * 8 + idx) + 1) * 0.1;
    });

    // 5. 磁浮資料列車環穿梭行駛
    this.maglevPods.forEach((pod) => {
      pod.angle += dt * pod.speed * this.maglevBoost;
      const x = Math.cos(pod.angle) * pod.radius;
      const z = Math.sin(pod.angle) * pod.radius;
      pod.group.position.set(x, 0.26, z);
      pod.group.rotation.y = -pod.angle + (pod.speed > 0 ? 0 : Math.PI);
    });

    // 6. 深空通訊碟型天線旋轉與閃燈
    this.antennas.forEach((ant) => {
      ant.yawGroup.rotation.y = Math.sin(t * 0.35 + ant.phase) * 0.85;
      ant.dishPivot.rotation.x = -0.55 + Math.cos(t * 0.5 + ant.phase) * 0.12;
      const blink = Math.sin(t * 4.5 + ant.phase) > 0.2;
      ant.beacon.scale.setScalar(blink ? 1.25 : 0.8);
    });

    // 7. 四旋翼無人機巡航飛行與螺旋槳高速旋轉
    this.drones.forEach((d) => {
      d.angle += dt * d.speed;
      const x = Math.cos(d.angle) * d.radius;
      const z = Math.sin(d.angle) * d.radius;
      const y = d.baseHeight + Math.sin(t * 1.8 + d.angle * 2) * 0.45;
      d.root.position.set(x, y, z);
      d.root.rotation.y = -d.angle + (d.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      d.rotors.forEach((r) => {
        r.rotation.y += dt * 28;
      });
    });

    // 8. 置頂星徽與高空 316 顆星鏈資料晶體公轉
    this.terminals.forEach((term) => {
      if (term.pinStar.visible) {
        term.pinStar.rotation.y = t * 2.2;
      }
    });
    if (this.constellationGroup) {
      this.constellationGroup.rotation.y = t * 0.035;
    }
    if (this.novaAstrolabe) {
      this.novaAstrolabe.rotation.y = t * 0.9;
      this.novaAstrolabe.rotation.x = t * 0.45;
    }

    // 9. 人物角色生命力動作與巡邏動畫
    this._updateCharacters(dt, t);

    // 10. 系統監控 3D 儀表板即時雷達掃描指針更新（每 0.12 秒刷新一次貼圖，省電且流暢）
    if (this.sysDashCanvasObj && this.dataset && t - this.lastSysDashUpdate > 0.12) {
      this.lastSysDashUpdate = t;
      updateSystemDashboardTexture(this.sysDashCanvasObj, this.dataset, (t * 1.8) % (Math.PI * 2), this.coreOverclock);
    }
  }

  _updateCharacters(dt, t) {
    // 指揮官艾莉絲：自然呼吸與環顧指揮
    const commander = this.characters.commander;
    if (commander) {
      commander.bodyPivot.position.y = Math.sin(t * 2.1) * 0.025;
      if (commander.waveTimer > 0) {
        commander.waveTimer -= dt;
        commander.rightArm.shoulderPivot.rotation.z = 2.45 + Math.sin(t * 10) * 0.35;
        commander.rightArm.forearmPivot.rotation.z = 0.35;
      } else {
        commander.headPivot.rotation.y = Math.sin(t * 0.8) * 0.28;
        commander.rightArm.shoulderPivot.rotation.z = -0.15;
        commander.rightArm.shoulderPivot.rotation.x = -0.35 + Math.sin(t * 1.6) * 0.08;
        commander.rightArm.forearmPivot.rotation.z = 0;
      }
    }

    // 工程師凱伊：在機械臂與東側儀表台之間來回自然邁步行走巡檢
    const engineer = this.characters.engineer;
    if (engineer) {
      if (engineer.waveTimer > 0) {
        engineer.waveTimer -= dt;
        engineer.leftLeg.hipPivot.rotation.x = 0;
        engineer.rightLeg.hipPivot.rotation.x = 0;
        engineer.rightArm.shoulderPivot.rotation.x = 0;
        engineer.rightArm.shoulderPivot.rotation.z = 2.5 + Math.sin(t * 11) * 0.35;
      } else {
        // 來回巡檢路徑週期 (14 秒一個來回，兩端停留檢修)
        const cycle = (t % 14) / 14;
        let walkProgress = 0;
        let isWalking = false;
        let dirYaw = 0;

        const pA = new THREE.Vector3(6.8, 0, -2.2);
        const pB = new THREE.Vector3(11.8, 0, -9.8);

        if (cycle < 0.35) {
          walkProgress = cycle / 0.35;
          isWalking = true;
          dirYaw = Math.atan2(pB.x - pA.x, pB.z - pA.z);
        } else if (cycle < 0.5) {
          walkProgress = 1;
          isWalking = false;
          dirYaw = Math.atan2(15.5 - pB.x, -14.5 - pB.z);
        } else if (cycle < 0.85) {
          walkProgress = 1 - (cycle - 0.5) / 0.35;
          isWalking = true;
          dirYaw = Math.atan2(pA.x - pB.x, pA.z - pB.z);
        } else {
          walkProgress = 0;
          isWalking = false;
          dirYaw = Math.atan2(4.8 - pA.x, -1.6 - pA.z);
        }

        engineer.root.position.lerpVectors(pA, pB, walkProgress);
        engineer.root.rotation.y = dirYaw;

        if (isWalking) {
          const stride = Math.sin(t * 6.5) * 0.52;
          engineer.leftLeg.hipPivot.rotation.x = stride;
          engineer.rightLeg.hipPivot.rotation.x = -stride;
          engineer.leftArm.shoulderPivot.rotation.x = -stride * 0.7;
          engineer.rightArm.shoulderPivot.rotation.x = stride * 0.7;
          engineer.rightArm.shoulderPivot.rotation.z = 0;
          engineer.bodyPivot.position.y = Math.abs(Math.cos(t * 6.5)) * 0.04;
        } else {
          engineer.leftLeg.hipPivot.rotation.x = 0;
          engineer.rightLeg.hipPivot.rotation.x = 0;
          engineer.leftArm.shoulderPivot.rotation.x = -0.45;
          engineer.rightArm.shoulderPivot.rotation.x = -0.55 + Math.sin(t * 5) * 0.14;
          engineer.rightArm.shoulderPivot.rotation.z = 0;
        }
      }
    }

    // 領航分析官諾瓦：操作全息星圖儀與揮手互動
    const navigator = this.characters.navigator;
    if (navigator) {
      navigator.bodyPivot.position.y = Math.sin(t * 1.9 + 1) * 0.025;
      if (navigator.waveTimer > 0) {
        navigator.waveTimer -= dt;
        navigator.rightArm.shoulderPivot.rotation.z = 2.4 + Math.sin(t * 10) * 0.35;
        navigator.rightArm.shoulderPivot.rotation.x = 0;
      } else {
        navigator.headPivot.rotation.y = Math.sin(t * 0.9) * 0.22;
        navigator.leftArm.shoulderPivot.rotation.x = -0.55 + Math.sin(t * 2.3) * 0.1;
        navigator.rightArm.shoulderPivot.rotation.x = -0.55 + Math.cos(t * 2.3) * 0.1;
        navigator.rightArm.shoulderPivot.rotation.z = 0;
      }
    }

    // 助理機器人嗶波：沿環形步道滑行巡邏、車輪轉動與眨眼動畫
    const droid = this.characters.droid;
    if (droid) {
      if (droid.jumpTimer > 0) {
        droid.jumpTimer -= dt;
      } else {
        droid.patrolAngle += dt * 0.22;
        const r = 8.1;
        const nx = Math.cos(droid.patrolAngle) * r;
        const nz = Math.sin(droid.patrolAngle) * r;
        droid.root.position.set(nx, 0, nz);
        droid.root.rotation.y = -droid.patrolAngle;
        droid.wheels.forEach((w) => {
          w.rotation.x += dt * 4.2;
        });
        droid.headPivot.rotation.y = Math.sin(t * 1.8) * 0.45;
      }

      // 機器人自然眨眼
      const isBlinking = (t % 3.6) > 3.46;
      const eyeScaleY = isBlinking ? 0.15 : 1.0;
      droid.leftEye.scale.y = eyeScaleY;
      droid.rightEye.scale.y = eyeScaleY;
    }
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
