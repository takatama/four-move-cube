import * as THREE from "three"
import {setup,steps,demoHands} from "./try-moves.js"
import {muted,setMuted} from "./sound.js"
    (function () {
      'use strict';

      /* --------------------------------------------------
       * 1. Web Audio API（キレと抜けのあるマグネット音＆軽快な4拍子）
       * -------------------------------------------------- */
      class SoundEngine {
        constructor() {
          this.ctx = null;
          this.enabled = !muted();
        }

        init() {
          if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
          }
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
          }
        }

        toggle() {
          this.enabled = !this.enabled;
          if (this.enabled) {
            this.init();
            this.playBeat(0);
          }
          return this.enabled;
        }

        playCubeTurn(beatIndex = 0) {
          if (!this.enabled) return;
          this.init();
          if (!this.ctx) return;

          const now = this.ctx.currentTime;

          // キレのある高域マグネットクリック音（カチッ！）
          const clickOsc = this.ctx.createOscillator();
          const clickGain = this.ctx.createGain();
          clickOsc.type = 'triangle';
          clickOsc.frequency.setValueAtTime(920, now);
          clickOsc.frequency.exponentialRampToValueAtTime(180, now + 0.032);
          clickGain.gain.setValueAtTime(0.22, now);
          clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
          clickOsc.connect(clickGain);
          clickGain.connect(this.ctx.destination);
          clickOsc.start(now);
          clickOsc.stop(now + 0.038);

          // 明るく抜ける4拍子トーン (C5 -> D5 -> E5 -> G5)
          const notes = [523.25, 587.33, 659.25, 783.99];
          const freq = notes[beatIndex % 4];
          const toneOsc = this.ctx.createOscillator();
          const toneGain = this.ctx.createGain();
          toneOsc.type = 'triangle';
          toneOsc.frequency.setValueAtTime(freq, now + 0.008);
          toneGain.gain.setValueAtTime(0.14, now + 0.008);
          toneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          toneOsc.connect(toneGain);
          toneGain.connect(this.ctx.destination);
          toneOsc.start(now + 0.008);
          toneOsc.stop(now + 0.17);
        }

        playBeat(step = 0) {
          if (!this.enabled) return;
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(660 + step * 110, now);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.09);
        }

        playGentleHint() {
          if (!this.enabled) return;
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          [440, 493.88].forEach((f, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + idx * 0.075);
            gain.gain.setValueAtTime(0.09, now + idx * 0.075);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + idx * 0.075);
            osc.stop(now + idx * 0.075 + 0.13);
          });
        }

        playSuccessFanfare(isGrandFinale = false) {
          if (!this.enabled) return;
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const chord = isGrandFinale
            ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
            : [523.25, 659.25, 783.99, 1046.5];

          chord.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + i * 0.065;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + (isGrandFinale ? 0.72 : 0.30));
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + (isGrandFinale ? 0.76 : 0.32));
          });
        }
      }

      const sound = new SoundEngine();

      /* --------------------------------------------------
       * 2. バネ付き3Dルービックキューブ（Three.js）
       * -------------------------------------------------- */
      const viewport = document.getElementById('cubeViewport');
      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      camera.position.set(0, 0, 10.6);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      viewport.appendChild(renderer.domElement);

      const ambientLight = new THREE.AmbientLight(0xffffff, 1.62);
      scene.add(ambientLight);

      const mainDirLight = new THREE.DirectionalLight(0xfffaf0, 1.37);
      mainDirLight.position.set(6, 10, 9);
      scene.add(mainDirLight);

      const cubeRig = new THREE.Group();
      scene.add(cubeRig);

      const BASE_PITCH = 0.44;
      const RIGHT_BASE_YAW = -0.62;
      const LEFT_BASE_YAW = 0.62;

      let currentBaseYaw = RIGHT_BASE_YAW;
      let targetBaseYaw = RIGHT_BASE_YAW;

      let springOffsetPitch = 0;
      let springOffsetYaw = 0;
      let targetOffsetPitch = 0;
      let targetOffsetYaw = 0;
      let celebrationSpinYaw = 0;
      let isDraggingCube = false;
      let dragStartX = 0;
      let dragStartY = 0;

      // 落ち着きつつ視認性の高いマット発色の6色
      const FACE_COLORS = {
        U: 0xf5c83b,
        D: 0xf8f8f6,
        F: 0x2563c8,
        B: 0x1e9654,
        R: 0xd93d3d,
        L: 0xe87324
      };

      function createRoundedStickerGeometry(size, radius) {
        const shape = new THREE.Shape();
        const s = size / 2;
        const r = radius;
        shape.moveTo(-s + r, -s);
        shape.lineTo(s - r, -s);
        shape.quadraticCurveTo(s, -s, s, -s + r);
        shape.lineTo(s, s - r);
        shape.quadraticCurveTo(s, s, s - r, s);
        shape.lineTo(-s + r, s);
        shape.quadraticCurveTo(-s, s, -s, s - r);
        shape.lineTo(-s, -s + r);
        shape.quadraticCurveTo(-s, -s, -s + r, -s);
        return new THREE.ShapeGeometry(shape);
      }

      const cubies = [];
      const CUBIE_SPACING = 1.02;
      const stickerGeo = createRoundedStickerGeometry(0.84, 0.13);
      const coreGeo = new THREE.BoxGeometry(0.97, 0.97, 0.97);

      let targetWBRCubie = null;
      let targetWBOCubie = null;
      let haloWBR = null;
      let haloWBO = null;
      let activeFocusTarget = null;

      function buildSolvedCube() {
        while (cubeRig.children.length > 0) {
          cubeRig.remove(cubeRig.children[0]);
        }
        cubies.length = 0;
        targetWBRCubie = null;
        targetWBOCubie = null;
        haloWBR = null;
        haloWBO = null;

        const coreMatBase = new THREE.MeshStandardMaterial({
          color: 0x141519,
          roughness: 0.42,
          metalness: 0.12
        });

        for (let x = -1; x <= 1; x++) {
          for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
              const cubieGroup = new THREE.Group();
              cubieGroup.position.set(x * CUBIE_SPACING, y * CUBIE_SPACING, z * CUBIE_SPACING);
              cubieGroup.userData = {
                gridX: x,
                gridY: y,
                gridZ: z,
                isWBRCorner: (x === 1 && y === -1 && z === 1),
                isWBOCorner: (x === -1 && y === -1 && z === 1),
                stickerMats: []
              };

              const coreMesh = new THREE.Mesh(coreGeo, coreMatBase.clone());
              cubieGroup.add(coreMesh);
              cubieGroup.userData.coreMat = coreMesh.material;

              const addSticker = (hexColor, pos, rot) => {
                const mat = new THREE.MeshStandardMaterial({
                  color: hexColor,
                  roughness: 0.28,
                  metalness: 0.04
                });
                mat.userData = { baseHex: hexColor };
                const mesh = new THREE.Mesh(stickerGeo, mat);
                mesh.position.copy(pos);
                mesh.rotation.set(rot.x, rot.y, rot.z);
                cubieGroup.add(mesh);
                cubieGroup.userData.stickerMats.push(mat);
              };

              const offset = 0.492;
              if (y === 1)  addSticker(FACE_COLORS.U, new THREE.Vector3(0, offset, 0),  new THREE.Euler(-Math.PI / 2, 0, 0));
              if (y === -1) addSticker(FACE_COLORS.D, new THREE.Vector3(0, -offset, 0), new THREE.Euler(Math.PI / 2, 0, 0));
              if (z === 1)  addSticker(FACE_COLORS.F, new THREE.Vector3(0, 0, offset),  new THREE.Euler(0, 0, 0));
              if (z === -1) addSticker(FACE_COLORS.B, new THREE.Vector3(0, 0, -offset), new THREE.Euler(0, Math.PI, 0));
              if (x === 1)  addSticker(FACE_COLORS.R, new THREE.Vector3(offset, 0, 0),  new THREE.Euler(0, Math.PI / 2, 0));
              if (x === -1) addSticker(FACE_COLORS.L, new THREE.Vector3(-offset, 0, 0), new THREE.Euler(0, -Math.PI / 2, 0));

              if (cubieGroup.userData.isWBRCorner) {
                targetWBRCubie = cubieGroup;
                const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.09, 1.09, 1.09));
                const edgesMat = new THREE.LineBasicMaterial({
                  color: 0x7dc3f0,
                  transparent: true,
                  opacity: 0.0
                });
                haloWBR = new THREE.LineSegments(edgesGeo, edgesMat);
                cubieGroup.add(haloWBR);
              }

              if (cubieGroup.userData.isWBOCorner) {
                targetWBOCubie = cubieGroup;
                const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.09, 1.09, 1.09));
                const edgesMat = new THREE.LineBasicMaterial({
                  color: 0xeba86c,
                  transparent: true,
                  opacity: 0.0
                });
                haloWBO = new THREE.LineSegments(edgesGeo, edgesMat);
                cubieGroup.add(haloWBO);
              }

              cubeRig.add(cubieGroup);
              cubies.push(cubieGroup);
            }
          }
        }
      }

      /* --------------------------------------------------
       * 3. 回転定義 & ミニマル3Dデルタマーカー
       * -------------------------------------------------- */
      const MOVE_DEFS = {
        "R":  { axis: 'x', layer:  1, angle: -Math.PI / 2 },
        "R'": { axis: 'x', layer:  1, angle:  Math.PI / 2 },
        "L'": { axis: 'x', layer: -1, angle: -Math.PI / 2 },
        "L":  { axis: 'x', layer: -1, angle:  Math.PI / 2 },
        "U":  { axis: 'y', layer:  1, angle: -Math.PI / 2 },
        "U'": { axis: 'y', layer:  1, angle:  Math.PI / 2 }
      };

      function createDirectionTriangleGeometry() {
        const shape = new THREE.Shape();
        shape.moveTo(0, 0.30);
        shape.lineTo(-0.23, -0.21);
        shape.lineTo(0, -0.12);
        shape.lineTo(0.23, -0.21);
        shape.closePath();

        return new THREE.ExtrudeGeometry(shape, {
          depth: 0.036,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 2
        });
      }

      const dirTriangleGeo = createDirectionTriangleGeometry();
      const FLOAT_DIST = 1.62;

      function createFloatingDirectionIndicators(moveToken, accentHex = 0x7dc3f0) {
        const def = MOVE_DEFS[moveToken];
        if (!def) return { indicators: [], frontMat: null };

        const omega = def.axis === 'x'
          ? new THREE.Vector3(Math.sign(def.angle), 0, 0)
          : new THREE.Vector3(0, Math.sign(def.angle), 0);

        const sideNormals = def.axis === 'x'
          ? [
              new THREE.Vector3(0, 0, 1),
              new THREE.Vector3(0, 1, 0),
              new THREE.Vector3(0, 0, -1),
              new THREE.Vector3(0, -1, 0)
            ]
          : [
              new THREE.Vector3(0, 0, 1),
              new THREE.Vector3(1, 0, 0),
              new THREE.Vector3(0, 0, -1),
              new THREE.Vector3(-1, 0, 0)
            ];

        const frontMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: accentHex,
          emissiveIntensity: 0.65,
          roughness: 0.22,
          transparent: true,
          opacity: 0.0
        });

        const indicators = [];

        sideNormals.forEach(normalVec => {
          const forwardVec = new THREE.Vector3().crossVectors(omega, normalVec).normalize();
          const rightVec = new THREE.Vector3().crossVectors(forwardVec, normalVec).normalize();
          const basis = new THREE.Matrix4().makeBasis(rightVec, forwardVec, normalVec);
          const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

          for (let k = -1; k <= 1; k++) {
            const mesh = new THREE.Mesh(dirTriangleGeo, frontMat);
            mesh.quaternion.copy(quat);

            const basePos = new THREE.Vector3();
            if (def.axis === 'x') {
              basePos.x = def.layer * CUBIE_SPACING;
            } else {
              basePos.y = def.layer * CUBIE_SPACING;
            }
            basePos.addScaledVector(normalVec, FLOAT_DIST);
            basePos.addScaledVector(forwardVec, k * CUBIE_SPACING);

            mesh.position.copy(basePos);
            mesh.userData = { basePos, normalVec };
            indicators.push(mesh);
          }
        });

        return { indicators, frontMat };
      }

      function snapCubieTransform(cubie) {
        const gx = Math.round(cubie.position.x / CUBIE_SPACING);
        const gy = Math.round(cubie.position.y / CUBIE_SPACING);
        const gz = Math.round(cubie.position.z / CUBIE_SPACING);
        cubie.userData.gridX = gx;
        cubie.userData.gridY = gy;
        cubie.userData.gridZ = gz;
        cubie.position.set(gx * CUBIE_SPACING, gy * CUBIE_SPACING, gz * CUBIE_SPACING);

        const m = new THREE.Matrix4().makeRotationFromQuaternion(cubie.quaternion);
        const e = m.elements;
        for (let i = 0; i < 16; i++) {
          if (i % 4 !== 3 && i < 12) {
            e[i] = Math.round(e[i]);
          }
        }
        cubie.quaternion.setFromRotationMatrix(m);
      }

      function applyMoveInstant(moveToken) {
        const def = MOVE_DEFS[moveToken];
        if (!def) return;

        const pivot = new THREE.Object3D();
        cubeRig.add(pivot);
        cubeRig.updateMatrixWorld(true);

        const targetCubies = cubies.filter(c => {
          return def.axis === 'x' ? c.userData.gridX === def.layer : c.userData.gridY === def.layer;
        });

        targetCubies.forEach(c => pivot.attach(c));
        pivot.rotation[def.axis] = def.angle;
        pivot.updateMatrixWorld(true);

        targetCubies.forEach(c => {
          cubeRig.attach(c);
          snapCubieTransform(c);
        });

        cubeRig.remove(pivot);
      }

      function applySequenceInstant(sequenceStr) {
        const tokens = sequenceStr.trim().split(/\s+/);
        tokens.forEach(token => {
          if (token) applyMoveInstant(token);
        });
      }

      let isAnimatingMove = false;

      function animateMove(moveToken, durationMs = 380, beatIndex = 0, accentHex = 0x7dc3f0) {
        return new Promise((resolve) => {
          const def = MOVE_DEFS[moveToken];
          if (!def) {
            resolve();
            return;
          }
          isAnimatingMove = true;
          sound.playCubeTurn(beatIndex);

          const pivot = new THREE.Object3D();
          cubeRig.add(pivot);

          const targetCubies = cubies.filter(c => {
            return def.axis === 'x' ? c.userData.gridX === def.layer : c.userData.gridY === def.layer;
          });

          targetCubies.forEach(c => pivot.attach(c));

          const { indicators, frontMat } = createFloatingDirectionIndicators(moveToken, accentHex);
          indicators.forEach(ind => pivot.add(ind));

          const startTime = performance.now();
          function stepAnim(now) {
            const t = Math.min((now - startTime) / durationMs, 1);
            const c1 = 1.05;
            const c3 = c1 + 1;
            const eased = t === 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

            pivot.rotation[def.axis] = def.angle * eased;

            let fade = 1.0;
            if (t < 0.16) {
              fade = t / 0.16;
            } else if (t > 0.78) {
              fade = (1 - t) / 0.22;
            }
            fade = Math.max(0, Math.min(1, Math.sin(fade * Math.PI * 0.5)));

            const lift = 0.05 * fade;
            const scale = 0.9 + 0.12 * fade;
            if (frontMat) {
              frontMat.opacity = fade * 0.9;
            }
            indicators.forEach(ind => {
              ind.position.copy(ind.userData.basePos).addScaledVector(ind.userData.normalVec, lift);
              ind.scale.setScalar(scale);
            });

            pivot.updateMatrixWorld(true);

            if (t < 1) {
              requestAnimationFrame(stepAnim);
            } else {
              pivot.rotation[def.axis] = def.angle;
              pivot.updateMatrixWorld(true);
              targetCubies.forEach(c => {
                cubeRig.attach(c);
                snapCubieTransform(c);
              });
              indicators.forEach(ind => pivot.remove(ind));
              if (frontMat) frontMat.dispose();
              cubeRig.remove(pivot);
              isAnimatingMove = false;
              resolve();
            }
          }
          requestAnimationFrame(stepAnim);
        });
      }

      /* --------------------------------------------------
       * 4. 各ステップの初期盤面生成＆ディミング
       * -------------------------------------------------- */
      function setupRightCornerBoard(){buildSolvedCube();applySequenceInstant(setup("right"))}

      function setupLeftCornerBoard(){buildSolvedCube();applySequenceInstant(setup("left"))}

      function setupFinaleBoard(){buildSolvedCube();applySequenceInstant(setup("final"))}

      function setVisualFocusMode(focusTarget) {
        activeFocusTarget = focusTarget;
        cubies.forEach(c => {
          const isTarget =
            (focusTarget === 'WBR' && c.userData.isWBRCorner) ||
            (focusTarget === 'WBO' && c.userData.isWBOCorner);

          c.userData.stickerMats.forEach(mat => {
            const baseColor = new THREE.Color(mat.userData.baseHex);
            if (focusTarget && !isTarget) {
              baseColor.multiplyScalar(0.36);
              mat.color.copy(baseColor);
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
            } else {
              mat.color.copy(baseColor);
              if (focusTarget && isTarget) {
                mat.emissive.setHex(focusTarget === 'WBR' ? 0x1a3048 : 0x4a2a12);
                mat.emissiveIntensity = 0.28;
              } else {
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
              }
            }
          });
        });

        if (haloWBR) haloWBR.material.opacity = focusTarget === 'WBR' ? 0.85 : 0.0;
        if (haloWBO) haloWBO.material.opacity = focusTarget === 'WBO' ? 0.85 : 0.0;
      }

      /* --------------------------------------------------
       * 5. バネ（スプリング）覗き見ドラッグ操作＆レンダリング
       * -------------------------------------------------- */
      const MAX_PEEK_RAD = THREE.MathUtils.degToRad(55);
      const peekHintBadge = document.getElementById('peekHintBadge');
      let autoPullAnim = null;

      function onCubePointerDown(clientX, clientY) {
        isDraggingCube = true;
        autoPullAnim = null;
        dragStartX = clientX;
        dragStartY = clientY;
      }

      function onCubePointerMove(clientX, clientY) {
        if (!isDraggingCube) return;
        const dx = clientX - dragStartX;
        const dy = clientY - dragStartY;
        if (Math.hypot(dx, dy) > 8 && peekHintBadge) {
          peekHintBadge.classList.add('opacity-0');
        }
        const sensitivity = 0.011;
        targetOffsetYaw = THREE.MathUtils.clamp(dx * sensitivity, -MAX_PEEK_RAD, MAX_PEEK_RAD);
        targetOffsetPitch = THREE.MathUtils.clamp(dy * sensitivity, -MAX_PEEK_RAD, MAX_PEEK_RAD);
      }

      function onCubePointerUp() {
        isDraggingCube = false;
        targetOffsetYaw = 0;
        targetOffsetPitch = 0;
      }

      viewport.addEventListener('mousedown', e => onCubePointerDown(e.clientX, e.clientY));
      window.addEventListener('mousemove', e => onCubePointerMove(e.clientX, e.clientY));
      window.addEventListener('mouseup', onCubePointerUp);

      viewport.addEventListener('touchstart', e => {
        if (e.touches.length > 0) {
          onCubePointerDown(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });

      viewport.addEventListener('touchmove', e => {
        if (e.touches.length > 0) {
          onCubePointerMove(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });

      window.addEventListener('touchend', onCubePointerUp);
      window.addEventListener('touchcancel', onCubePointerUp);

      function smoothPullAndRelease(pullYaw, pullPitch, pullMs = 920, holdMs = 180) {
        if (isDraggingCube) return;
        autoPullAnim = {
          startTime: performance.now(),
          startYaw: springOffsetYaw,
          startPitch: springOffsetPitch,
          pullYaw,
          pullPitch,
          pullMs,
          holdMs
        };
      }

      function runIntroSpringPeekDemo() {
        setTimeout(() => {
          if (!isDraggingCube) {
            smoothPullAndRelease(-0.50, 0.18, 950, 200);
          }
        }, 500);
      }

      function handleResize() {
        const w = viewport.clientWidth || 360;
        const h = viewport.clientHeight || 400;
        camera.aspect = w / h;
        camera.position.z = camera.aspect < 0.85 ? 12.6 : 11.4;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        resizeConfettiCanvas();
      }
      window.addEventListener('resize', handleResize);

      let velYaw = 0;
      let velPitch = 0;

      function renderLoop(now) {
        requestAnimationFrame(renderLoop);

        currentBaseYaw += (targetBaseYaw - currentBaseYaw) * 0.1;

        if (isDraggingCube) {
          springOffsetYaw += (targetOffsetYaw - springOffsetYaw) * 0.28;
          springOffsetPitch += (targetOffsetPitch - springOffsetPitch) * 0.28;
          velYaw = 0;
          velPitch = 0;
        } else if (autoPullAnim) {
          const elapsed = now - autoPullAnim.startTime;
          if (elapsed < autoPullAnim.pullMs) {
            const t = elapsed / autoPullAnim.pullMs;
            const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            springOffsetYaw = autoPullAnim.startYaw + (autoPullAnim.pullYaw - autoPullAnim.startYaw) * ease;
            springOffsetPitch = autoPullAnim.startPitch + (autoPullAnim.pullPitch - autoPullAnim.startPitch) * ease;
            velYaw = 0;
            velPitch = 0;
          } else if (elapsed < autoPullAnim.pullMs + autoPullAnim.holdMs) {
            springOffsetYaw = autoPullAnim.pullYaw;
            springOffsetPitch = autoPullAnim.pullPitch;
            velYaw = 0;
            velPitch = 0;
          } else {
            autoPullAnim = null;
            targetOffsetYaw = 0;
            targetOffsetPitch = 0;
          }
        } else {
          const stiffness = 0.12;
          const damping = 0.76;
          velYaw = (velYaw + (targetOffsetYaw - springOffsetYaw) * stiffness) * damping;
          velPitch = (velPitch + (targetOffsetPitch - springOffsetPitch) * stiffness) * damping;
          springOffsetYaw += velYaw;
          springOffsetPitch += velPitch;
        }

        cubeRig.rotation.x = BASE_PITCH + springOffsetPitch;
        cubeRig.rotation.y = currentBaseYaw + springOffsetYaw + celebrationSpinYaw;

        if (activeFocusTarget === 'WBR' && haloWBR) {
          haloWBR.material.opacity = 0.45 + 0.40 * Math.sin(now * 0.006);
        } else if (activeFocusTarget === 'WBO' && haloWBO) {
          haloWBO.material.opacity = 0.45 + 0.40 * Math.sin(now * 0.006);
        }

        updateConfetti();
        renderer.render(scene, camera);
      }

      /* --------------------------------------------------
       * 6. 上品なシャンパンゴールド＆ホワイトの紙吹雪
       * -------------------------------------------------- */
      const confettiCanvas = document.getElementById('confettiCanvas');
      const cCtx = confettiCanvas.getContext('2d');
      let confettiParticles = [];

      function resizeConfettiCanvas() {
        const shell = document.getElementById('appShell');
        confettiCanvas.width = shell.clientWidth;
        confettiCanvas.height = shell.clientHeight;
      }

      function launchConfetti() {
        resizeConfettiCanvas();
        const colors = ['#d6b372', '#f3e5c3', '#ffffff', '#9ca3af', '#7dc3f0'];
        confettiParticles = [];
        for (let i = 0; i < 65; i++) {
          confettiParticles.push({
            x: confettiCanvas.width * 0.5 + (Math.random() - 0.5) * 90,
            y: confettiCanvas.height * 0.42,
            vx: (Math.random() - 0.5) * 8.5,
            vy: -Math.random() * 9.5 - 3.5,
            size: Math.random() * 5 + 4,
            color: colors[i % colors.length],
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.18,
            life: 1.0
          });
        }
      }

      function updateConfetti() {
        if (confettiParticles.length === 0) return;
        cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        confettiParticles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.20;
          p.vx *= 0.985;
          p.rot += p.vRot;
          p.life -= 0.007;

          cCtx.save();
          cCtx.translate(p.x, p.y);
          cCtx.rotate(p.rot);
          cCtx.globalAlpha = Math.max(p.life, 0);
          cCtx.fillStyle = p.color;
          cCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
          cCtx.restore();
        });
        confettiParticles = confettiParticles.filter(p => p.life > 0 && p.y < confettiCanvas.height + 30);
        if (confettiParticles.length === 0) {
          cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        }
      }

      /* --------------------------------------------------
       * 7. 額縁HUD 4拍子コントローラー（右 / 左 鏡写し対応）
       * -------------------------------------------------- */
      const HAND_CONFIGS = {
        right: {
          accentHex: 0x7dc3f0,
          activeClass: 'lane-active-right',
          arrowColorClass: 'delta-glow-right',
          dotActiveClass: 'bg-[#7dc3f0] scale-110',
          dotDoneClass: 'bg-[#7dc3f0]/45',
          steps: steps("right")
        },
        left: {
          accentHex: 0xeba86c,
          activeClass: 'lane-active-left',
          arrowColorClass: 'delta-glow-left',
          dotActiveClass: 'bg-[#eba86c] scale-110',
          dotDoneClass: 'bg-[#eba86c]/45',
          steps: steps("left")
        }
      };

      function buildDeltaWaveMarkup(dir, glowClass) {
        const isVertical = (dir === 'up' || dir === 'down');
        const rotDeg = { up: 0, right: 90, down: 180, left: -90 }[dir] || 0;
        const delays = (dir === 'up' || dir === 'left') ? [0.28, 0.14, 0.0] : [0.0, 0.14, 0.28];
        const layoutClass = isVertical ? 'flex-col gap-3.5' : 'flex-row gap-3.5';

        const items = delays.map(d => `
          <span class="inline-flex items-center justify-center delta-seq" style="animation-delay: ${d}s;">
            <svg class="w-3 h-3 ${glowClass}" style="transform: rotate(${rotDeg}deg);" viewBox="0 0 24 24" aria-hidden="true">
              <polygon points="12,3 20.5,20 12,16.2 3.5,20" fill="#ffffff" />
            </svg>
          </span>
        `).join('');

        return `<div class="flex items-center justify-center ${layoutClass}">${items}</div>`;
      }

      let currentHand = 'right';
      let currentBeatIndex = 0;
      let onFourMovesCompleteCallback = null;
      let idleTutorialTimer = null;
      let padInputEnabled = false;

      const hudFrameContainer = document.getElementById('hudFrameContainer');
      const laneTop = document.getElementById('laneTop');
      const laneRight = document.getElementById('laneRight');
      const laneLeft = document.getElementById('laneLeft');
      const laneTopArrow = document.getElementById('laneTopArrow');
      const laneRightArrow = document.getElementById('laneRightArrow');
      const laneLeftArrow = document.getElementById('laneLeftArrow');
      const hudStepBadge = document.getElementById('hudStepBadge');
      const beatDotEls = document.querySelectorAll('#beatDots .beat-dot');
      const touchTutorial = document.getElementById('touchTutorial');

      function setHudFrameVisible(visible) {
        if (visible) {
          hudFrameContainer.classList.remove('opacity-0', 'scale-95');
          hudFrameContainer.classList.add('opacity-100', 'scale-100');
        } else {
          hudFrameContainer.classList.remove('opacity-100', 'scale-100');
          hudFrameContainer.classList.add('opacity-0', 'scale-95');
          resetAllLanes();
        }
      }

      function resetAllLanes() {
        [laneTop, laneRight, laneLeft].forEach(el => {
          el.classList.remove('lane-active-right', 'lane-active-left', 'pointer-events-auto');
          el.classList.add('pointer-events-none');
        });
        [laneTopArrow, laneRightArrow, laneLeftArrow].forEach(el => {
          el.className = 'hidden items-center justify-center';
          el.innerHTML = '';
        });
      }

      function clearIdleTouchTimer() {
        if (idleTutorialTimer) {
          clearTimeout(idleTutorialTimer);
          idleTutorialTimer = null;
        }
        touchTutorial.className = 'hidden pointer-events-none absolute z-30';
      }

      function armIdleTouchTimer() {
        clearIdleTouchTimer();
        if (!padInputEnabled) return;
        idleTutorialTimer = setTimeout(() => {
          if (!padInputEnabled) return;
          const stepInfo = HAND_CONFIGS[currentHand].steps[currentBeatIndex];
          touchTutorial.classList.remove('hidden');
          if (stepInfo.lane === 'right') {
            touchTutorial.style.right = '8px';
            touchTutorial.style.left = 'auto';
            touchTutorial.style.top = '50%';
            touchTutorial.classList.add(stepInfo.dir === 'up' ? 'touch-guide-up' : 'touch-guide-down');
          } else if (stepInfo.lane === 'left') {
            touchTutorial.style.left = '20px';
            touchTutorial.style.right = 'auto';
            touchTutorial.style.top = '50%';
            touchTutorial.classList.add(stepInfo.dir === 'up' ? 'touch-guide-up' : 'touch-guide-down');
          } else {
            touchTutorial.style.top = '20px';
            touchTutorial.style.left = '50%';
            touchTutorial.style.right = 'auto';
            touchTutorial.classList.add(stepInfo.dir === 'left' ? 'touch-guide-left' : 'touch-guide-right');
          }
        }, 3000);
      }

      function updatePadVisuals() {
        const cfg = HAND_CONFIGS[currentHand];
        const stepInfo = cfg.steps[currentBeatIndex];

        hudStepBadge.textContent = `${currentBeatIndex + 1} / 4`;

        beatDotEls.forEach((dot, idx) => {
          dot.className = 'beat-dot w-2 h-2 rounded-full transition-all duration-200 ';
          if (idx === currentBeatIndex) {
            dot.className += cfg.dotActiveClass;
          } else if (idx < currentBeatIndex) {
            dot.className += cfg.dotDoneClass;
          } else {
            dot.className += 'bg-white/15';
          }
        });

        resetAllLanes();

        const laneMap = {
          top:   { lane: laneTop,   arrow: laneTopArrow },
          right: { lane: laneRight, arrow: laneRightArrow },
          left:  { lane: laneLeft,  arrow: laneLeftArrow }
        };

        const activeTarget = laneMap[stepInfo.lane];
        activeTarget.lane.classList.remove('pointer-events-none');
        activeTarget.lane.classList.add('pointer-events-auto', cfg.activeClass);
        activeTarget.arrow.className = 'flex items-center justify-center';
        activeTarget.arrow.innerHTML = buildDeltaWaveMarkup(stepInfo.dir, cfg.arrowColorClass);

        armIdleTouchTimer();
      }

      function startFourBeatHudSession(hand, onComplete) {
        currentHand = hand;
        currentBeatIndex = 0;
        onFourMovesCompleteCallback = onComplete;
        padInputEnabled = true;
        setHudFrameVisible(true);
        updatePadVisuals();
      }

      async function triggerActiveBeatInput() {
        if (!padInputEnabled || isAnimatingMove) return;
        padInputEnabled = false;
        clearIdleTouchTimer();

        const cfg = HAND_CONFIGS[currentHand];
        const stepInfo = cfg.steps[currentBeatIndex];
        await animateMove(stepInfo.move, 380, currentBeatIndex, cfg.accentHex);

        currentBeatIndex++;
        if (currentBeatIndex < 4) {
          padInputEnabled = true;
          updatePadVisuals();
        } else {
          setHudFrameVisible(false);
          if (typeof onFourMovesCompleteCallback === 'function') {
            const cb = onFourMovesCompleteCallback;
            onFourMovesCompleteCallback = null;
            cb();
          }
        }
      }

      function bindHybridLaneInput(laneElement, laneName) {
        let touchStartPos = null;
        let handledThisGesture = false;

        laneElement.addEventListener('pointerdown', (e) => {
          if (!padInputEnabled || isAnimatingMove) return;
          const expected = HAND_CONFIGS[currentHand].steps[currentBeatIndex];
          if (expected.lane !== laneName) return;

          e.preventDefault();
          e.stopPropagation();
          touchStartPos = { x: e.clientX, y: e.clientY };
          handledThisGesture = false;
        });

        laneElement.addEventListener('pointermove', (e) => {
          if (!touchStartPos || handledThisGesture || !padInputEnabled) return;
          const expected = HAND_CONFIGS[currentHand].steps[currentBeatIndex];
          if (expected.lane !== laneName) return;

          const dx = e.clientX - touchStartPos.x;
          const dy = e.clientY - touchStartPos.y;
          const dist = Math.hypot(dx, dy);

          if (dist >= 16) {
            const validFlick =
              (expected.dir === 'up' && dy < -10) ||
              (expected.dir === 'down' && dy > 10) ||
              (expected.dir === 'left' && dx < -10) ||
              (expected.dir === 'right' && dx > 10);

            if (validFlick) {
              handledThisGesture = true;
              touchStartPos = null;
              triggerActiveBeatInput();
            }
          }
        });

        laneElement.addEventListener('pointerup', () => {
          if (!touchStartPos || handledThisGesture) {
            touchStartPos = null;
            return;
          }
          const expected = HAND_CONFIGS[currentHand].steps[currentBeatIndex];
          touchStartPos = null;
          if (padInputEnabled && expected.lane === laneName) {
            handledThisGesture = true;
            triggerActiveBeatInput();
          }
        });

        laneElement.addEventListener('pointercancel', () => {
          touchStartPos = null;
        });
      }

      bindHybridLaneInput(laneRight, 'right');
      bindHybridLaneInput(laneLeft, 'left');
      bindHybridLaneInput(laneTop, 'top');

      /* --------------------------------------------------
       * 8. ミニマル画面遷移シナリオ
       * -------------------------------------------------- */
      const panels = {
        step1: document.getElementById('panelStep1'),
        choice: document.getElementById('panelChoice'),
        hudStatus: document.getElementById('panelHudStatus'),
        finishSecond: document.getElementById('panelFinishSecondSet'),
        complete: document.getElementById('panelComplete')
      };

      const promptText = document.getElementById('promptText');
      const phaseTag = document.getElementById('phaseTag');
      const dot1 = document.getElementById('dot1');
      const dot2 = document.getElementById('dot2');
      const dot3 = document.getElementById('dot3');
      const targetPartBadge = document.getElementById('targetPartBadge');
      const targetThirdColorDot = document.getElementById('targetThirdColorDot');
      const centerToast = document.getElementById('centerToast');
      const choiceHintText = document.getElementById('choiceHintText');

      let expectedChoiceSide = 'right';

      function showOnlyPanel(key) {
        Object.keys(panels).forEach(k => {
          if (k === key) {
            panels[k].classList.remove('hidden');
            panels[k].classList.add('flex');
          } else {
            panels[k].classList.add('hidden');
            panels[k].classList.remove('flex');
          }
        });
      }

      function showToastMessage(msg, duration = 1400) {
        centerToast.textContent = msg;
        centerToast.classList.remove('opacity-0', 'translate-y-1');
        centerToast.classList.add('opacity-100', 'translate-y-0');
        setTimeout(() => {
          centerToast.classList.remove('opacity-100', 'translate-y-0');
          centerToast.classList.add('opacity-0', 'translate-y-1');
        }, duration);
      }

      function updateProgressDots(stage) {
        const base = 'h-[3px] w-4 rounded-full transition-all duration-300 ';
        dot1.className = base + (stage === 1 ? 'bg-[#7dc3f0]' : stage > 1 ? 'bg-stone-300' : 'bg-white/15');
        dot2.className = base + (stage === 2 ? 'bg-[#eba86c]' : stage > 2 ? 'bg-stone-300' : 'bg-white/15');
        dot3.className = base + (stage === 3 ? 'bg-[#7dc3f0]' : stage > 3 ? 'bg-[#d6b372]' : 'bg-white/15');
      }

      function enterStep1() {
        clearIdleTouchTimer();
        padInputEnabled = false;
        setHudFrameVisible(false);
        celebrationSpinYaw = 0;
        targetBaseYaw = RIGHT_BASE_YAW;
        currentBaseYaw = RIGHT_BASE_YAW;
        setupRightCornerBoard();
        setVisualFocusMode(null);

        if (peekHintBadge) peekHintBadge.classList.remove('opacity-0');
        phaseTag.textContent = '4-MOVE METHOD';
        phaseTag.className = 'text-[11px] font-medium tracking-[0.14em] uppercase text-stone-400';
        updateProgressDots(0);
        targetPartBadge.classList.add('hidden');
        targetPartBadge.classList.remove('inline-flex');
        promptText.textContent = '４手で、角がそろう。';

        showOnlyPanel('step1');
        runIntroSpringPeekDemo();
      }

      function enterRightChoiceStep() {
        expectedChoiceSide = 'right';
        targetBaseYaw = RIGHT_BASE_YAW;
        setVisualFocusMode('WBR');

        phaseTag.textContent = 'STEP 01';
        updateProgressDots(1);

        targetThirdColorDot.className = 'inline-block w-2 h-2 rounded-[2px] bg-red-500';
        targetPartBadge.classList.remove('hidden');
        targetPartBadge.classList.add('inline-flex');
        promptText.textContent = '白は、手前のどちら側？';

        choiceHintText.textContent = '';
        choiceHintText.className = 'text-xs text-stone-400 text-center tracking-wide min-h-[16px]';
        document.getElementById('btnChooseRight').classList.remove('highlight-choice-right');
        document.getElementById('btnChooseLeft').classList.remove('highlight-choice-left');

        showOnlyPanel('choice');
      }

      function enterRightHudStep() {
        setVisualFocusMode(null);
        if (haloWBR) haloWBR.material.opacity = 0.7;

        promptText.textContent = '右の4手';
        showOnlyPanel('hudStatus');

        startFourBeatHudSession('right', () => {
          if (haloWBR) haloWBR.material.opacity = 0;
          sound.playSuccessFanfare(false);
          showToastMessage('右の4手 完了', 1350);

          setTimeout(() => {
            enterLeftChoiceStep();
          }, 1450);
        });
      }

      function enterLeftChoiceStep() {
        expectedChoiceSide = 'left';
        setupLeftCornerBoard();
        targetBaseYaw = LEFT_BASE_YAW;
        setVisualFocusMode('WBO');

        phaseTag.textContent = 'STEP 02';
        updateProgressDots(2);

        targetThirdColorDot.className = 'inline-block w-2 h-2 rounded-[2px] bg-orange-500';
        targetPartBadge.classList.remove('hidden');
        targetPartBadge.classList.add('inline-flex');
        promptText.textContent = '白は、手前のどちら側？';

        choiceHintText.textContent = '';
        choiceHintText.className = 'text-xs text-stone-400 text-center tracking-wide min-h-[16px]';
        document.getElementById('btnChooseRight').classList.remove('highlight-choice-right');
        document.getElementById('btnChooseLeft').classList.remove('highlight-choice-left');

        showOnlyPanel('choice');
      }

      function enterLeftHudStep() {
        setVisualFocusMode(null);
        if (haloWBO) haloWBO.material.opacity = 0.7;

        promptText.textContent = '左の4手';
        showOnlyPanel('hudStatus');

        startFourBeatHudSession('left', () => {
          if (haloWBO) haloWBO.material.opacity = 0;
          sound.playSuccessFanfare(false);
          showToastMessage('鏡写しで完了', 1350);

          setTimeout(() => {
            enterFinaleStep();
          }, 1450);
        });
      }

      function enterFinaleStep() {
        setupFinaleBoard();
        targetBaseYaw = RIGHT_BASE_YAW;
        setVisualFocusMode(null);

        phaseTag.textContent = 'FINAL STEP';
        updateProgressDots(3);
        targetPartBadge.classList.add('hidden');
        targetPartBadge.classList.remove('inline-flex');

        promptText.textContent = '最後の仕上げ';
        showOnlyPanel('hudStatus');

        startFourBeatHudSession('right', () => {
          sound.playBeat(2);
          promptText.textContent = 'あと1セット';
          showOnlyPanel('finishSecond');
        });
      }

      async function runFinalAutoFourMoves() {
        const btn = document.getElementById('btnAutoFinishSet');
        btn.disabled = true;

        const seq = demoHands.right;
        for (let i = 0; i < seq.length; i++) {
          await animateMove(seq[i], 350, i, 0x7dc3f0);
          await new Promise(r => setTimeout(r, 55));
        }

        btn.disabled = false;
        enterGrandFinale();
      }

      function enterGrandFinale() {
        sound.playSuccessFanfare(true);
        launchConfetti();

        phaseTag.textContent = 'COMPLETE';
        phaseTag.className = 'text-[11px] font-medium tracking-[0.16em] uppercase text-[#d6b372]';
        updateProgressDots(4);
        promptText.textContent = '6面完成';

        const spinStart = performance.now();
        const spinDuration = 1250;
        function spinStep(now) {
          const t = Math.min((now - spinStart) / spinDuration, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          celebrationSpinYaw = Math.PI * 2 * eased;
          if (t < 1) {
            requestAnimationFrame(spinStep);
          } else {
            celebrationSpinYaw = 0;
          }
        }
        requestAnimationFrame(spinStep);

        showOnlyPanel('complete');
      }

      /* --------------------------------------------------
       * 9. イベントバインディング
       * -------------------------------------------------- */
      document.getElementById('soundToggleBtn').addEventListener('click', () => {
        const isOn = sound.toggle();setMuted(!isOn);
        document.getElementById('soundIconOn').classList.toggle('hidden', !isOn);
        document.getElementById('soundIconOff').classList.toggle('hidden', isOn);
      });

      document.getElementById('btnStartTrial').addEventListener('click', () => {
        sound.init();
        sound.playBeat(1);
        enterRightChoiceStep();
      });

      function handleChoiceSelection(selectedSide) {
        const btnRight = document.getElementById('btnChooseRight');
        const btnLeft = document.getElementById('btnChooseLeft');

        if (selectedSide === expectedChoiceSide) {
          sound.playBeat(2);
          if (selectedSide === 'right') {
            enterRightHudStep();
          } else {
            enterLeftHudStep();
          }
        } else {
          sound.playGentleHint();
          if (expectedChoiceSide === 'right') {
            choiceHintText.textContent = '白が見える「右」を選びます';
            choiceHintText.className = 'text-xs text-[#7dc3f0] text-center tracking-wide min-h-[16px]';
            btnRight.classList.add('highlight-choice-right');
            smoothPullAndRelease(-0.46, 0.12, 700, 160);
          } else {
            choiceHintText.textContent = '白が見える「左」を選びます';
            choiceHintText.className = 'text-xs text-[#eba86c] text-center tracking-wide min-h-[16px]';
            btnLeft.classList.add('highlight-choice-left');
            smoothPullAndRelease(0.46, 0.12, 700, 160);
          }
        }
      }

      document.getElementById('btnChooseLeft').addEventListener('click', () => handleChoiceSelection('left'));
      document.getElementById('btnChooseRight').addEventListener('click', () => handleChoiceSelection('right'));

      document.getElementById('btnAutoFinishSet').addEventListener('click', () => {
        runFinalAutoFourMoves();
      });

      const kitDetailBackdrop = document.getElementById('kitDetailBackdrop');
      const checkoutToast = document.getElementById('checkoutToast');

      document.getElementById('btnOpenKitSheet').addEventListener('click', () => {
        sound.playBeat(2);
        checkoutToast.classList.add('hidden');
        kitDetailBackdrop.classList.remove('hidden');
      });

      document.getElementById('btnCloseKitSheet').addEventListener('click', () => {
        sound.playBeat(0);
        kitDetailBackdrop.classList.add('hidden');
      });

      kitDetailBackdrop.addEventListener('click', (e) => {
        if (e.target === kitDetailBackdrop) {
          kitDetailBackdrop.classList.add('hidden');
        }
      });

      document.getElementById('btnMockCheckout').addEventListener('click', () => {
        sound.playSuccessFanfare(false);
        window.open('https://www.amazon.co.jp/s?k=magnetic+speed+cube+3x3','_blank','noopener,noreferrer');
      });

      document.getElementById('btnReplay').addEventListener('click', () => {
        sound.playBeat(1);
        enterStep1();
      });

      window.onload = function () {
        document.getElementById("soundIconOn").classList.toggle("hidden",muted());document.getElementById("soundIconOff").classList.toggle("hidden",!muted());
        handleResize();
        enterStep1();
        requestAnimationFrame(renderLoop);
      };
    })();
