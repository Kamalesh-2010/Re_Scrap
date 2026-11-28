import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Box, RotateCcw, Scale, X } from 'lucide-react';
import { useLiteMode } from '../context/LiteModeContext';

export interface SmartScale3DModalProps {
  isOpen: boolean;
  onClose: () => void;
  weightKg?: number;
  estimatedInr?: number;
}

type AnglePreset = 'front' | 'top' | 'side';
type SubjectMode = 'scale' | 'bale';

const ANGLE_PRESETS: Record<AnglePreset, { label: string; pos: [number, number, number]; target: [number, number, number] }> = {
  front: { label: 'Front', pos: [0, 1.8, 4.1], target: [0, 0.85, 0] },
  top: { label: 'Top', pos: [0.01, 4.4, 0.9], target: [0, 0.55, 0] },
  side: { label: 'Side', pos: [4.0, 1.5, 0.4], target: [0, 0.85, 0] },
};

/**
 * Lazy-loaded Three.js 3D hardware & recycled paper bale preview.
 * Follows studio PBR, RoomEnvironment, software-WebGL pacing, and zero-backdrop-filter rules.
 * Skipped automatically in Lite mode.
 */
export const SmartScale3DModal: React.FC<SmartScale3DModalProps> = ({
  isOpen,
  onClose,
  weightKg = 14.5,
  estimatedInr = 225,
}) => {
  const { isLiteMode } = useLiteMode();
  const mountRef = useRef<HTMLDivElement>(null);
  const [anglePreset, setAnglePreset] = useState<AnglePreset>('front');
  const [subjectMode, setSubjectMode] = useState<SubjectMode>('scale');

  const presetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; active: boolean }>({
    pos: new THREE.Vector3(...ANGLE_PRESETS.front.pos),
    target: new THREE.Vector3(...ANGLE_PRESETS.front.target),
    active: false,
  });
  const subjectRef = useRef<SubjectMode>('scale');
  const requestRenderRef = useRef<() => void>(() => {});
  const scaleGroupRef = useRef<THREE.Group | null>(null);
  const baleSoloRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    subjectRef.current = subjectMode;
    if (scaleGroupRef.current && baleSoloRef.current) {
      scaleGroupRef.current.visible = subjectMode === 'scale';
      baleSoloRef.current.visible = subjectMode === 'bale';
      requestRenderRef.current();
    }
  }, [subjectMode]);

  useEffect(() => {
    if (!isOpen || isLiteMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isLiteMode, onClose]);

  const handleSelectAngle = (preset: AnglePreset) => {
    setAnglePreset(preset);
    const cfg = ANGLE_PRESETS[preset];
    presetRef.current.pos.set(...cfg.pos);
    presetRef.current.target.set(...cfg.target);
    presetRef.current.active = true;
    requestRenderRef.current();
  };

  useEffect(() => {
    if (!isOpen || isLiteMode || !mountRef.current) return;

    const container = mountRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    // Detect software WebGL cleanly without touching UI or logic
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1714);
    scene.fog = new THREE.Fog(0x0f1714, 7, 16);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(...ANGLE_PRESETS.front.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xd8f3dc, 0x1b4332, 0.7);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(3.5, 5.5, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x40916c, 0.9);
    rimLight.position.set(-4, 2.5, -3.5);
    scene.add(rimLight);

    const disposables: { dispose: () => void }[] = [envTex];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Procedural Studio Ground & Soft Contact Shadow
    const floorGeo = track(new THREE.CircleGeometry(4.5, 48));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x14201c,
        roughness: 0.9,
        metalness: 0.05,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Procedural LCD screen canvas texture
    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 512;
    lcdCanvas.height = 256;
    const ctx = lcdCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0B1914';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#40916C';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 492, 236);
      ctx.fillStyle = '#94A39E';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('BIS SMART SCALE PRO · BT LOCKED', 32, 54);
      ctx.fillStyle = '#4ADE80';
      ctx.font = 'bold 88px monospace';
      ctx.fillText(`${weightKg.toFixed(2)} kg`, 32, 158);
      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(`EST. PAYOUT: INR ${Math.round(estimatedInr)}`, 32, 214);
    }
    const lcdTex = track(new THREE.CanvasTexture(lcdCanvas));
    lcdTex.colorSpace = THREE.SRGBColorSpace;
    lcdTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Procedural Compressed Kraft Paper Bale texture
    const baleCanvas = document.createElement('canvas');
    baleCanvas.width = 256;
    baleCanvas.height = 256;
    const bCtx = baleCanvas.getContext('2d');
    if (bCtx) {
      bCtx.fillStyle = '#B8976B';
      bCtx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 6) {
        bCtx.fillStyle = y % 12 === 0 ? '#A58255' : '#C9AA7E';
        bCtx.fillRect(0, y, 256, 3);
      }
      bCtx.fillStyle = '#8C6B42';
      for (let i = 0; i < 65; i++) {
        bCtx.fillRect((i * 37) % 256, (i * 19) % 256, 18, 2);
      }
    }
    const baleTex = track(new THREE.CanvasTexture(baleCanvas));
    baleTex.colorSpace = THREE.SRGBColorSpace;
    baleTex.wrapS = THREE.RepeatWrapping;
    baleTex.wrapT = THREE.RepeatWrapping;
    baleTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Materials
    const rubberMat = track(
      new THREE.MeshStandardMaterial({ color: 0x161b19, roughness: 0.92, metalness: 0.05 })
    );
    const chassisMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.45, metalness: 0.25 })
    );
    const steelMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xd9e2ec,
        roughness: 0.22,
        metalness: 0.92,
        clearcoat: 0.35,
      })
    );
    const trimMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.45 })
    );
    const baleMat = track(
      new THREE.MeshStandardMaterial({ map: baleTex, roughness: 0.88, metalness: 0.02 })
    );
    const strapMat = track(
      new THREE.MeshStandardMaterial({ color: 0x143326, roughness: 0.55, metalness: 0.1 })
    );

    // 1) Composite BIS Smart Scale + Bale Group (grounded bottom-center at y = 0)
    const scaleGroup = new THREE.Group();
    scaleGroupRef.current = scaleGroup;

    // 4 rubber leveling feet
    const footGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 20));
    const footOffsets: [number, number][] = [
      [-0.78, -0.58],
      [0.78, -0.58],
      [-0.78, 0.58],
      [0.78, 0.58],
    ];
    footOffsets.forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, rubberMat);
      foot.position.set(fx, 0.04, fz);
      foot.castShadow = true;
      scaleGroup.add(foot);
    });

    // Main forest-green load-cell base frame
    const baseGeo = track(new THREE.BoxGeometry(1.9, 0.16, 1.5));
    const baseMesh = new THREE.Mesh(baseGeo, chassisMat);
    baseMesh.position.set(0, 0.16, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    scaleGroup.add(baseMesh);

    // Brushed steel weighing deck
    const deckGeo = track(new THREE.BoxGeometry(1.76, 0.07, 1.36));
    const deckMesh = new THREE.Mesh(deckGeo, steelMat);
    deckMesh.position.set(0, 0.275, 0);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    scaleGroup.add(deckMesh);

    // Amber safety bumper trim around front edge
    const trimGeo = track(new THREE.BoxGeometry(1.82, 0.04, 0.05));
    const frontTrim = new THREE.Mesh(trimGeo, trimMat);
    frontTrim.position.set(0, 0.25, 0.72);
    scaleGroup.add(frontTrim);

    // Upright telemetry post
    const poleGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 1.42, 24));
    const poleMesh = new THREE.Mesh(poleGeo, steelMat);
    poleMesh.position.set(0, 0.96, -0.66);
    poleMesh.castShadow = true;
    scaleGroup.add(poleMesh);

    // Display head housing
    const headGeo = track(new THREE.BoxGeometry(0.92, 0.44, 0.12));
    const headMesh = new THREE.Mesh(headGeo, chassisMat);
    headMesh.position.set(0, 1.66, -0.56);
    headMesh.rotation.x = -0.22;
    headMesh.castShadow = true;
    scaleGroup.add(headMesh);

    // Illuminated LCD faceplate
    const screenGeo = track(new THREE.PlaneGeometry(0.82, 0.36));
    const screenMat = track(
      new THREE.MeshBasicMaterial({ map: lcdTex })
    );
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, 1.66, -0.495);
    screenMesh.rotation.x = -0.22;
    scaleGroup.add(screenMesh);

    // Small resting paper bundle on the scale deck
    const miniBaleGroup = buildBaleAssembly(track, baleMat, strapMat, 0.95, 0.56, 0.78);
    miniBaleGroup.position.set(0, 0.31, 0.06);
    scaleGroup.add(miniBaleGroup);

    scene.add(scaleGroup);

    // 2) Solo Recycled Paper Bale Close-Up Group
    const baleSoloGroup = buildBaleAssembly(track, baleMat, strapMat, 1.65, 1.15, 1.3);
    baleSoloGroup.visible = subjectMode === 'bale';
    baleSoloRef.current = baleSoloGroup;
    scene.add(baleSoloGroup);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ANGLE_PRESETS.front.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.4;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.9;

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    const cancelPresetOnInput = () => {
      presetRef.current.active = false;
    };
    controls.addEventListener('start', cancelPresetOnInput);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const renderFrame = () => {
      if (disposed) return;
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, clock.getDelta());

        if (presetRef.current.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, presetRef.current.pos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, presetRef.current.pos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, presetRef.current.pos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, presetRef.current.target.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, presetRef.current.target.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, presetRef.current.target.z, 7, dt);

          const dist = camera.position.distanceTo(presetRef.current.pos);
          if (dist < 0.02) {
            camera.position.copy(presetRef.current.pos);
            controls.target.copy(presetRef.current.target);
            presetRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }

        const needsAutoRotate = controls.autoRotate && !isSoftwareGl;
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAutoRotate || presetRef.current.active) {
            renderFrame();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderFrame();
    };

    controls.addEventListener('change', () => {
      if (!renderBusy) requestRenderRef.current();
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    requestRenderRef.current();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRenderRef.current();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelPresetOnInput);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [isOpen, isLiteMode, weightKg, estimatedInr]);

  if (!isOpen || isLiteMode) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3D Smart Scale hardware preview"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0F1714]/85"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl h-[540px] sm:h-[600px] rounded-2xl overflow-hidden bg-[#0F1714] border border-[#263630] shadow-2xl"
      >
        {/* Top Minimal Header */}
        <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
          <div className="px-3.5 py-2 rounded-xl bg-[#182420] border border-[#263630] text-white pointer-events-auto">
            <p className="font-data text-[11px] uppercase tracking-wider text-[#FBBF24]">
              3D Equipment Preview
            </p>
            <p className="font-display text-sm font-bold">
              {subjectMode === 'scale'
                ? 'BIS Smart Scale Pro + Paper Bundle'
                : 'Compressed Mill Paper Bale'}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close 3D view"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#182420] hover:bg-[#20302A] border border-[#263630] text-white flex items-center justify-center cursor-pointer pointer-events-auto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated Isolated Three.js Mount Container (Zero backdrop-blur overlays) */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Unified Bottom Dock (Zero center viewport occlusion) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(680px,94%)] rounded-2xl bg-[#182420] border border-[#263630] p-2.5 flex flex-wrap items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubjectMode('scale')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                subjectMode === 'scale'
                  ? 'bg-[#40916C] text-[#0F1714]'
                  : 'bg-[#0F1714] text-[#94A39E] hover:text-white'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Smart Scale</span>
            </button>
            <button
              type="button"
              onClick={() => setSubjectMode('bale')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                subjectMode === 'bale'
                  ? 'bg-[#40916C] text-[#0F1714]'
                  : 'bg-[#0F1714] text-[#94A39E] hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Paper Bale</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(['front', 'top', 'side'] as AnglePreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectAngle(preset)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  anglePreset === preset
                    ? 'bg-[#FBBF24] text-[#0F1714]'
                    : 'bg-[#0F1714] text-[#94A39E] hover:text-white'
                }`}
              >
                {ANGLE_PRESETS[preset].label}
              </button>
            ))}
            <button
              type="button"
              aria-label="Reset camera angle"
              onClick={() => handleSelectAngle('front')}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0F1714] text-[#94A39E] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function buildBaleAssembly(
  track: <T extends { dispose: () => void }>(item: T) => T,
  baleMat: THREE.Material,
  strapMat: THREE.Material,
  w: number,
  h: number,
  d: number
) {
  const group = new THREE.Group();
  const layerCount = 5;
  const layerHeight = h / layerCount;

  // Stacked layered paper slabs (bottom-center grounded at y = 0)
  for (let i = 0; i < layerCount; i++) {
    const jitterW = w * (1 - (i % 2) * 0.02);
    const jitterD = d * (1 - ((i + 1) % 2) * 0.02);
    const slabGeo = track(new THREE.BoxGeometry(jitterW, layerHeight * 0.94, jitterD));
    const slab = new THREE.Mesh(slabGeo, baleMat);
    slab.position.set(0, layerHeight * (i + 0.5), 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Two tension compression straps
  [-w * 0.28, w * 0.28].forEach((sx) => {
    const strapGeo = track(new THREE.BoxGeometry(0.05, h + 0.025, d + 0.025));
    const strap = new THREE.Mesh(strapGeo, strapMat);
    strap.position.set(sx, h / 2, 0);
    strap.castShadow = true;
    group.add(strap);
  });

  return group;
}
