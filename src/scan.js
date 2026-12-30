import {fromScan} from "./scan-bridge.js"
    // =========================================================================
    // 1. ベクトル演算 & 定数・配色・3D面基底定義
    // =========================================================================
    const Vec3 = {
      add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
      sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
      dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      cross: (a, b) => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ],
      len: (a) => Math.hypot(a[0], a[1], a[2]),
      norm: (a) => {
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
      },
      eq: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
    };

    const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];
    const FACE_OFFSET = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 };

    const FACE_BASIS = {
      U: { n: [0, 1, 0], down: [0, 0, 1], right: [1, 0, 0] },
      R: { n: [1, 0, 0], down: [0, -1, 0], right: [0, 0, -1] },
      F: { n: [0, 0, 1], down: [0, -1, 0], right: [1, 0, 0] },
      D: { n: [0, -1, 0], down: [0, 0, -1], right: [1, 0, 0] },
      L: { n: [-1, 0, 0], down: [0, -1, 0], right: [0, 0, 1] },
      B: { n: [0, 0, -1], down: [0, -1, 0], right: [-1, 0, 0] }
    };

    const COLOR_CODES = ['W', 'Y', 'G', 'B', 'R', 'O'];
    const COLOR_META = {
      W: { ja: '白', hex: '#f8fafc', text: '#0f172a' },
      Y: { ja: '黄', hex: '#facc15', text: '#0f172a' },
      G: { ja: '緑', hex: '#22c55e', text: '#052e16' },
      B: { ja: '青', hex: '#3b82f6', text: '#eff6ff' },
      R: { ja: '赤', hex: '#ef4444', text: '#fef2f2' },
      O: { ja: '橙', hex: '#fb923c', text: '#431407' },
      '?': { ja: '未', hex: '#1e293b', text: '#64748b' }
    };

    const COLOR_SCHEMES = {
      western: { U: 'W', D: 'Y', F: 'G', B: 'B', R: 'R', L: 'O' },
      japanese: { U: 'W', D: 'B', F: 'G', B: 'Y', R: 'R', L: 'O' }
    };

    const PROTO_SRGB = {
      W: [238, 241, 245],
      Y: [228, 234, 26],
      G: [22, 174, 62],
      B: [26, 88, 214],
      R: [198, 28, 28],
      O: [246, 108, 18]
    };

    const INTRINSIC_COLOR_Y = {
      W: 0.84,
      Y: 0.76,
      O: 0.28,
      G: 0.25,
      R: 0.14,
      B: 0.10
    };

    const SIM_DEFAULT_PAIR = {
      step1: { fT: 'U', fL: 'F', fR: 'R' },
      step2: { fT: 'D', fL: 'L', fR: 'B' }
    };

    const VALID_CORNER_ORIENTATIONS = [];
    for (const fL of FACE_ORDER) {
      for (const fR of FACE_ORDER) {
        if (fL === fR) continue;
        const cross = Vec3.cross(FACE_BASIS[fL].n, FACE_BASIS[fR].n);
        if (Vec3.len(cross) < 0.5) continue;
        for (const fT of FACE_ORDER) {
          if (Vec3.eq(cross, FACE_BASIS[fT].n)) {
            VALID_CORNER_ORIENTATIONS.push({ fT, fL, fR });
          }
        }
      }
    }

    function getCyclicOrientations(ori) {
      return [
        { fT: ori.fT, fL: ori.fL, fR: ori.fR },
        { fT: ori.fL, fL: ori.fR, fR: ori.fT },
        { fT: ori.fR, fL: ori.fT, fR: ori.fL }
      ];
    }

    function getOppositeRightHandedOrientations(o1) {
      const used = new Set([o1.fT, o1.fL, o1.fR]);
      return VALID_CORNER_ORIENTATIONS.filter(
        (o2) => !used.has(o2.fT) && !used.has(o2.fL) && !used.has(o2.fR)
      );
    }

    function countSharedFaces(o1, o2) {
      let shared = 0;
      if (o2.fT === o1.fT || o2.fT === o1.fL || o2.fT === o1.fR) shared++;
      if (o2.fL === o1.fT || o2.fL === o1.fL || o2.fL === o1.fR) shared++;
      if (o2.fR === o1.fT || o2.fR === o1.fL || o2.fR === o1.fR) shared++;
      return shared;
    }

    // =========================================================================
    // 2. 色空間変換 (sRGB <-> Linear RGB <-> CIELAB) & 影面耐性付き色マッチング
    // =========================================================================
    function srgbToLinear(c) {
      const v = Math.max(0, Math.min(1, c / 255));
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }

    function linearToSrgb(v) {
      const clamped = Math.max(0, Math.min(1, v));
      const s = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
      return Math.round(Math.max(0, Math.min(255, s * 255)));
    }

    function rgbToLab(rgb) {
      const r = srgbToLinear(rgb[0]);
      const g = srgbToLinear(rgb[1]);
      const b = srgbToLinear(rgb[2]);

      const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
      const y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750) / 1.00000;
      const z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883;

      const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
      const fx = f(x), fy = f(y), fz = f(z);

      return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
    }

    const PROTO_LAB = {};
    for (const c of COLOR_CODES) {
      PROTO_LAB[c] = rgbToLab(PROTO_SRGB[c]);
    }

    function perceptualLabDist(lab1, lab2, lWeight = 0.42) {
      const dL = (lab1[0] - lab2[0]) * lWeight;
      const da = lab1[1] - lab2[1];
      const db = lab1[2] - lab2[2];
      return Math.hypot(dL, da, db);
    }

    function shadowAwareColorCost(obsLab, targetCol, wbShift = [0, 0]) {
      const adjL = obsLab[0];
      const adjA = obsLab[1] - wbShift[0];
      const adjB = obsLab[2] - wbShift[1];
      const chroma = Math.hypot(adjA, adjB);

      if (targetCol === 'W') {
        const lWeightW = adjL < 60 ? 0.78 : 0.45;
        const dL = (PROTO_LAB.W[0] - adjL) * lWeightW;
        const dChroma = chroma * 1.48;
        return Math.hypot(dL, dChroma);
      }

      const [pL, pA, pB] = PROTO_LAB[targetCol];
      const pCh = Math.hypot(pA, pB);
      const rawDist = perceptualLabDist([adjL, adjA, adjB], [pL, pA, pB], 0.36);

      const boost = chroma > 9 ? Math.min(1.75, Math.max(1.0, (pCh * 0.72) / chroma)) : 1.0;
      const boostedDist = perceptualLabDist(
        [adjL, adjA * boost, adjB * boost],
        [pL, pA, pB],
        0.32
      );

      let cost = 0.45 * rawDist + 0.55 * boostedDist;
      if (targetCol === 'Y' && adjB > 40 && adjL > 65) {
        cost *= 0.82;
      }
      return cost;
    }

    function classifySinglePatchColor(lab, wbShift = [0, 0]) {
      const adjL = lab[0];
      const adjA = lab[1] - wbShift[0];
      const adjB = lab[2] - wbShift[1];
      const chroma = Math.hypot(adjA, adjB);

      if (adjL > 62 && chroma < 16) {
        return { color: 'W', dist: chroma };
      }

      let bestColor = 'W';
      let minCost = Infinity;
      for (const col of COLOR_CODES) {
        const c = shadowAwareColorCost(lab, col, wbShift);
        if (c < minCost) {
          minCost = c;
          bestColor = col;
        }
      }
      return { color: bestColor, dist: minCost };
    }

    // =========================================================================
    // 3. 8コーナー・12エッジの3Dスロット定義 & ガイドローカル変換
    // =========================================================================
    const CORNER_FACE_TUPLES = [
      ['U', 'R', 'F'], ['U', 'F', 'L'], ['U', 'L', 'B'], ['U', 'B', 'R'],
      ['D', 'F', 'R'], ['D', 'L', 'F'], ['D', 'B', 'L'], ['D', 'R', 'B']
    ];
    const EDGE_FACE_TUPLES = [
      ['U', 'R'], ['U', 'F'], ['U', 'L'], ['U', 'B'],
      ['D', 'R'], ['D', 'F'], ['D', 'L'], ['D', 'B'],
      ['F', 'R'], ['F', 'L'], ['B', 'L'], ['B', 'R']
    ];

    function facePosToSlotIndex(face, pos3) {
      const b = FACE_BASIS[face];
      const rel = Vec3.sub(pos3, b.n);
      const r = Math.max(-1, Math.min(1, Math.round(Vec3.dot(rel, b.down) * 1.5)));
      const c = Math.max(-1, Math.min(1, Math.round(Vec3.dot(rel, b.right) * 1.5)));
      return FACE_OFFSET[face] + (r + 1) * 3 + (c + 1);
    }

    const CORNER_SLOTS = CORNER_FACE_TUPLES.map((tuple) =>
      tuple.map((f) => {
        const p = Vec3.add(FACE_BASIS[tuple[0]].n, Vec3.add(FACE_BASIS[tuple[1]].n, FACE_BASIS[tuple[2]].n));
        return facePosToSlotIndex(f, p);
      })
    );

    const EDGE_SLOTS = EDGE_FACE_TUPLES.map((tuple) =>
      tuple.map((f) => {
        const p = Vec3.add(FACE_BASIS[tuple[0]].n, FACE_BASIS[tuple[1]].n);
        return facePosToSlotIndex(f, p);
      })
    );

    function guidePatchLocal3D(gFace, i, j, stepSpan = 2 / 3) {
      if (gFace === 'T') {
        return [j * stepSpan, 1, i * stepSpan];
      } else if (gFace === 'L') {
        return [j * stepSpan, -i * stepSpan, 1];
      } else {
        return [1, -i * stepSpan, -j * stepSpan];
      }
    }

    function mapGuidePatchToSlot(orient, gFace, i, j) {
      const pt3 = guidePatchLocal3D(gFace, i, j, 2 / 3);
      const face = gFace === 'T' ? orient.fT : gFace === 'L' ? orient.fL : orient.fR;
      const nT = FACE_BASIS[orient.fT].n;
      const nL = FACE_BASIS[orient.fL].n;
      const nR = FACE_BASIS[orient.fR].n;
      const worldPt = Vec3.add(
        Vec3.scale(nR, pt3[0]),
        Vec3.add(Vec3.scale(nT, pt3[1]), Vec3.scale(nL, pt3[2]))
      );
      return facePosToSlotIndex(face, worldPt);
    }

    // =========================================================================
    // 4. アプリケーション状態管理
    // =========================================================================
    const state = {
      mode: 'camera',
      cameraActive: false,
      cameraStream: null,
      schemeName: 'western',
      autoCapture: true,
      useCubieSolver: true,

      guideScale: 0.90,
      cameraElevDeg: 26,
      cameraDist: 4.4,

      photo: {
        img: null,
        zoom: 1.15,
        offsetX: 0,
        offsetY: 0
      },

      step: 1,
      step1Capture: null,
      step2Capture: null,
      step2Armed: false,

      rawFrameHistory: [],
      stabilityScore: 0,
      lastDeltaE: 0,
      cooldownUntil: 0,
      duplicateCenterWarning: false,
      gateMessage: '',
      lastGateDiagnostics: null,
      liveLogoDetected: false,

      selectedBrushColor: 'W',
      detectedColors: new Array(54).fill('?'),
      manualEdits: {},
      stage1Colors: null,
      stage2Colors: null,
      repairedSlots: [],
      slotNormLabs: null,
      calibratedAnchorsLab: null,
      wbShift: [0, 0],
      lastDebugPayload: null,

      twinRot: { yaw: -0.68, pitch: 0.46 },

      sim: {
        trueColors: new Array(54).fill('W'),
        poseStep: 1,
        twistIdx: 0,
        lighting: 'd65',
        whiteLogo: true,
        userYaw: 0,
        userPitch: 0
      }
    };

    let latestLiveRaw27 = null;

    async function copyTextToClipboard(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (_) {}
      try {
        const tempTa = document.createElement('textarea');
        tempTa.value = text;
        tempTa.style.position = 'fixed';
        tempTa.style.left = '-9999px';
        tempTa.style.top = '0';
        document.body.appendChild(tempTa);
        tempTa.focus();
        tempTa.select();
        const ok = document.execCommand('copy');
        tempTa.remove();
        return ok;
      } catch (_) {
        return false;
      }
    }

    function showToast(msg, type = 'info') {
      const container = document.getElementById('toastContainer');
      const el = document.createElement('div');
      const palette =
        type === 'error'
          ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
          : type === 'success'
          ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
          : 'bg-slate-900/95 border-sky-500/50 text-slate-100';
      el.className = `px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-medium backdrop-blur-md transition-all duration-300 ${palette}`;
      el.textContent = msg;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        setTimeout(() => el.remove(), 260);
      }, 2800);
    }

    // =========================================================================
    // 5. パースペクティブ3面ガイド投影 & 丸キャップ対応サンプリング点構築
    // =========================================================================
    function createPerspectiveProjector(size, extraYaw = 0, extraPitch = 0) {
      const elevRad = (state.cameraElevDeg * Math.PI) / 180 + extraPitch;
      const azimRad = Math.PI / 4 + extraYaw;
      const dist = state.cameraDist;

      const camPos = [
        dist * Math.cos(elevRad) * Math.cos(azimRad),
        dist * Math.sin(elevRad),
        dist * Math.cos(elevRad) * Math.sin(azimRad)
      ];

      const forward = Vec3.norm(Vec3.scale(camPos, -1));
      const worldUp = [0, 1, 0];
      const right = Vec3.norm(Vec3.cross(forward, worldUp));
      const up = Vec3.cross(right, forward);

      const focal = size * 0.255 * state.guideScale * (dist / 1.45);

      return function project(pt3) {
        const rel = Vec3.sub(pt3, camPos);
        const zCam = Math.max(0.25, Vec3.dot(rel, forward));
        const xCam = Vec3.dot(rel, right);
        const yCam = Vec3.dot(rel, up);
        return {
          x: size * 0.5 + (xCam / zCam) * focal,
          y: size * 0.51 - (yCam / zCam) * focal,
          depth: zCam
        };
      };
    }

    function buildPerspectiveGuide(size) {
      const project = createPerspectiveProjector(size);
      const patches = [];
      const SAMPLE_STEP = 0.615;

      for (const gFace of ['T', 'L', 'R']) {
        let uAxis, vAxis;
        if (gFace === 'T') {
          uAxis = [1, 0, 0];
          vAxis = [0, 0, 1];
        } else if (gFace === 'L') {
          uAxis = [1, 0, 0];
          vAxis = [0, -1, 0];
        } else {
          uAxis = [0, 0, -1];
          vAxis = [0, -1, 0];
        }

        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            const isCenter = i === 0 && j === 0;
            const c3 = guidePatchLocal3D(gFace, i, j, isCenter ? 0 : SAMPLE_STEP);
            const center2D = project(c3);

            const samplePts2D = [];
            if (isCenter) {
              for (let sy = -2; sy <= 2; sy++) {
                for (let sx = -2; sx <= 2; sx++) {
                  if (sx * sx + sy * sy > 5) continue;
                  const p3 = Vec3.add(
                    c3,
                    Vec3.add(Vec3.scale(uAxis, sx * 0.082), Vec3.scale(vAxis, sy * 0.082))
                  );
                  samplePts2D.push(project(p3));
                }
              }
            } else {
              for (let sy = -1; sy <= 1; sy++) {
                for (let sx = -1; sx <= 1; sx++) {
                  const p3 = Vec3.add(
                    c3,
                    Vec3.add(Vec3.scale(uAxis, sx * 0.11), Vec3.scale(vAxis, sy * 0.11))
                  );
                  samplePts2D.push(project(p3));
                }
              }
            }

            patches.push({
              gFace,
              i,
              j,
              isCenter,
              center2D,
              samplePts2D
            });
          }
        }
      }

      return { project, patches };
    }

    // =========================================================================
    // 6. ピクセルサンプリング & 白センター飾りロゴ二峰分離
    // =========================================================================
    function sample27PatchesFromImageData(imgData, size, patches) {
      const data = imgData.data;
      const results = [];

      for (const p of patches) {
        const samples = [];
        for (const pt of p.samplePts2D) {
          const px = Math.max(0, Math.min(size - 1, Math.round(pt.x)));
          const py = Math.max(0, Math.min(size - 1, Math.round(pt.y)));
          const idx = (py * size + px) * 4;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const rgbSpan = Math.max(r, g, b) - Math.min(r, g, b);
          samples.push({ r, g, b, lum, rgbSpan });
        }

        let rgb;
        let logoDetected = false;

        if (!p.isCenter) {
          samples.sort((a, b) => a.lum - b.lum);
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          for (let k = 2; k < samples.length - 2; k++) {
            sr += samples[k].r;
            sg += samples[k].g;
            sb += samples[k].b;
            cnt++;
          }
          rgb = [sr / cnt, sg / cnt, sb / cnt];
        } else {
          const whitePlasticPts = samples.filter((s) => s.lum > 132 && s.rgbSpan < 45);
          const inkOrColorPts = samples.filter((s) => s.rgbSpan >= 50 || s.lum < 110);

          if (
            whitePlasticPts.length >= Math.ceil(samples.length * 0.28) &&
            inkOrColorPts.length >= Math.ceil(samples.length * 0.14)
          ) {
            logoDetected = inkOrColorPts.length >= 3;
            let sr = 0, sg = 0, sb = 0;
            for (const wp of whitePlasticPts) {
              sr += wp.r;
              sg += wp.g;
              sb += wp.b;
            }
            const n = whitePlasticPts.length;
            rgb = [sr / n, sg / n, sb / n];
          } else {
            samples.sort((a, b) => a.lum - b.lum);
            const lo = Math.floor(samples.length * 0.24);
            const hi = Math.ceil(samples.length * 0.88);
            let sr = 0, sg = 0, sb = 0, cnt = 0;
            for (let k = lo; k < hi; k++) {
              sr += samples[k].r;
              sg += samples[k].g;
              sb += samples[k].b;
              cnt++;
            }
            rgb = [sr / cnt, sg / cnt, sb / cnt];
          }
        }

        const rawRgb = [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2])];
        const rawLab = rgbToLab(rawRgb);

        results.push({
          gFace: p.gFace,
          i: p.i,
          j: p.j,
          isCenter: p.isCenter,
          logoDetected,
          rawRgb,
          rawLab
        });
      }

      return results;
    }

    function estimateWhiteBalanceFromPatches(patchList) {
      const neutralCandidates = patchList
        .filter((p) => p.rawLab[0] > 60 && Math.hypot(p.rawLab[1], p.rawLab[2]) < 24)
        .sort((a, b) => Math.hypot(a.rawLab[1], a.rawLab[2]) - Math.hypot(b.rawLab[1], b.rawLab[2]));

      let wbA = 0, wbB = 0;
      if (neutralCandidates.length >= 2) {
        const take = Math.min(6, neutralCandidates.length);
        for (let k = 0; k < take; k++) {
          wbA += neutralCandidates[k].rawLab[1];
          wbB += neutralCandidates[k].rawLab[2];
        }
        wbA /= take;
        wbB /= take;
      }
      return [wbA, wbB];
    }

    function estimateLivePreviewColors(raw27) {
      const wb = estimateWhiteBalanceFromPatches(raw27);
      return raw27.map((p) => classifySinglePatchColor(p.rawLab, wb).color);
    }

    function estimateSingleStepOrientation(raw27, wbShift = [0, 0]) {
      const scheme = COLOR_SCHEMES[state.schemeName];
      const cT = raw27.find((p) => p.gFace === 'T' && p.isCenter);
      const cL = raw27.find((p) => p.gFace === 'L' && p.isCenter);
      const cR = raw27.find((p) => p.gFace === 'R' && p.isCenter);

      let bestOri = VALID_CORNER_ORIENTATIONS[0];
      let minCost = Infinity;
      for (const ori of VALID_CORNER_ORIENTATIONS) {
        const cost =
          shadowAwareColorCost(cT.rawLab, scheme[ori.fT], wbShift) +
          shadowAwareColorCost(cL.rawLab, scheme[ori.fL], wbShift) +
          shadowAwareColorCost(cR.rawLab, scheme[ori.fR], wbShift);
        if (cost < minCost) {
          minCost = cost;
          bestOri = ori;
        }
      }
      return bestOri;
    }

    // =========================================================================
    // 7. 自動シャッターゲート判定 (右手系6センター同時整合による2枚目反対角認識)
    // =========================================================================
    function evaluateAutoCaptureGate(liveRaw27) {
      const scheme = COLOR_SCHEMES[state.schemeName];
      const cT = liveRaw27.find((p) => p.gFace === 'T' && p.isCenter);
      const cL = liveRaw27.find((p) => p.gFace === 'L' && p.isCenter);
      const cR = liveRaw27.find((p) => p.gFace === 'R' && p.isCenter);

      const dTL = perceptualLabDist(cT.rawLab, cL.rawLab, 0.52);
      const dTR = perceptualLabDist(cT.rawLab, cR.rawLab, 0.52);
      const dLR = perceptualLabDist(cL.rawLab, cR.rawLab, 0.52);
      const minCenterMutualDist = Math.min(dTL, dTR, dLR);
      const centersDistinct = minCenterMutualDist > 14.0;

      let mL = 0, mA = 0, mB = 0;
      for (const p of liveRaw27) {
        mL += p.rawLab[0];
        mA += p.rawLab[1];
        mB += p.rawLab[2];
      }
      mL /= 27; mA /= 27; mB /= 27;
      const centroidLab = [mL, mA, mB];

      let patchSpread = 0;
      for (const p of liveRaw27) {
        patchSpread += perceptualLabDist(p.rawLab, centroidLab, 0.48);
      }
      patchSpread /= 27;
      const cubeInsideGuide = patchSpread > 13.5;

      const liveWb = estimateWhiteBalanceFromPatches(liveRaw27);
      const liveEstOri = estimateSingleStepOrientation(liveRaw27, liveWb);

      if (state.step === 2 && state.step1Capture) {
        const s1Raw = state.step1Capture.raw27;
        const s1T = s1Raw.find((p) => p.gFace === 'T' && p.isCenter);
        const s1L = s1Raw.find((p) => p.gFace === 'L' && p.isCenter);
        const s1R = s1Raw.find((p) => p.gFace === 'R' && p.isCenter);
        const s1CentersArr = [s1T, s1L, s1R];
        const s2CentersArr = [cT, cL, cR];

        let meanDiff27 = 0;
        for (let i = 0; i < 27; i++) {
          meanDiff27 += perceptualLabDist(liveRaw27[i].rawLab, s1Raw[i].rawLab, 0.45);
        }
        meanDiff27 /= 27;

        const directCenterDists = s2CentersArr.map((c2) => {
          let minD = Infinity;
          for (const c1 of s1CentersArr) {
            const d = perceptualLabDist(c2.rawLab, c1.rawLab, 0.55);
            if (d < minD) minD = d;
          }
          return minD;
        });
        const smallestDirectCenterDist = Math.min(...directCenterDists);
        const avgDirectCenterDist = (directCenterDists[0] + directCenterDists[1] + directCenterDists[2]) / 3;

        const jointWb = estimateWhiteBalanceFromPatches([...s1Raw, ...liveRaw27]);

        const s1Costs = VALID_CORNER_ORIENTATIONS.map((ori) =>
          shadowAwareColorCost(s1T.rawLab, scheme[ori.fT], jointWb) +
          shadowAwareColorCost(s1L.rawLab, scheme[ori.fL], jointWb) +
          shadowAwareColorCost(s1R.rawLab, scheme[ori.fR], jointWb)
        );
        const s2Costs = VALID_CORNER_ORIENTATIONS.map((ori) =>
          shadowAwareColorCost(cT.rawLab, scheme[ori.fT], jointWb) +
          shadowAwareColorCost(cL.rawLab, scheme[ori.fL], jointWb) +
          shadowAwareColorCost(cR.rawLab, scheme[ori.fR], jointWb)
        );

        let bestDisjointCost = Infinity;
        let bestDisjointO2 = liveEstOri;
        let bestOverlapCost = Infinity;

        for (let i = 0; i < 24; i++) {
          const o1 = VALID_CORNER_ORIENTATIONS[i];
          const c1 = s1Costs[i];
          for (let j = 0; j < 24; j++) {
            const o2 = VALID_CORNER_ORIENTATIONS[j];
            const shared = countSharedFaces(o1, o2);
            const total = c1 + s2Costs[j];

            if (shared === 0) {
              const byCol = {};
              byCol[scheme[o1.fT]] = s1T.rawLab;
              byCol[scheme[o1.fL]] = s1L.rawLab;
              byCol[scheme[o1.fR]] = s1R.rawLab;
              byCol[scheme[o2.fT]] = cT.rawLab;
              byCol[scheme[o2.fL]] = cL.rawLab;
              byCol[scheme[o2.fR]] = cR.rawLab;
              const chW = Math.hypot(byCol.W[1] - jointWb[0], byCol.W[2] - jointWb[1]);
              const chY = Math.hypot(byCol.Y[1] - jointWb[0], byCol.Y[2] - jointWb[1]);
              const penalty = chW > chY + 8 ? 45 : 0;

              if (total + penalty < bestDisjointCost) {
                bestDisjointCost = total + penalty;
                bestDisjointO2 = o2;
              }
            } else {
              if (total < bestOverlapCost) {
                bestOverlapCost = total;
              }
            }
          }
        }

        const disjointWins = bestDisjointCost <= bestOverlapCost + 8;
        if (
          !state.step2Armed &&
          (meanDiff27 > 15 || avgDirectCenterDist > 20 || (disjointWins && smallestDirectCenterDist > 18))
        ) {
          state.step2Armed = true;
        }

        state.lastGateDiagnostics = {
          step: 2,
          step2Armed: state.step2Armed,
          minCenterMutualDist: Number(minCenterMutualDist.toFixed(1)),
          patchSpread: Number(patchSpread.toFixed(1)),
          meanDiff27: Number(meanDiff27.toFixed(1)),
          smallestDirectCenterDist: Number(smallestDirectCenterDist.toFixed(1)),
          avgDirectCenterDist: Number(avgDirectCenterDist.toFixed(1)),
          bestDisjointCost: Number(bestDisjointCost.toFixed(1)),
          bestOverlapCost: Number(bestOverlapCost.toFixed(1)),
          estStep2Orient: bestDisjointO2
        };

        if (!state.step2Armed) {
          return {
            ready: false,
            isDuplicate: true,
            estOri: liveEstOri,
            reason: '🔄 キューブを裏返してください（1枚目から回転待機中…）'
          };
        }

        const hasSameFace = smallestDirectCenterDist < 13.0 || !disjointWins;
        if (hasSameFace) {
          return {
            ready: false,
            isDuplicate: true,
            estOri: liveEstOri,
            reason: '⚠ 1枚目の面がまだ含まれています。反対側の角(裏の3面)を向けてください'
          };
        }

        if (!centersDistinct || !cubeInsideGuide) {
          return {
            ready: false,
            isDuplicate: false,
            estOri: bestDisjointO2,
            reason: 'ガイド枠の内側に反対側の3面を収めてください'
          };
        }

        return {
          ready: true,
          isDuplicate: false,
          estOri: bestDisjointO2,
          reason: '✓ 反対3面を認識！静止で自動確定します'
        };
      }

      state.lastGateDiagnostics = {
        step: state.step,
        minCenterMutualDist: Number(minCenterMutualDist.toFixed(1)),
        patchSpread: Number(patchSpread.toFixed(1)),
        estOrient: liveEstOri
      };

      if (!centersDistinct || !cubeInsideGuide) {
        return {
          ready: false,
          isDuplicate: false,
          estOri: liveEstOri,
          reason: 'ガイド枠の内側にキューブの3面全体を収めてください'
        };
      }

      return {
        ready: true,
        isDuplicate: false,
        estOri: liveEstOri,
        reason: '✓ 3面認識中 (静止で自動確定)'
      };
    }

    // =========================================================================
    // 8. 非クリップ面別照度正規化 & 最小費用流による各色9枚均衡割当
    // =========================================================================
    function normalizeFaceShading(facePatches, wbShift) {
      const ratios = [];
      let maxLinearChannel = 0.01;

      for (const p of facePatches) {
        const lr = srgbToLinear(p.rawRgb[0]);
        const lg = srgbToLinear(p.rawRgb[1]);
        const lb = srgbToLinear(p.rawRgb[2]);
        maxLinearChannel = Math.max(maxLinearChannel, lr, lg, lb);

        const lumY = Math.max(0.015, 0.2126 * lr + 0.7152 * lg + 0.0722 * lb);
        const estCol = classifySinglePatchColor(p.rawLab, wbShift).color;
        const expectedY = INTRINSIC_COLOR_Y[estCol] || 0.25;
        ratios.push(lumY / expectedY);
      }

      ratios.sort((a, b) => a - b);
      const q75 = ratios[Math.min(ratios.length - 1, Math.floor(ratios.length * 0.72))];
      const desiredGain = 0.86 / Math.max(0.22, q75);

      const nonClipCap = 0.98 / maxLinearChannel;
      const gain = Math.max(0.85, Math.min(1.65, desiredGain, Math.max(1.0, nonClipCap)));

      const normPatches = facePatches.map((p) => {
        const nr = linearToSrgb(srgbToLinear(p.rawRgb[0]) * gain);
        const ng = linearToSrgb(srgbToLinear(p.rawRgb[1]) * gain);
        const nb = linearToSrgb(srgbToLinear(p.rawRgb[2]) * gain);
        return {
          ...p,
          normRgb: [nr, ng, nb],
          normLab: rgbToLab([nr, ng, nb])
        };
      });

      return { normPatches, gain };
    }

    function solveExactBalancedAssignment(nonCenterSlots, costMatrix) {
      const N = 56;
      const SRC = 0;
      const SINK = 55;
      const adj = Array.from({ length: N }, () => []);

      function addEdge(u, v, cap, cost) {
        adj[u].push({ to: v, rev: adj[v].length, cap, cost });
        adj[v].push({ to: u, rev: adj[u].length - 1, cap: 0, cost: -cost });
      }

      for (let i = 0; i < 48; i++) {
        addEdge(SRC, 1 + i, 1, 0);
        const slot = nonCenterSlots[i];
        for (let c = 0; c < 6; c++) {
          addEdge(1 + i, 49 + c, 1, costMatrix[slot][c]);
        }
      }
      for (let c = 0; c < 6; c++) {
        addEdge(49 + c, SINK, 8, 0);
      }

      let flow = 0;
      while (flow < 48) {
        const dist = new Float64Array(N).fill(Infinity);
        const inQueue = new Uint8Array(N);
        const prevNode = new Int32Array(N).fill(-1);
        const prevEdge = new Int32Array(N).fill(-1);

        dist[SRC] = 0;
        const queue = [SRC];
        inQueue[SRC] = 1;

        for (let head = 0; head < queue.length; head++) {
          const u = queue[head];
          inQueue[u] = 0;
          for (let ei = 0; ei < adj[u].length; ei++) {
            const e = adj[u][ei];
            if (e.cap > 0 && dist[u] + e.cost < dist[e.to] - 1e-9) {
              dist[e.to] = dist[u] + e.cost;
              prevNode[e.to] = u;
              prevEdge[e.to] = ei;
              if (!inQueue[e.to]) {
                queue.push(e.to);
                inQueue[e.to] = 1;
              }
            }
          }
        }

        if (dist[SINK] === Infinity) break;

        let cur = SINK;
        while (cur !== SRC) {
          const p = prevNode[cur];
          const ei = prevEdge[cur];
          const e = adj[p][ei];
          e.cap -= 1;
          adj[cur][e.rev].cap += 1;
          cur = p;
        }
        flow += 1;
      }

      const assignedColorBySlot = {};
      for (let i = 0; i < 48; i++) {
        const slot = nonCenterSlots[i];
        let picked = 0;
        for (const e of adj[1 + i]) {
          if (e.to >= 49 && e.to <= 54 && e.cap === 0) {
            picked = e.to - 49;
            break;
          }
        }
        assignedColorBySlot[slot] = COLOR_CODES[picked];
      }
      return assignedColorBySlot;
    }

    // =========================================================================
    // 9. 20パーツ整合性 & 群論パリティ厳密最尤DPソルバー
    // =========================================================================
    function popcount12(x) {
      let c = 0;
      let v = x;
      while (v) {
        v &= v - 1;
        c++;
      }
      return c;
    }

    function solveCubieParityML(costMatrix, scheme) {
      const colIdx = { W: 0, Y: 1, G: 2, B: 3, R: 4, O: 5 };

      const cornerPieceColors = CORNER_FACE_TUPLES.map((tuple) =>
        tuple.map((f) => scheme[f])
      );

      const cornerAssignCost = Array.from({ length: 8 }, (_, s) =>
        Array.from({ length: 8 }, (_, p) => {
          const [s0, s1, s2] = CORNER_SLOTS[s];
          const [c0, c1, c2] = cornerPieceColors[p].map((c) => colIdx[c]);
          return [
            costMatrix[s0][c0] + costMatrix[s1][c1] + costMatrix[s2][c2],
            costMatrix[s1][c0] + costMatrix[s2][c1] + costMatrix[s0][c2],
            costMatrix[s2][c0] + costMatrix[s0][c1] + costMatrix[s1][c2]
          ];
        })
      );

      const C_STATES = 256 * 6;
      let cDp = new Float64Array(C_STATES).fill(Infinity);
      const cParentState = new Int32Array(8 * C_STATES).fill(-1);
      const cChoice = new Int32Array(8 * C_STATES).fill(-1);
      cDp[0] = 0;

      for (let slot = 0; slot < 8; slot++) {
        const nextDp = new Float64Array(C_STATES).fill(Infinity);
        const rowOffset = slot * C_STATES;

        for (let mask = 0; mask < 256; mask++) {
          if (popcount12(mask) !== slot) continue;
          for (let tw = 0; tw < 3; tw++) {
            for (let par = 0; par < 2; par++) {
              const curIdx = mask * 6 + tw * 2 + par;
              const baseCost = cDp[curIdx];
              if (baseCost === Infinity) continue;

              for (let p = 0; p < 8; p++) {
                if (mask & (1 << p)) continue;
                const nMask = mask | (1 << p);
                const invAdd = popcount12(mask >>> (p + 1)) & 1;
                const nPar = par ^ invAdd;

                for (let t = 0; t < 3; t++) {
                  const nTw = (tw + t) % 3;
                  const nIdx = nMask * 6 + nTw * 2 + nPar;
                  const candCost = baseCost + cornerAssignCost[slot][p][t];
                  if (candCost < nextDp[nIdx]) {
                    nextDp[nIdx] = candCost;
                    cParentState[rowOffset + nIdx] = curIdx;
                    cChoice[rowOffset + nIdx] = p * 3 + t;
                  }
                }
              }
            }
          }
        }
        cDp = nextDp;
      }

      const edgePieceColors = EDGE_FACE_TUPLES.map((tuple) =>
        tuple.map((f) => scheme[f])
      );

      const edgeAssignCost = Array.from({ length: 12 }, (_, s) =>
        Array.from({ length: 12 }, (_, p) => {
          const [s0, s1] = EDGE_SLOTS[s];
          const [c0, c1] = edgePieceColors[p].map((c) => colIdx[c]);
          return [
            costMatrix[s0][c0] + costMatrix[s1][c1],
            costMatrix[s1][c0] + costMatrix[s0][c1]
          ];
        })
      );

      const E_STATES = 4096 * 4;
      let eDp = new Float64Array(E_STATES).fill(Infinity);
      const eParentState = new Int32Array(12 * E_STATES).fill(-1);
      const eChoice = new Int32Array(12 * E_STATES).fill(-1);
      eDp[0] = 0;

      for (let slot = 0; slot < 12; slot++) {
        const nextDp = new Float64Array(E_STATES).fill(Infinity);
        const rowOffset = slot * E_STATES;

        for (let mask = 0; mask < 4096; mask++) {
          if (popcount12(mask) !== slot) continue;
          for (let fl = 0; fl < 2; fl++) {
            for (let par = 0; par < 2; par++) {
              const curIdx = mask * 4 + fl * 2 + par;
              const baseCost = eDp[curIdx];
              if (baseCost === Infinity) continue;

              for (let p = 0; p < 12; p++) {
                if (mask & (1 << p)) continue;
                const nMask = mask | (1 << p);
                const invAdd = popcount12(mask >>> (p + 1)) & 1;
                const nPar = par ^ invAdd;

                for (let f = 0; f < 2; f++) {
                  const nFl = fl ^ f;
                  const nIdx = nMask * 4 + nFl * 2 + nPar;
                  const candCost = baseCost + edgeAssignCost[slot][p][f];
                  if (candCost < nextDp[nIdx]) {
                    nextDp[nIdx] = candCost;
                    eParentState[rowOffset + nIdx] = curIdx;
                    eChoice[rowOffset + nIdx] = p * 2 + f;
                  }
                }
              }
            }
          }
        }
        eDp = nextDp;
      }

      const fullCornerMask = 255;
      const fullEdgeMask = 4095;
      const evenTotal = cDp[fullCornerMask * 6 + 0 * 2 + 0] + eDp[fullEdgeMask * 4 + 0 * 2 + 0];
      const oddTotal = cDp[fullCornerMask * 6 + 0 * 2 + 1] + eDp[fullEdgeMask * 4 + 0 * 2 + 1];
      const bestParity = evenTotal <= oddTotal ? 0 : 1;

      const board = new Array(54).fill('?');
      for (const f of FACE_ORDER) {
        board[FACE_OFFSET[f] + 4] = scheme[f];
      }

      let curC = fullCornerMask * 6 + 0 * 2 + bestParity;
      for (let slot = 7; slot >= 0; slot--) {
        const ch = cChoice[slot * C_STATES + curC];
        const p = Math.floor(ch / 3);
        const t = ch % 3;
        const [s0, s1, s2] = CORNER_SLOTS[slot];
        const [col0, col1, col2] = cornerPieceColors[p];
        if (t === 0) {
          board[s0] = col0; board[s1] = col1; board[s2] = col2;
        } else if (t === 1) {
          board[s1] = col0; board[s2] = col1; board[s0] = col2;
        } else {
          board[s2] = col0; board[s0] = col1; board[s1] = col2;
        }
        curC = cParentState[slot * C_STATES + curC];
      }

      let curE = fullEdgeMask * 4 + 0 * 2 + bestParity;
      for (let slot = 11; slot >= 0; slot--) {
        const ch = eChoice[slot * E_STATES + curE];
        const p = Math.floor(ch / 2);
        const f = ch % 2;
        const [s0, s1] = EDGE_SLOTS[slot];
        const [col0, col1] = edgePieceColors[p];
        if (f === 0) {
          board[s0] = col0; board[s1] = col1;
        } else {
          board[s1] = col0; board[s0] = col1;
        }
        curE = eParentState[slot * E_STATES + curE];
      }

      return board;
    }

    // =========================================================================
    // 10. 全6面 (54マス) グローバル自動キャリブレーション & ピン留め連動再計算
    // =========================================================================
    function solveFullCubeCalibration() {
      if (!state.step1Capture || !state.step2Capture) return;

      const scheme = COLOR_SCHEMES[state.schemeName];
      const s1Raw = state.step1Capture.raw27;
      const s2Raw = state.step2Capture.raw27;

      const s1Centers = {
        T: s1Raw.find((p) => p.gFace === 'T' && p.isCenter),
        L: s1Raw.find((p) => p.gFace === 'L' && p.isCenter),
        R: s1Raw.find((p) => p.gFace === 'R' && p.isCenter)
      };
      const s2Centers = {
        T: s2Raw.find((p) => p.gFace === 'T' && p.isCenter),
        L: s2Raw.find((p) => p.gFace === 'L' && p.isCenter),
        R: s2Raw.find((p) => p.gFace === 'R' && p.isCenter)
      };

      const [wbA, wbB] = estimateWhiteBalanceFromPatches([...s1Raw, ...s2Raw]);
      state.wbShift = [wbA, wbB];

      const evalOrientPairCost = (o1, o2) => {
        const byCol = {};
        byCol[scheme[o1.fT]] = s1Centers.T.rawLab;
        byCol[scheme[o1.fL]] = s1Centers.L.rawLab;
        byCol[scheme[o1.fR]] = s1Centers.R.rawLab;
        byCol[scheme[o2.fT]] = s2Centers.T.rawLab;
        byCol[scheme[o2.fL]] = s2Centers.L.rawLab;
        byCol[scheme[o2.fR]] = s2Centers.R.rawLab;

        let cost = 0;
        for (const col of COLOR_CODES) {
          cost += shadowAwareColorCost(byCol[col], col, state.wbShift);
        }

        const cW = Math.hypot(byCol.W[1] - wbA, byCol.W[2] - wbB);
        const cY = Math.hypot(byCol.Y[1] - wbA, byCol.Y[2] - wbB);
        if (cW > cY) cost += 60;
        if (byCol.G[1] - wbA > 8) cost += 45;
        if (byCol.B[2] - wbB > 8) cost += 45;
        return cost;
      };

      let bestPair = null;
      let minOrientCost = Infinity;
      for (const o1 of VALID_CORNER_ORIENTATIONS) {
        for (const o2 of getOppositeRightHandedOrientations(o1)) {
          const c = evalOrientPairCost(o1, o2);
          if (c < minOrientCost) {
            minOrientCost = c;
            bestPair = { o1, o2 };
          }
        }
      }

      const { o1, o2 } = bestPair;

      const gainsLog = [];
      const slotPatch = new Array(54);

      for (const [stepTag, rawList, ori] of [
        ['1', s1Raw, o1],
        ['2', s2Raw, o2]
      ]) {
        for (const gFace of ['T', 'L', 'R']) {
          const face9 = rawList.filter((p) => p.gFace === gFace);
          const { normPatches, gain } = normalizeFaceShading(face9, state.wbShift);
          gainsLog.push(`${stepTag}_${gFace}:×${gain.toFixed(2)}`);
          for (const np of normPatches) {
            const slot = mapGuidePatchToSlot(ori, np.gFace, np.i, np.j);
            slotPatch[slot] = np;
          }
        }
      }

      state.slotNormLabs = slotPatch.map((p) => p.normLab);

      const anchors = {};
      for (const f of FACE_ORDER) {
        const col = scheme[f];
        const cLab = slotPatch[FACE_OFFSET[f] + 4].normLab;
        const cChroma = Math.hypot(cLab[1] - wbA, cLab[2] - wbB);
        const proto = [PROTO_LAB[col][0], PROTO_LAB[col][1] + wbA, PROTO_LAB[col][2] + wbB];

        if (col === 'W') {
          anchors[col] = cChroma < 24 && cLab[0] > 58 ? cLab.slice() : proto;
        } else {
          const healthy =
            cChroma > 24 &&
            perceptualLabDist([cLab[0], cLab[1] - wbA, cLab[2] - wbB], PROTO_LAB[col], 0.30) < 42;
          if (healthy) {
            anchors[col] = cLab.slice();
          } else {
            const highConf = slotPatch
              .filter((p) => {
                const adj = [p.normLab[0], p.normLab[1] - wbA, p.normLab[2] - wbB];
                return Math.hypot(adj[1], adj[2]) > 28 && perceptualLabDist(adj, PROTO_LAB[col], 0.32) < 34;
              })
              .map((p) => p.normLab);

            if (highConf.length >= 2) {
              let sL = 0, sA = 0, sB = 0;
              for (const lab of highConf) { sL += lab[0]; sA += lab[1]; sB += lab[2]; }
              anchors[col] = [sL / highConf.length, sA / highConf.length, sB / highConf.length];
            } else {
              anchors[col] = [
                cLab[0] * 0.35 + proto[0] * 0.65,
                cLab[1] * 0.30 + proto[1] * 0.70,
                cLab[2] * 0.30 + proto[2] * 0.70
              ];
            }
          }
        }
      }

      const centerSlotSet = new Set(FACE_ORDER.map((f) => FACE_OFFSET[f] + 4));
      const nonCenterSlots = [];
      for (let s = 0; s < 54; s++) {
        if (!centerSlotSet.has(s)) nonCenterSlots.push(s);
      }

      let costMatrix = Array.from({ length: 54 }, () => new Float64Array(6));
      let stage1Map = {};

      for (let iter = 0; iter < 2; iter++) {
        for (let s = 0; s < 54; s++) {
          const lab = slotPatch[s].normLab;
          for (let ci = 0; ci < 6; ci++) {
            const col = COLOR_CODES[ci];
            costMatrix[s][ci] = perceptualLabDist(lab, anchors[col], col === 'W' || col === 'Y' ? 0.50 : 0.38);
          }
        }
        stage1Map = solveExactBalancedAssignment(nonCenterSlots, costMatrix);

        for (let ci = 0; ci < 6; ci++) {
          const col = COLOR_CODES[ci];
          const members = nonCenterSlots
            .filter((s) => stage1Map[s] === col)
            .sort((a, b) => costMatrix[a][ci] - costMatrix[b][ci])
            .slice(0, 6);

          if (members.length >= 3) {
            let sL = anchors[col][0] * 1.5;
            let sA = anchors[col][1] * 1.5;
            let sB = anchors[col][2] * 1.5;
            let wSum = 1.5;
            for (const s of members) {
              const lab = slotPatch[s].normLab;
              sL += lab[0]; sA += lab[1]; sB += lab[2]; wSum += 1;
            }
            anchors[col] = [sL / wSum, sA / wSum, sB / wSum];
          }
        }
      }

      for (let s = 0; s < 54; s++) {
        const lab = slotPatch[s].normLab;
        for (let ci = 0; ci < 6; ci++) {
          const col = COLOR_CODES[ci];
          costMatrix[s][ci] = perceptualLabDist(lab, anchors[col], col === 'W' || col === 'Y' ? 0.50 : 0.38);
        }
      }
      stage1Map = solveExactBalancedAssignment(nonCenterSlots, costMatrix);
      state.calibratedAnchorsLab = anchors;
      state.manualEdits = {};

      const stage1Board = new Array(54);
      for (const f of FACE_ORDER) {
        stage1Board[FACE_OFFSET[f] + 4] = scheme[f];
      }
      for (const s of nonCenterSlots) {
        stage1Board[s] = stage1Map[s];
      }

      const stage2Board = solveCubieParityML(costMatrix, scheme);

      const repaired = [];
      for (let s = 0; s < 54; s++) {
        if (stage1Board[s] !== stage2Board[s]) {
          repaired.push({ slot: s, from: stage1Board[s], to: stage2Board[s] });
        }
      }

      state.stage1Colors = stage1Board;
      state.stage2Colors = stage2Board;
      state.repairedSlots = repaired;
      state.detectedColors = (state.useCubieSolver ? stage2Board : stage1Board).slice();

      state.lastDebugPayload = {
        timestamp: new Date().toISOString(),
        mode: state.mode,
        scheme: state.schemeName,
        autoCapture: state.autoCapture,
        guideParams: {
          scale: state.guideScale,
          elevDeg: state.cameraElevDeg,
          cameraDist: state.cameraDist
        },
        gateDiagnosticsAtCapture: state.lastGateDiagnostics,
        resolvedOrient: {
          step1: o1,
          step2: o2
        },
        wbShift: [Number(wbA.toFixed(2)), Number(wbB.toFixed(2))],
        gainsLog,
        step1CentersRgb: ['T', 'L', 'R'].map((g) => ({
          g,
          rgb: s1Centers[g].rawRgb,
          logo: s1Centers[g].logoDetected
        })),
        step2CentersRgb: ['T', 'L', 'R'].map((g) => ({
          g,
          rgb: s2Centers[g].rawRgb,
          logo: s2Centers[g].logoDetected
        })),
        step1Raw27Rgb: s1Raw.map((p) => p.rawRgb),
        step2Raw27Rgb: s2Raw.map((p) => p.rawRgb),
        stage1Colors: stage1Board.join(''),
        stage2Colors: stage2Board.join(''),
        repairedCount: repaired.length,
        repairedSlots: repaired
      };
    }

    // =========================================================================
    // 11. スキャン確定・やり直し・リセット制御
    // =========================================================================
    function executeCapture() {
      if (!latestLiveRaw27) {
        showToast('まだ映像フレームが読み込まれていません', 'error');
        return;
      }

      const gate = evaluateAutoCaptureGate(latestLiveRaw27);
      if (!gate.ready) return showToast(gate.reason, "error");
      const snapshot = latestLiveRaw27.map((p) => ({
        ...p,
        rawRgb: p.rawRgb.slice(),
        rawLab: p.rawLab.slice()
      }));

      if (state.step === 1 || state.step === 3) {
        state.step1Capture = { raw27: snapshot };
        state.step2Capture = null;
        state.step2Armed = false;
        state.manualEdits = {};
        state.stage1Colors = null;
        state.stage2Colors = null;
        state.repairedSlots = [];
        state.slotNormLabs = null;
        state.calibratedAnchorsLab = null;
        state.detectedColors = new Array(54).fill('?');

        const wb = estimateWhiteBalanceFromPatches(snapshot);
        const previewCols = estimateLivePreviewColors(snapshot);
        const tempOri = estimateSingleStepOrientation(snapshot, wb);
        snapshot.forEach((p, idx) => {
          const slot = mapGuidePatchToSlot(tempOri, p.gFace, p.i, p.j);
          state.detectedColors[slot] = previewCols[idx];
        });

        state.step = 2;
        state.stabilityScore = 0;
        state.rawFrameHistory = [];
        state.cooldownUntil = performance.now() + 850;

        updateStepUI();
        render2DNet();
        updateValidityAndSolverUI();
        showToast('Step 1 (表の3面) を記録しました。裏返して反対側の3面を向けてください', 'info');
      } else if (state.step === 2) {
        state.step2Capture = { raw27: snapshot };
        solveFullCubeCalibration();

        state.step = 3;
        state.stabilityScore = 0;
        state.rawFrameHistory = [];
        state.cooldownUntil = performance.now() + 1000;

        updateStepUI();
        render2DNet();
        updateValidityAndSolverUI();
        document.getElementById('handoff').scrollIntoView({block:'start',behavior:'smooth'});
        showToast(
          state.repairedSlots.length > 0
            ? `全6面統合完了！パーツ整合性から ${state.repairedSlots.length} マスを自動修復しました`
            : '全6面スキャン完了！物理整合100%クリア',
          'success'
        );
      }
    }

    function retakeStep2Only() {
      if (!state.step1Capture) return;
      state.step2Capture = null;
      state.step = 2;
      state.step2Armed = true;
      state.manualEdits = {};
      state.stage1Colors = null;
      state.stage2Colors = null;
      state.repairedSlots = [];
      state.stabilityScore = 0;
      state.rawFrameHistory = [];
      state.cooldownUntil = performance.now() + 700;

      state.detectedColors = new Array(54).fill('?');
      const wb = estimateWhiteBalanceFromPatches(state.step1Capture.raw27);
      const previewCols = estimateLivePreviewColors(state.step1Capture.raw27);
      const tempOri = estimateSingleStepOrientation(state.step1Capture.raw27, wb);
      state.step1Capture.raw27.forEach((p, idx) => {
        const slot = mapGuidePatchToSlot(tempOri, p.gFace, p.i, p.j);
        state.detectedColors[slot] = previewCols[idx];
      });

      updateStepUI();
      render2DNet();
      updateValidityAndSolverUI();
      showToast('1枚目を保持したまま、2枚目の待機に戻りました', 'info');
    }

    function resetAllScan() {
      state.step = 1;
      state.step1Capture = null;
      state.step2Capture = null;
      state.step2Armed = false;
      state.stabilityScore = 0;
      state.rawFrameHistory = [];
      state.detectedColors = new Array(54).fill('?');
      state.manualEdits = {};
      state.stage1Colors = null;
      state.stage2Colors = null;
      state.repairedSlots = [];
      state.slotNormLabs = null;
      state.calibratedAnchorsLab = null;
      state.lastDebugPayload = null;
      state.cooldownUntil = performance.now() + 500;

      updateStepUI();
      render2DNet();
      updateValidityAndSolverUI();
    }

    // =========================================================================
    // 12. 仮想3D光学シミュレーター (スクランブル & 照明・白ロゴ再現)
    // =========================================================================
    function initSolvedSimCube() {
      const scheme = COLOR_SCHEMES[state.schemeName];
      const arr = new Array(54);
      for (const f of FACE_ORDER) {
        for (let k = 0; k < 9; k++) arr[FACE_OFFSET[f] + k] = scheme[f];
      }
      state.sim.trueColors = arr;
    }

    function applyFaceQuarterTurnCW(board, face) {
      const next = board.slice();
      const o = FACE_OFFSET[face];
      const rot9 = [6, 3, 0, 7, 4, 1, 8, 5, 2];
      for (let k = 0; k < 9; k++) next[o + k] = board[o + rot9[k]];

      const b = FACE_BASIS[face];
      for (const adjFace of FACE_ORDER) {
        if (adjFace === face) continue;
        const ab = FACE_BASIS[adjFace];
        if (Math.abs(Vec3.dot(ab.n, b.n)) > 0.5) continue;

        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            const p3 = Vec3.add(
              ab.n,
              Vec3.add(Vec3.scale(ab.down, (r * 2) / 3), Vec3.scale(ab.right, (c * 2) / 3))
            );
            if (Vec3.dot(p3, b.n) < 0.5) continue;

            const rotN = Vec3.cross(ab.n, b.n);
            // A quarter turn preserves the coordinate parallel to the axis.
            const rotP = Vec3.add(Vec3.cross(p3, b.n), Vec3.scale(b.n, Vec3.dot(p3, b.n)));
            let dstFace = adjFace;
            for (const cand of FACE_ORDER) {
              if (Vec3.eq(FACE_BASIS[cand].n, rotN)) {
                dstFace = cand;
                break;
              }
            }
            const srcSlot = FACE_OFFSET[adjFace] + (r + 1) * 3 + (c + 1);
            const dstSlot = facePosToSlotIndex(dstFace, rotP);
            next[dstSlot] = board[srcSlot];
          }
        }
      }
      return next;
    }

    function scrambleSimCube() {
      initSolvedSimCube();
      let b = state.sim.trueColors;
      for (let m = 0; m < 22; m++) {
        const f = FACE_ORDER[Math.floor(Math.random() * 6)];
        const turns = 1 + Math.floor(Math.random() * 3);
        for (let t = 0; t < turns; t++) {
          b = applyFaceQuarterTurnCW(b, f);
        }
      }
      state.sim.trueColors = b;
    }

    function renderSimulatorToCanvas(ctx, size) {
      ctx.fillStyle = '#090f1d';
      ctx.fillRect(0, 0, size, size);

      const baseOrient =
        state.sim.poseStep === 1 ? SIM_DEFAULT_PAIR.step1 : SIM_DEFAULT_PAIR.step2;
      const orient = getCyclicOrientations(baseOrient)[state.sim.twistIdx % 3];

      const nT = FACE_BASIS[orient.fT].n;
      const nL = FACE_BASIS[orient.fL].n;
      const nR = FACE_BASIS[orient.fR].n;

      const worldToLocal = (w) => [
        Vec3.dot(w, nR),
        Vec3.dot(w, nT),
        Vec3.dot(w, nL)
      ];

      const project = createPerspectiveProjector(size, state.sim.userYaw, state.sim.userPitch);
      const lighting = state.sim.lighting;

      let lightMul = [1.0, 1.0, 1.0];
      if (lighting === 'warm') lightMul = [1.14, 0.91, 0.68];
      if (lighting === 'glare') lightMul = [1.12, 0.90, 0.70];

      const faceShade = {
        T: 1.02,
        L: lighting === 'shadow' ? 0.68 : lighting === 'glare' ? 0.72 : 0.88,
        R: lighting === 'shadow' ? 0.44 : lighting === 'glare' ? 0.50 : 0.76
      };

      const polys = [];

      for (const worldFace of FACE_ORDER) {
        const fb = FACE_BASIS[worldFace];
        const localN = worldToLocal(fb.n);
        let gTag = null;
        if (localN[1] > 0.8) gTag = 'T';
        else if (localN[2] > 0.8) gTag = 'L';
        else if (localN[0] > 0.8) gTag = 'R';
        if (!gTag) continue;

        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            const slot = FACE_OFFSET[worldFace] + (r + 1) * 3 + (c + 1);
            const colCode = state.sim.trueColors[slot];
            const baseRgb = PROTO_SRGB[colCode];

            const centerW = Vec3.add(
              fb.n,
              Vec3.add(Vec3.scale(fb.down, (r * 2) / 3), Vec3.scale(fb.right, (c * 2) / 3))
            );

            const halfTile = 1 / 3;
            const halfSticker = 0.295;

            const makeQuad2D = (half) => {
              const cornersW = [
                Vec3.add(centerW, Vec3.add(Vec3.scale(fb.down, -half), Vec3.scale(fb.right, -half))),
                Vec3.add(centerW, Vec3.add(Vec3.scale(fb.down, -half), Vec3.scale(fb.right, half))),
                Vec3.add(centerW, Vec3.add(Vec3.scale(fb.down, half), Vec3.scale(fb.right, half))),
                Vec3.add(centerW, Vec3.add(Vec3.scale(fb.down, half), Vec3.scale(fb.right, -half)))
              ];
              return cornersW.map((w) => project(worldToLocal(w)));
            };

            const tile2D = makeQuad2D(halfTile);
            const sticker2D = makeQuad2D(halfSticker);
            const center2D = project(worldToLocal(centerW));

            const shade = faceShade[gTag] || 0.8;
            let rr = baseRgb[0] * lightMul[0] * shade;
            let gg = baseRgb[1] * lightMul[1] * shade;
            let bb = baseRgb[2] * lightMul[2] * shade;

            if (lighting === 'glare' && !(r === 0 && c === 0)) {
              if ((gTag === 'T' && r === 0 && c === 1) || (gTag === 'L' && r === -1 && c === 0)) {
                rr = rr * 0.45 + 155;
                gg = gg * 0.45 + 145;
                bb = bb * 0.45 + 120;
              }
            }

            const fillRgb = `rgb(${Math.min(255, Math.round(rr))}, ${Math.min(255, Math.round(gg))}, ${Math.min(255, Math.round(bb))})`;
            const isWhiteLogoCenter =
              state.sim.whiteLogo && r === 0 && c === 0 && colCode === 'W';

            polys.push({
              depth: center2D.depth,
              tile2D,
              sticker2D,
              center2D,
              fillRgb,
              isWhiteLogoCenter
            });
          }
        }
      }

      polys.sort((a, b) => b.depth - a.depth);

      for (const poly of polys) {
        ctx.beginPath();
        poly.tile2D.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.closePath();
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        ctx.beginPath();
        poly.sticker2D.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.closePath();
        ctx.fillStyle = poly.fillRgb;
        ctx.fill();

        if (poly.isWhiteLogoCenter && poly.center2D) {
          ctx.save();
          ctx.fillStyle = '#f97316';
          ctx.font = 'bold 12px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('QiYi', poly.center2D.x, poly.center2D.y);
          ctx.restore();
        }
      }
    }

    // =========================================================================
    // 13. ARパースペクティブガイド・2D展開図・3Dツイン・CIELABプロット描画
    // =========================================================================
    function drawARGuideOverlay(ctx, size, guide, raw27, gateReady = false) {
      const { project, patches } = guide;

      const vCenter = project([1, 1, 1]);
      const vTopBack = project([-1, 1, -1]);
      const vTopLeft = project([-1, 1, 1]);
      const vTopRight = project([1, 1, -1]);
      const vBotLeft = project([-1, -1, 1]);
      const vBotCenter = project([1, -1, 1]);
      const vBotRight = project([1, -1, -1]);

      const hexPts = [vTopBack, vTopRight, vBotRight, vBotCenter, vBotLeft, vTopLeft];
      ctx.save();
      ctx.beginPath();
      hexPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = state.duplicateCenterWarning
        ? 'rgba(251, 191, 36, 0.92)'
        : gateReady
        ? 'rgba(52, 211, 153, 0.95)'
        : 'rgba(56, 189, 248, 0.9)';
      ctx.stroke();

      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      for (const t of [-1 / 3, 1 / 3]) {
        let a = project([t, 1, -1]), b = project([t, 1, 1]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        a = project([-1, 1, t]); b = project([1, 1, t]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();

        a = project([t, -1, 1]); b = project([t, 1, 1]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        a = project([-1, t, 1]); b = project([1, t, 1]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();

        a = project([1, -1, t]); b = project([1, 1, t]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        a = project([1, t, -1]); b = project([1, t, 1]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = gateReady ? 'rgba(52, 211, 153, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      for (const target of [vTopLeft, vTopRight, vBotCenter]) {
        ctx.beginPath();
        ctx.moveTo(vCenter.x, vCenter.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      }

      if (raw27) {
        patches.forEach((p, idx) => {
          const sample = raw27[idx];
          const [r, g, b] = sample.rawRgb;
          const radius = p.isCenter ? 7.5 : 4.5;

          ctx.beginPath();
          ctx.arc(p.center2D.x, p.center2D.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fill();
          ctx.lineWidth = p.isCenter ? 2 : 1.2;
          ctx.strokeStyle = p.isCenter ? (gateReady ? '#34d399' : '#38bdf8') : '#0f172a';
          ctx.stroke();

          if (p.isCenter && sample.logoDetected) {
            ctx.font = 'bold 10px Inter, sans-serif';
            ctx.fillStyle = '#fde047';
            ctx.textAlign = 'center';
            ctx.fillText('ロゴ除去OK', p.center2D.x, p.center2D.y - 12);
          }
        });
      }

      ctx.beginPath();
      ctx.arc(vCenter.x, vCenter.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = gateReady ? '#34d399' : '#38bdf8';
      ctx.fill();
      ctx.restore();
    }

    function initManualPalette() {
      const wrap = document.getElementById('manualPalette');
      wrap.innerHTML = '';
      for (const col of COLOR_CODES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.col = col;
        btn.title = `${COLOR_META[col].ja} (${col}) でタップ修正`;
        btn.className = `w-6 h-6 rounded-lg text-[10px] font-bold transition flex items-center justify-center ${
          state.selectedBrushColor === col ? 'ring-2 ring-sky-400 scale-105' : 'opacity-75 hover:opacity-100'
        }`;
        btn.style.backgroundColor = COLOR_META[col].hex;
        btn.style.color = COLOR_META[col].text;
        btn.textContent = COLOR_META[col].ja;
        btn.addEventListener('click', () => {
          state.selectedBrushColor = col;
          initManualPalette();
        });
        wrap.appendChild(btn);
      }
    }

    function render2DNet() {
      const container = document.getElementById('netContainer');
      const repairedSet = new Set(
        state.useCubieSolver ? state.repairedSlots.map((r) => r.slot) : []
      );

      const layout = [
        [null, 'U', null, null],
        ['L', 'F', 'R', 'B'],
        [null, 'D', null, null]
      ];

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-4 gap-2 select-none';

      for (const row of layout) {
        for (const face of row) {
          const faceBox = document.createElement('div');
          if (!face) {
            faceBox.className = 'w-[74px] h-[74px]';
            grid.appendChild(faceBox);
            continue;
          }

          faceBox.className = 'w-[74px] h-[74px] grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800';
          const base = FACE_OFFSET[face];

          for (let k = 0; k < 9; k++) {
            const slot = base + k;
            const col = state.detectedColors[slot] || '?';
            const meta = COLOR_META[col] || COLOR_META['?'];
            const isCenter = k === 4;
            const isEdited = state.manualEdits[slot] !== undefined;
            const isRepaired = !isEdited && repairedSet.has(slot);

            const ringClass = isRepaired ? 'ring-2 ring-sky-400' : '';

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = `rounded-[4px] flex items-center justify-center text-[9px] leading-none font-bold transition relative ${ringClass}`;
            cell.style.backgroundColor = meta.hex;
            cell.style.color = meta.text;

            if (isCenter) {
              cell.textContent = face;
              cell.title = `${face}センター`;
            } else if (isRepaired) {
              cell.textContent = '✦';
              const rep = state.repairedSlots.find((r) => r.slot === slot);
              cell.title = rep ? `パーツ整合修復: ${rep.from} → ${rep.to}` : '修復済';
            } else if (col === '?') {
              cell.textContent = '·';
            }

            if (!isCenter) {
              cell.addEventListener('click', () => {
                state.manualEdits[slot] = state.selectedBrushColor;
                state.detectedColors[slot] = state.selectedBrushColor;
                if (state.lastDebugPayload) {
                  state.lastDebugPayload.editedColors = state.detectedColors.join('');
                }
                render2DNet();
                updateValidityAndSolverUI();
              });
            }

            faceBox.appendChild(cell);
          }
          grid.appendChild(faceBox);
        }
      }

      container.innerHTML = '';
      container.appendChild(grid);
    }

    function checkPhysicalBoardValidity(colors) {
      if (colors.includes('?')) {
        const scanned = colors.filter((c) => c !== '?').length;
        return { scanned, ok: false, msg: `スキャン中 (${scanned}/54)` };
      }

      const counts = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
      for (const c of colors) counts[c] = (counts[c] || 0) + 1;
      for (const c of COLOR_CODES) {
        if (counts[c] !== 9) {
          return { scanned: 54, ok: false, msg: `枚数不均衡 (${COLOR_META[c].ja}:${counts[c]})` };
        }
      }

      const scheme = COLOR_SCHEMES[state.schemeName];
      const validCorners = new Set(
        CORNER_FACE_TUPLES.map((t) => t.map((f) => scheme[f]).slice().sort().join(''))
      );
      const seenCorners = new Set();
      for (const slots of CORNER_SLOTS) {
        const key = slots.map((s) => colors[s]).sort().join('');
        if (!validCorners.has(key) || seenCorners.has(key)) {
          return { scanned: 54, ok: false, msg: 'コーナー配色矛盾あり' };
        }
        seenCorners.add(key);
      }

      const validEdges = new Set(
        EDGE_FACE_TUPLES.map((t) => t.map((f) => scheme[f]).slice().sort().join(''))
      );
      const seenEdges = new Set();
      for (const slots of EDGE_SLOTS) {
        const key = slots.map((s) => colors[s]).sort().join('');
        if (!validEdges.has(key) || seenEdges.has(key)) {
          return { scanned: 54, ok: false, msg: 'エッジ配色矛盾あり' };
        }
        seenEdges.add(key);
      }

      return { scanned: 54, ok: true, msg: '20パーツ物理整合 OK' };
    }

    function updateValidityAndSolverUI() {
      const complete=state.step===3
      const begin=document.getElementById('begin'),note=document.getElementById('scanNote')
      document.getElementById('results').hidden=!complete
      document.getElementById('handoff').hidden=!complete
      begin.hidden=true
      begin.removeAttribute("href")
      if(complete){
        try{
          const cube=fromScan(state.detectedColors,state.schemeName)
          begin.textContent='このキューブの解き方を始める'
          begin.href='../practice/?cube='+cube.key
          begin.hidden=false
          note.textContent='展開図と実物を確認して、黄色を上、青を手前に持ってください。'
        }catch{
          note.textContent=state.schemeName!=='western'?'レッスンは世界標準配色専用です。':'展開図の色を直すか、撮り直してください。'
        }
      }
      const badge = document.getElementById('validityBadge');
      const summary = document.getElementById('cubieSolverSummary');
      const btnSolver = document.getElementById('btnToggleCubieSolver');
      const simBadge = document.getElementById('simAccuracyBadge');

      btnSolver.textContent = `パーツ再計算: ${state.useCubieSolver ? 'ON' : 'OFF'}`;
      btnSolver.className = state.useCubieSolver
        ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/20 border border-sky-400/50 text-sky-200 transition'
        : 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 transition';

      const check = checkPhysicalBoardValidity(state.detectedColors);
      if (check.scanned < 54) {
        badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700';
        badge.textContent = check.msg;
      } else if (check.ok) {
        badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        badge.textContent = `✓ ${check.msg}`;
      } else {
        badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40';
        badge.textContent = `⚠ ${check.msg}`;
      }

      if (state.stage2Colors) {
        if (state.useCubieSolver) {
          summary.textContent =
            state.repairedSlots.length > 0
              ? `群論パリティ＆20パーツ最尤DPにより、照明・グレアで誤認された ${state.repairedSlots.length} マス（✦水色枠）を自動修復しました。`
              : '色クラスタリング単独（Stage 1）の時点で全20パーツ・パリティ整合を100%満たしています。';
        } else {
          summary.textContent = 'パーツ再計算 OFF（各色9枚均衡割当 Stage 1 の結果を表示中）。';
        }
      }

      if (state.mode === 'sim') {
        simBadge.classList.remove('hidden');
        if (!state.detectedColors.includes('?')) {
          let match = 0;
          for (let i = 0; i < 54; i++) {
            if (state.detectedColors[i] === state.sim.trueColors[i]) match++;
          }
          simBadge.textContent = `真値一致: ${match}/54 (${Math.round((match / 54) * 100)}%)`;
        } else {
          simBadge.textContent = `真値一致: --/54`;
        }
      } else {
        simBadge.classList.add('hidden');
      }
    }

    function updateStepUI() {
      const b1 = document.getElementById('badgeStep1');
      const b2 = document.getElementById('badgeStep2');
      const inst = document.getElementById('stepInstructionText');
      const btnCap = document.getElementById('btnManualCapture');
      const btnRetake2 = document.getElementById('btnRetakeStep2');

      if (state.step === 1) {
        b1.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950';
        b2.className = 'px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700';
        btnCap.textContent = '📸 この3面を確定 (1/2)';
        btnRetake2.classList.add('hidden');
        inst.textContent = '任意の角(3面)を六角形・Y字ガイドに合わせてください';
      } else if (state.step === 2) {
        b1.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        b2.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950';
        btnCap.textContent = '📸 反対の3面を確定 (2/2)';
        btnRetake2.classList.add('hidden');
        inst.textContent = 'キューブを裏返し、反対側の角(裏の3面)を向けて静止してください';
      } else {
        b1.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        b2.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        btnCap.textContent = '📸 新規1枚目として再撮';
        btnRetake2.classList.remove('hidden');
        inst.textContent = '全6面統合完了！「2枚目だけ再撮」または展開図タップで微調整できます';
      }
    }

    function render3DTwin() {
      const canvas = document.getElementById('twinCanvas');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const yaw = state.twinRot.yaw;
      const pitch = state.twinRot.pitch;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);

      const rot3 = (p) => {
        const x1 = p[0] * cy - p[2] * sy;
        const z1 = p[0] * sy + p[2] * cy;
        const y2 = p[1] * cp - z1 * sp;
        const z2 = p[1] * sp + z1 * cp;
        return [x1, y2, z2];
      };

      const camZ = 4.5;
      const focal = Math.min(w, h) * 0.92;
      const proj = (p) => {
        const r = rot3(p);
        const z = camZ - r[2];
        return {
          x: w * 0.5 + (r[0] / z) * focal,
          y: h * 0.52 - (r[1] / z) * focal,
          z
        };
      };

      const quads = [];
      for (const face of FACE_ORDER) {
        const fb = FACE_BASIS[face];
        const rn = rot3(fb.n);
        if (rn[2] < -0.15) continue;

        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            const slot = FACE_OFFSET[face] + (r + 1) * 3 + (c + 1);
            const col = state.detectedColors[slot] || '?';
            const hex = (COLOR_META[col] || COLOR_META['?']).hex;
            const ctr = Vec3.add(
              fb.n,
              Vec3.add(Vec3.scale(fb.down, (r * 2) / 3), Vec3.scale(fb.right, (c * 2) / 3))
            );
            const hs = 0.295;
            const pts = [
              Vec3.add(ctr, Vec3.add(Vec3.scale(fb.down, -hs), Vec3.scale(fb.right, -hs))),
              Vec3.add(ctr, Vec3.add(Vec3.scale(fb.down, -hs), Vec3.scale(fb.right, hs))),
              Vec3.add(ctr, Vec3.add(Vec3.scale(fb.down, hs), Vec3.scale(fb.right, hs))),
              Vec3.add(ctr, Vec3.add(Vec3.scale(fb.down, hs), Vec3.scale(fb.right, -hs)))
            ].map(proj);
            const cz = proj(ctr).z;
            quads.push({ pts, cz, hex });
          }
        }
      }

      quads.sort((a, b) => b.cz - a.cz);
      for (const q of quads) {
        ctx.beginPath();
        q.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.closePath();
        ctx.fillStyle = q.hex;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();
      }
    }

    function renderLabPlot() {
      const canvas = document.getElementById('labCanvas');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5, cy = h * 0.52;
      const scale = Math.min(w, h) / 210;

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(10, cy); ctx.lineTo(w - 10, cy);
      ctx.moveTo(cx, 10); ctx.lineTo(cx, h - 10);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.fillText('+a*(赤)', w - 44, cy - 4);
      ctx.fillText('-a*(緑)', 8, cy - 4);
      ctx.fillText('+b*(黄)', cx + 4, 16);
      ctx.fillText('-b*(青)', cx + 4, h - 8);

      document.getElementById('wbShiftLabel').textContent =
        `WB: ${state.wbShift[0].toFixed(1)}, ${state.wbShift[1].toFixed(1)}`;

      if (state.slotNormLabs) {
        state.slotNormLabs.forEach((lab, slot) => {
          const col = state.detectedColors[slot] || '?';
          const x = cx + lab[1] * scale;
          const y = cy - lab[2] * scale;
          ctx.beginPath();
          ctx.arc(x, y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = (COLOR_META[col] || COLOR_META['?']).hex;
          ctx.fill();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        });
      } else if (latestLiveRaw27) {
        const wb = estimateWhiteBalanceFromPatches(latestLiveRaw27);
        latestLiveRaw27.forEach((p) => {
          const col = classifySinglePatchColor(p.rawLab, wb).color;
          const x = cx + p.rawLab[1] * scale;
          const y = cy - p.rawLab[2] * scale;
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fillStyle = COLOR_META[col].hex;
          ctx.fill();
        });
      }

      const anchors = state.calibratedAnchorsLab || PROTO_LAB;
      for (const col of COLOR_CODES) {
        const lab = anchors[col];
        const x = cx + lab[1] * scale;
        const y = cy - lab[2] * scale;
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = COLOR_META[col].hex;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // =========================================================================
    // 14. カメラ起動・モード切替・メインリアルタイムループ
    // =========================================================================
    async function startCamera() {
      try {
        if (state.cameraStream) {
          state.cameraStream.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1080 },
            height: { ideal: 1080 }
          },
          audio: false
        });
        const video = document.getElementById('cameraVideo');
        video.srcObject = stream;
        state.cameraStream = stream;
        await video.play();
        state.cameraActive = true;
        state.mode = 'camera';
        document.getElementById('cameraStartOverlay').classList.add('hidden');
        document.getElementById('sourceLabel').textContent = '背面カメラ リアルタイム解析中';
        syncModeButtonsUI();
        syncAutoButtonUI();
      } catch (err) {
        stopCameraStream();
        document.getElementById('cameraStartOverlay').classList.remove('hidden');
        showToast('カメラを起動できませんでした。写真読込または3Dシミュをご利用ください', 'error');
      }
    }

    function stopCameraStream() {
      if (state.cameraStream) {
        state.cameraStream.getTracks().forEach((t) => t.stop());
        state.cameraStream = null;
      }
      state.cameraActive = false;
    }

    function switchMode(newMode) {
      latestLiveRaw27 = null;
      state.mode = newMode;
      state.rawFrameHistory = [];
      state.stabilityScore = 0;

      if (newMode === 'camera') {
        document.getElementById('photoControlPanel').classList.add('hidden');
        document.getElementById('simControlPanel').classList.add('hidden');
        startCamera();
      } else if (newMode === 'photo') {
        stopCameraStream();
        document.getElementById('cameraStartOverlay').classList.add('hidden');
        document.getElementById('photoControlPanel').classList.remove('hidden');
        document.getElementById('simControlPanel').classList.add('hidden');
        document.getElementById('sourceLabel').textContent = state.photo.img
          ? '写真読込モード (位置合わせ後に確定ボタンを押してください)'
          : '写真読込モード (写真を選択してください)';
      } else if (newMode === 'sim') {
        stopCameraStream();
        document.getElementById('cameraStartOverlay').classList.add('hidden');
        document.getElementById('photoControlPanel').classList.add('hidden');
        document.getElementById('simControlPanel').classList.remove('hidden');
        document.getElementById('sourceLabel').textContent = '仮想3D光学テストベンチ';
      }

      syncModeButtonsUI();
      syncAutoButtonUI();
      updateValidityAndSolverUI();
    }

    function syncModeButtonsUI() {
      const pairs = [
        ['btnModeCamera', 'camera'],
        ['btnModePhoto', 'photo'],
        ['btnModeSim', 'sim']
      ];
      for (const [id, m] of pairs) {
        const el = document.getElementById(id);
        el.className =
          state.mode === m
            ? 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-sky-500 text-slate-950'
            : 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition text-slate-300 hover:text-white';
      }
    }

    function syncAutoButtonUI() {
      const btn = document.getElementById('btnToggleAuto');
      const dot = document.getElementById('autoDot');
      const txt = document.getElementById('autoBtnText');
      const pill = document.getElementById('autoLockPill');
      const effectiveAuto = state.autoCapture && state.mode !== 'photo';

      if (effectiveAuto) {
        btn.className = 'px-3 py-2 rounded-xl bg-slate-950 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition';
        dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
        txt.textContent = '自動取込: ON';
        pill.textContent = '自動取込待機';
        pill.className = 'text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium shrink-0';
      } else {
        btn.className = 'px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-400 flex items-center gap-1.5 transition';
        dot.className = 'w-2 h-2 rounded-full bg-slate-500';
        txt.textContent = state.mode === 'photo' ? '写真: 手動確定' : '自動取込: OFF';
        pill.textContent = '手動シャッター';
        pill.className = 'text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-medium shrink-0';
      }
    }

    function mainLoop(now) {
      const canvas = document.getElementById('scanCanvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const size = canvas.width;

      let hasValidSource = false;

      if (state.mode === 'camera') {
        const video = document.getElementById('cameraVideo');
        if (state.cameraActive && video.readyState >= 2 && video.videoWidth > 0) {
          const vw = video.videoWidth, vh = video.videoHeight;
          const side = Math.min(vw, vh);
          const sx = (vw - side) * 0.5;
          const sy = (vh - side) * 0.5;
          ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
          hasValidSource = true;
        } else {
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 0, size, size);
        }
      } else if (state.mode === 'photo') {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, size, size);
        if (state.photo.img) {
          const img = state.photo.img;
          const baseScale = Math.max(size / img.width, size / img.height) * state.photo.zoom;
          const dw = img.width * baseScale;
          const dh = img.height * baseScale;
          const dx = (size - dw) * 0.5 + state.photo.offsetX;
          const dy = (size - dh) * 0.5 + state.photo.offsetY;
          ctx.drawImage(img, dx, dy, dw, dh);
          hasValidSource = true;
        }
      } else if (state.mode === 'sim') {
        renderSimulatorToCanvas(ctx, size);
        hasValidSource = true;
      }

      const guide = buildPerspectiveGuide(size);

      if (hasValidSource) {
        const imgData = ctx.getImageData(0, 0, size, size);
        const raw27 = sample27PatchesFromImageData(imgData, size, guide.patches);
        latestLiveRaw27 = raw27;
        state.liveLogoDetected = raw27.some((p) => p.isCenter && p.logoDetected);

        const curRawLabs = raw27.map((p) => p.rawLab.slice());
        state.rawFrameHistory.push({ t: now, labs: curRawLabs });
        while (state.rawFrameHistory.length > 2 && now - state.rawFrameHistory[0].t > 400) {
          state.rawFrameHistory.shift();
        }

        const refEntry = state.rawFrameHistory[0];
        const spanMs = now - refEntry.t;
        let trimmedDeltaE = 99;
        if (spanMs >= 190) {
          const patchDiffs = new Float64Array(27);
          for (let i = 0; i < 27; i++) {
            patchDiffs[i] = perceptualLabDist(curRawLabs[i], refEntry.labs[i], 0.45);
          }
          patchDiffs.sort();
          let sum21 = 0;
          for (let i = 0; i < 21; i++) sum21 += patchDiffs[i];
          trimmedDeltaE = sum21 / 21;
        }
        state.lastDeltaE = trimmedDeltaE;

        const gate = evaluateAutoCaptureGate(raw27);
        state.duplicateCenterWarning = gate.isDuplicate;
        state.gateMessage = gate.reason;

        const scheme = COLOR_SCHEMES[state.schemeName];
        const oriBadge = document.getElementById('liveOrientBadge');
        if (gate.estOri) {
          const c1 = COLOR_META[scheme[gate.estOri.fT]].ja;
          const c2 = COLOR_META[scheme[gate.estOri.fL]].ja;
          const c3 = COLOR_META[scheme[gate.estOri.fR]].ja;
          oriBadge.textContent = `推定: ${c1}·${c2}·${c3}`;
          oriBadge.className = gate.ready
            ? 'px-2.5 py-1.5 rounded-xl bg-emerald-950/85 backdrop-blur-md border border-emerald-400/50 text-[11px] font-semibold text-emerald-300 mono'
            : 'px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[11px] font-semibold text-slate-300 mono';
        }

        const warnOverlay = document.getElementById('duplicateWarnOverlay');
        const warnText = document.getElementById('duplicateWarnText');
        if (state.step === 2 && gate.isDuplicate) {
          warnOverlay.classList.remove('hidden');
          warnText.textContent = gate.reason;
        } else {
          warnOverlay.classList.add('hidden');
        }

        document.getElementById('stabilityLabel').textContent = gate.reason;
        document.getElementById('deltaELabel').textContent =
          trimmedDeltaE < 90 ? `ΔE: ${trimmedDeltaE.toFixed(1)}` : 'ΔE: --';

        const effectiveAuto = state.autoCapture && state.mode !== 'photo';
        if (state.step <= 2 && now > state.cooldownUntil && gate.ready && trimmedDeltaE < 5.6) {
          state.stabilityScore = Math.min(100, state.stabilityScore + 3.6);
          if (effectiveAuto && state.stabilityScore >= 100) {
            executeCapture();
          }
        } else if (gate.isDuplicate) {
          state.stabilityScore = Math.max(0, state.stabilityScore - 8.0);
        } else {
          state.stabilityScore = Math.max(0, state.stabilityScore - 3.0);
        }

        document.getElementById('stabilityBar').style.width = `${Math.round(state.stabilityScore)}%`;
        drawARGuideOverlay(ctx, size, guide, raw27, gate.ready);
      } else {
        drawARGuideOverlay(ctx, size, guide, null, false);
      }

      if(state.step===3){render3DTwin();renderLabPlot();}
      requestAnimationFrame(mainLoop);
    }

    // =========================================================================
    // 15. イベントバインディング & 初期化
    // =========================================================================
    function handlePhotoFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          state.photo.img = img;
          state.photo.offsetX = 0;
          state.photo.offsetY = 0;
          switchMode('photo');
          document.getElementById('sourceLabel').textContent = `写真読込済: ${file.name}`;
          showToast('写真を読み込みました。ドラッグ＆ズームでガイドに合わせて確定してください', 'success');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    function bindEvents() {
      document.getElementById('btnOverlayStartCam').addEventListener('click', () => switchMode('camera'));
      document.getElementById('btnOverlayLoadPhoto').addEventListener('click', () => {
        document.getElementById('photoFileInput').click();
      });
      document.getElementById('btnOverlayStartSim').addEventListener('click', () => {
        scrambleSimCube();
        switchMode('sim');
      });

      document.getElementById('btnModeCamera').addEventListener('click', () => switchMode('camera'));
      document.getElementById('btnModePhoto').addEventListener('click', () => {
        switchMode('photo');
        if (!state.photo.img) document.getElementById('photoFileInput').click();
      });
      document.getElementById('btnModeSim').addEventListener('click', () => switchMode('sim'));

      const fileInput = document.getElementById('photoFileInput');
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          handlePhotoFile(e.target.files[0]);
          e.target.value = '';
        }
      });
      document.getElementById('btnPickPhoto').addEventListener('click', () => fileInput.click());
      document.getElementById('btnResetPhotoTransform').addEventListener('click', () => {
        state.photo.offsetX = 0;
        state.photo.offsetY = 0;
        state.photo.zoom = 1.15;
        document.getElementById('sliderPhotoZoom').value = '115';
        document.getElementById('lblPhotoZoom').textContent = '115%';
      });
      document.getElementById('sliderPhotoZoom').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.photo.zoom = v / 100;
        document.getElementById('lblPhotoZoom').textContent = `${v}%`;
      });

      document.getElementById('btnManualCapture').addEventListener('click', () => executeCapture());
      document.getElementById('btnRetakeStep2').addEventListener('click', retakeStep2Only);
      document.getElementById('btnResetScan').addEventListener('click', () => {
        resetAllScan();
        showToast('スキャン状態をリセットしました (0/54)', 'info');
      });
      document.getElementById('btnToggleAuto').addEventListener('click', () => {
        if (state.mode === 'photo') {
          showToast('写真読込モードでは位置合わせ後に手動確定ボタンを押してください', 'info');
          return;
        }
        state.autoCapture = !state.autoCapture;
        state.stabilityScore = 0;
        syncAutoButtonUI();
      });

      document.getElementById('btnToggleCubieSolver').addEventListener('click', () => {
        state.useCubieSolver = !state.useCubieSolver;
        if (state.stage1Colors && state.stage2Colors) {
          const base = (state.useCubieSolver ? state.stage2Colors : state.stage1Colors).slice();
          for (const [sStr, col] of Object.entries(state.manualEdits)) {
            base[Number(sStr)] = col;
          }
          state.detectedColors = base;
        }
        render2DNet();
        updateValidityAndSolverUI();
      });

      document.getElementById('selectScheme').addEventListener('change', (e) => {
        state.schemeName = e.target.value;
        if(state.schemeName !== 'western') showToast('レッスンは世界標準配色専用です。','info');
        initSolvedSimCube();
        if (state.step1Capture && state.step2Capture) {
          solveFullCubeCalibration();
          render2DNet();
          updateValidityAndSolverUI();
        }
      });

      document.getElementById('btnSimPose1').addEventListener('click', () => {
        state.sim.poseStep = 1;
        state.sim.userYaw = 0;
        state.sim.userPitch = 0;
      });
      document.getElementById('btnSimPose2').addEventListener('click', () => {
        state.sim.poseStep = 2;
        state.sim.userYaw = 0;
        state.sim.userPitch = 0;
      });
      document.getElementById('btnSimTwist').addEventListener('click', () => {
        state.sim.twistIdx = (state.sim.twistIdx + 1) % 3;
        showToast(`持ち方を ${(state.sim.twistIdx % 3) * 120}° 回転しました`, 'info');
      });
      document.getElementById('btnSimScramble').addEventListener('click', () => {
        scrambleSimCube();
        resetAllScan();
        state.sim.poseStep = 1;
        showToast('仮想キューブを新規スクランブルしました', 'success');
      });
      document.getElementById('selectSimLighting').addEventListener('change', (e) => {
        state.sim.lighting = e.target.value;
      });
      document.getElementById('btnSimToggleLogo').addEventListener('click', (e) => {
        state.sim.whiteLogo = !state.sim.whiteLogo;
        e.currentTarget.textContent = `🏷️ 白センター飾りロゴ: ${state.sim.whiteLogo ? 'ON' : 'OFF'}`;
      });

      document.getElementById('sliderScale').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.guideScale = v / 100;
        document.getElementById('lblScale').textContent = `${v}%`;
      });
      document.getElementById('sliderElev').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.cameraElevDeg = v;
        document.getElementById('lblElev').textContent = `${v}°`;
      });
      document.getElementById('sliderPersp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.cameraDist = v / 10;
        document.getElementById('lblPersp').textContent =
          v < 38 ? '強パース' : v > 54 ? '望遠寄り' : '標準';
      });

      document.getElementById('btnExport').addEventListener('click', async () => {
        const str = state.detectedColors.join('');
        const ok = await copyTextToClipboard(str);
        showToast(
          ok ? `54マス文字列をコピーしました: ${str.slice(0, 18)}...` : str,
          ok ? 'success' : 'info'
        );
      });

      document.getElementById('btnDebugDump').addEventListener('click', async () => {
        const payload = state.lastDebugPayload || {
          timestamp: new Date().toISOString(),
          note: '6面完了前のライブスナップショット',
          step: state.step,
          mode: state.mode,
          autoCapture: state.autoCapture,
          lastDeltaE: Number(state.lastDeltaE.toFixed(2)),
          stabilityScore: Math.round(state.stabilityScore),
          gateMessage: state.gateMessage,
          gateDiagnostics: state.lastGateDiagnostics,
          scheme: state.schemeName,
          guideParams: {
            scale: state.guideScale,
            elevDeg: state.cameraElevDeg,
            cameraDist: state.cameraDist
          },
          step1CapturedRaw27Rgb: state.step1Capture
            ? state.step1Capture.raw27.map((p) => p.rawRgb)
            : null,
          liveCenters: latestLiveRaw27
            ? latestLiveRaw27
                .filter((p) => p.isCenter)
                .map((p) => ({ g: p.gFace, rgb: p.rawRgb, logo: p.logoDetected }))
            : null,
          liveRaw27Rgb: latestLiveRaw27 ? latestLiveRaw27.map((p) => p.rawRgb) : null,
          detectedColors: state.detectedColors.join('')
        };
        const jsonStr = JSON.stringify(payload, null, 2);
        const drawer = document.getElementById('debugDrawer');
        const ta = document.getElementById('debugTextarea');
        ta.value = jsonStr;
        drawer.classList.remove('hidden');
        const ok = await copyTextToClipboard(jsonStr);
        showToast(
          ok ? 'デバッグJSONをクリップボードにコピーしました' : '下部のデバッグ欄にJSONを出力しました',
          ok ? 'success' : 'info'
        );
      });

      document.getElementById('btnCloseDebug').addEventListener('click', () => {
        document.getElementById('debugDrawer').classList.add('hidden');
      });

      const scanCanvas = document.getElementById('scanCanvas');
      let scanDrag = null;
      scanCanvas.addEventListener('pointerdown', (e) => {
        scanCanvas.setPointerCapture(e.pointerId);
        scanDrag = { x: e.clientX, y: e.clientY };
      });
      scanCanvas.addEventListener('pointermove', (e) => {
        if (!scanDrag) return;
        const dx = e.clientX - scanDrag.x;
        const dy = e.clientY - scanDrag.y;
        scanDrag = { x: e.clientX, y: e.clientY };
        const rect = scanCanvas.getBoundingClientRect();
        const ratio = scanCanvas.width / Math.max(1, rect.width);

        if (state.mode === 'photo') {
          state.photo.offsetX += dx * ratio;
          state.photo.offsetY += dy * ratio;
        } else if (state.mode === 'sim') {
          state.sim.userYaw = Math.max(-0.35, Math.min(0.35, state.sim.userYaw - dx * 0.005));
          state.sim.userPitch = Math.max(-0.3, Math.min(0.3, state.sim.userPitch + dy * 0.005));
        }
      });
      const endScanDrag = () => { scanDrag = null; };
      scanCanvas.addEventListener('pointerup', endScanDrag);
      scanCanvas.addEventListener('pointercancel', endScanDrag);

      const twinCanvas = document.getElementById('twinCanvas');
      let twinDrag = null;
      twinCanvas.addEventListener('pointerdown', (e) => {
        twinCanvas.setPointerCapture(e.pointerId);
        twinDrag = { x: e.clientX, y: e.clientY };
      });
      twinCanvas.addEventListener('pointermove', (e) => {
        if (!twinDrag) return;
        const dx = e.clientX - twinDrag.x;
        const dy = e.clientY - twinDrag.y;
        twinDrag = { x: e.clientX, y: e.clientY };
        state.twinRot.yaw += dx * 0.012;
        state.twinRot.pitch = Math.max(-1.2, Math.min(1.2, state.twinRot.pitch + dy * 0.012));
      });
      const endTwinDrag = () => { twinDrag = null; };
      twinCanvas.addEventListener('pointerup', endTwinDrag);
      twinCanvas.addEventListener('pointercancel', endTwinDrag);
    }

    window.addEventListener('pagehide',()=>{
      stopCameraStream()
      latestLiveRaw27=null
      if(state.mode==='camera')document.getElementById('cameraStartOverlay').classList.remove('hidden')
    })
    initSolvedSimCube();
    scrambleSimCube();
    initManualPalette();
    updateStepUI();
    render2DNet();
    updateValidityAndSolverUI();
    syncAutoButtonUI();
    bindEvents();
    requestAnimationFrame(mainLoop);
