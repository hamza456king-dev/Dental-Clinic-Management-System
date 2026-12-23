import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  RotateCcw,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Undo2,
  Redo2,
  Layers,
  History,
  Check,
  AlertCircle,
  Plus,
} from 'lucide-react';
import type {
  Lang,
  ProcedureExecution,
  ProcedureTemplate,
  ToothFinding,
  ToothHistoryEvent,
  TreatmentPlanItem,
} from '../types/clinic.ts';
import { Odontogram } from './Odontogram.tsx';
import { apiJson } from '../lib/api.ts';
import { formatDecimalString } from '../lib/decimal.ts';

interface DentalOdontogram3DProps {
  lang: Lang;
  patientId: string;
  findings: ToothFinding[];
  historyEvents: ToothHistoryEvent[];
  plannedItems?: TreatmentPlanItem[];
  executions?: ProcedureExecution[];
  templates?: ProcedureTemplate[];
  defaultMode?: '3d' | '2d';
  defaultScheme?: 'FDI' | 'Universal';
  onModeChange?: (mode: '3d' | '2d') => void;
  onSaveSimpleTooth: (payload: {
    toothNumber: string;
    condition: string;
    surfaces: string[];
    notes: string;
    dentitionType: 'permanent' | 'primary';
  }) => Promise<void>;
  onProcedureAdded: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const UPPER_PERM = ['18', '17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27', '28'];
const LOWER_PERM = ['48', '47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37', '38'];
const UPPER_PRIM = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65'];
const LOWER_PRIM = ['85', '84', '83', '82', '81', '71', '72', '73', '74', '75'];

const FDI_TO_UNIVERSAL: Record<string, string> = {
  '18': '1', '17': '2', '16': '3', '15': '4', '14': '5', '13': '6', '12': '7', '11': '8',
  '21': '9', '22': '10', '23': '11', '24': '12', '25': '13', '26': '14', '27': '15', '28': '16',
  '38': '17', '37': '18', '36': '19', '35': '20', '34': '21', '33': '22', '32': '23', '31': '24',
  '41': '25', '42': '26', '43': '27', '44': '28', '45': '29', '46': '30', '47': '31', '48': '32',
  '55': 'A', '54': 'B', '53': 'C', '52': 'D', '51': 'E',
  '61': 'F', '62': 'G', '63': 'H', '64': 'I', '65': 'J',
  '75': 'K', '74': 'L', '73': 'M', '72': 'N', '71': 'O',
  '81': 'P', '82': 'Q', '83': 'R', '84': 'S', '85': 'T',
};

const CONDITIONS = [
  { code: 'healthy', ar: 'سليم', en: 'Healthy', hex: '#F4F1EA' },
  { code: 'caries', ar: 'نخر', en: 'Caries', hex: '#D93B4A' },
  { code: 'filled', ar: 'حشوة', en: 'Filling', hex: '#2B8BE0' },
  { code: 'crown', ar: 'تاج', en: 'Crown', hex: '#E0A82E' },
  { code: 'bridge', ar: 'جسر', en: 'Bridge', hex: '#C98C1A' },
  { code: 'implant', ar: 'زرعة', en: 'Implant', hex: '#1CA3BA' },
  { code: 'root_canal', ar: 'علاج عصب', en: 'Root Canal', hex: '#8B5CF6' },
  { code: 'veneer', ar: 'قشرة خزفية', en: 'Veneer', hex: '#7DD3FC' },
  { code: 'ortho', ar: 'تقويم', en: 'Ortho', hex: '#64748B' },
  { code: 'fracture', ar: 'كسر', en: 'Fracture', hex: '#EA580C' },
  { code: 'extraction', ar: 'قلع', en: 'Extraction', hex: '#94A3B8' },
  { code: 'missing', ar: 'مفقود', en: 'Missing', hex: '#CBD5E1' },
];

const CONDITION_COLOR_MAP = new Map(CONDITIONS.map((c) => [c.code, c.hex]));

type CameraPreset = 'front' | 'upper' | 'lower' | 'right' | 'left' | 'occlusal';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 0.8, 12.2], target: [0, 0, 0] },
  upper: { pos: [0, -3.5, 9.8], target: [0, 1.35, -0.4] },
  lower: { pos: [0, 4.4, 9.6], target: [0, -1.25, -0.4] },
  right: { pos: [-11.5, 0.8, 3.2], target: [0, 0, -0.6] },
  left: { pos: [11.5, 0.8, 3.2], target: [0, 0, -0.6] },
  occlusal: { pos: [0, 10.8, 4.2], target: [0, -0.2, -0.6] },
};

function getToothType(code: string): 'incisor' | 'canine' | 'premolar' | 'molar' {
  const digit = Number(code[1]);
  if (digit <= 2) return 'incisor';
  if (digit === 3) return 'canine';
  if (digit === 4 || digit === 5) return Number(code[0]) >= 5 ? 'molar' : 'premolar';
  return 'molar';
}

function getToothArchPlacement(code: string, isUpper: boolean, idx: number, total: number, isPrimary: boolean) {
  // idx runs right-to-left across arch (0 = patient's right posterior, total-1 = left posterior)
  const norm = (idx / (total - 1)) * 2 - 1; // -1 .. 1
  const angle = norm * Math.PI * 0.48;
  const rx = isPrimary ? 2.65 : 3.45;
  const rz = isPrimary ? 2.45 : 3.35;
  const x = Math.sin(angle) * rx;
  const z = Math.cos(angle) * rz - (isPrimary ? 0.55 : 0.95);
  const y = isUpper ? 1.12 : -1.12;
  const rotY = Math.atan2(x, z + 1.2);
  return { x, y, z, rotY };
}

function createToothGroup(code: string, isUpper: boolean, isPrimary: boolean): THREE.Group {
  const group = new THREE.Group();
  group.userData.toothNumber = code;
  const kind = getToothType(code);
  const scaleFactor = isPrimary ? 0.82 : 1.0;

  let crownGeo: THREE.BufferGeometry;
  if (kind === 'incisor') {
    crownGeo = new THREE.BoxGeometry(0.42, 0.72, 0.24, 3, 4, 2);
  } else if (kind === 'canine') {
    crownGeo = new THREE.ConeGeometry(0.28, 0.82, 12);
    crownGeo.rotateX(isUpper ? Math.PI : 0);
  } else if (kind === 'premolar') {
    crownGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.68, 12);
  } else {
    crownGeo = new THREE.BoxGeometry(0.58, 0.62, 0.54, 4, 3, 4);
  }

  // Slightly round vertices for natural anatomical tooth look
  const posAttr = crownGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (kind === 'molar') {
      const taper = 1 - Math.abs(vy) * 0.28;
      posAttr.setXYZ(i, vx * taper, vy + (Math.abs(vx) > 0.14 && Math.abs(vz) > 0.14 ? (isUpper ? -0.05 : 0.05) * Math.sign(vy) : 0), vz * taper);
    } else if (kind === 'incisor') {
      const pinch = vy * (isUpper ? -1 : 1) > 0.15 ? 0.68 : 1;
      posAttr.setXYZ(i, vx * (1 - Math.abs(vy) * 0.12), vy, vz * pinch);
    }
  }
  crownGeo.computeVertexNormals();

  const crownMat = new THREE.MeshPhysicalMaterial({
    color: '#F4F1EA',
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.15,
  });

  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.name = 'crown';
  crown.castShadow = true;
  crown.receiveShadow = true;
  crown.userData.toothNumber = code;
  group.add(crown);

  // Root group (toggleable)
  const rootGroup = new THREE.Group();
  rootGroup.name = 'roots';
  const rootDir = isUpper ? 1 : -1;
  const rootMat = new THREE.MeshStandardMaterial({
    color: '#E7DCC8',
    roughness: 0.65,
    metalness: 0.0,
  });
  const rootCount = kind === 'molar' ? 2 : 1;
  for (let r = 0; r < rootCount; r++) {
    const rootGeo = new THREE.ConeGeometry(kind === 'molar' ? 0.13 : 0.15, 0.92, 10);
    if (isUpper) {
      // apex points up
    } else {
      rootGeo.rotateX(Math.PI);
    }
    const rootMesh = new THREE.Mesh(rootGeo, rootMat.clone());
    rootMesh.name = `root_${r}`;
    rootMesh.position.set(rootCount === 2 ? (r === 0 ? -0.14 : 0.14) : 0, rootDir * 0.68, 0);
    rootMesh.userData.toothNumber = code;
    rootGroup.add(rootMesh);
  }
  group.add(rootGroup);

  // Titanium implant screw (hidden unless condition === 'implant')
  const implantGroup = new THREE.Group();
  implantGroup.name = 'implantScrew';
  implantGroup.visible = false;
  const tiMat = new THREE.MeshStandardMaterial({
    color: '#9FB1C1',
    metalness: 0.88,
    roughness: 0.25,
  });
  const screwCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.95, 16), tiMat);
  screwCore.position.y = rootDir * 0.68;
  implantGroup.add(screwCore);
  for (let t = 0; t < 5; t++) {
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.02, 6, 16), tiMat);
    thread.rotation.x = Math.PI / 2;
    thread.position.y = rootDir * (0.38 + t * 0.14);
    implantGroup.add(thread);
  }
  group.add(implantGroup);

  // Root canal lines (hidden unless condition === 'root_canal')
  const canalGroup = new THREE.Group();
  canalGroup.name = 'canalLines';
  canalGroup.visible = false;
  const canalMat = new THREE.MeshBasicMaterial({ color: '#8B5CF6' });
  for (let r = 0; r < rootCount; r++) {
    const lineMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 1.05, 8), canalMat);
    lineMesh.position.set(rootCount === 2 ? (r === 0 ? -0.12 : 0.12) : 0, rootDir * 0.45, 0);
    canalGroup.add(lineMesh);
  }
  group.add(canalGroup);

  // Caries/Filling occlusal patch
  const patchMat = new THREE.MeshStandardMaterial({ color: '#D93B4A', roughness: 0.4 });
  const patch = new THREE.Mesh(new THREE.SphereGeometry(kind === 'molar' ? 0.19 : 0.13, 12, 10), patchMat);
  patch.name = 'surfacePatch';
  patch.visible = false;
  patch.position.set(0, -rootDir * 0.28, 0.05);
  group.add(patch);

  // Selection ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(kind === 'molar' ? 0.39 : 0.31, 0.032, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#1686D9' }),
  );
  ring.name = 'selectionRing';
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -rootDir * 0.02;
  ring.visible = false;
  group.add(ring);

  // Bracket / Ortho bar
  const bracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.18, 0.12),
    new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.85, roughness: 0.25 }),
  );
  bracket.name = 'orthoBracket';
  bracket.position.set(0, 0, kind === 'molar' ? 0.29 : 0.18);
  bracket.visible = false;
  group.add(bracket);

  group.scale.setScalar(scaleFactor);
  return group;
}

function createGingivaArch(isUpper: boolean, isPrimary: boolean): THREE.Mesh {
  const rx = isPrimary ? 2.65 : 3.45;
  const rz = isPrimary ? 2.45 : 3.35;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const norm = (i / 32) * 2 - 1;
    const angle = norm * Math.PI * 0.5;
    const x = Math.sin(angle) * rx;
    const z = Math.cos(angle) * rz - (isPrimary ? 0.55 : 0.95);
    pts.push(new THREE.Vector3(x, isUpper ? 1.56 : -1.56, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 48, isPrimary ? 0.42 : 0.5, 16, false);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#F29EA8',
    roughness: 0.45,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: true,
  });
  return new THREE.Mesh(geo, mat);
}

export function DentalOdontogram3D({
  lang,
  patientId,
  findings,
  historyEvents,
  plannedItems = [],
  executions = [],
  templates = [],
  defaultMode = '3d',
  defaultScheme = 'FDI',
  onModeChange,
  onSaveSimpleTooth,
  onProcedureAdded,
  onToast,
}: DentalOdontogram3DProps) {
  const isAr = lang === 'ar';
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(defaultMode);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [scheme, setScheme] = useState<'FDI' | 'Universal'>(defaultScheme);
  const [dentition, setDentition] = useState<'adult' | 'pediatric' | 'mixed'>('adult');
  const [showRoots, setShowRoots] = useState(true);
  const [showGingiva, setShowGingiva] = useState(true);
  const [showBadges, setShowBadges] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'current' | 'planned' | 'completed'>('all');
  const [compareBefore, setCompareBefore] = useState(false);

  // Selection & Multi-select
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedTeeth, setSelectedTeeth] = useState<string[]>(['16']);
  const primarySelected = selectedTeeth[0] || '16';

  // Form state for Add Procedure / Update Tooth
  const [condition, setCondition] = useState('caries');
  const [surfaces, setSurfaces] = useState<string[]>(['O']);
  const [status, setStatus] = useState<'current' | 'planned' | 'in_progress' | 'completed'>('completed');
  const [templateId, setTemplateId] = useState<string>(templates[0]?.id || '');
  const [priceUsd, setPriceUsd] = useState<string>(
    templates[0]?.defaultPrice ? formatDecimalString(templates[0].defaultPrice, 2) : '45.00',
  );
  const [notes, setNotes] = useState('');
  const [addToDraftInvoice, setAddToDraftInvoice] = useState(true);
  const [saving, setSaving] = useState(false);

  // Local undo/redo stack for session actions
  const [undoStack, setUndoStack] = useState<Array<{ toothNumbers: string[]; condition: string; surfaces: string[] }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ toothNumbers: string[]; condition: string; surfaces: string[] }>>([]);

  // Historical time-slider
  const sortedDates = useMemo(() => {
    const uniq = Array.from(new Set(historyEvents.map((e) => e.occurredAt.slice(0, 10)))).sort();
    return uniq;
  }, [historyEvents]);
  const [timelineIdx, setTimelineIdx] = useState<number>(-1); // -1 means live/latest

  // Projected 2D badge coordinates
  const [badges, setBadges] = useState<Array<{ code: string; label: string; x: number; y: number; count: number; cost?: string; color: string }>>([]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const toothGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const gingivaRef = useRef<THREE.Mesh[]>([]);
  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const targetLookAtRef = useRef<THREE.Vector3 | null>(null);
  const rafRef = useRef<number | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});

  // Sync default template selection
  useEffect(() => {
    if (!templateId && templates.length > 0) {
      setTemplateId(templates[0].id);
      setPriceUsd(formatDecimalString(templates[0].defaultPrice, 2));
    }
  }, [templates, templateId]);

  // Compute effective finding map (live OR historical snapshot OR before-compare)
  const effectiveFindingsMap = useMemo(() => {
    const map = new Map<string, { condition: string; surfaces: string[]; status: string; notes: string | null }>();
    if (compareBefore && sortedDates.length > 1) {
      const cutoff = sortedDates[0];
      for (const ev of [...historyEvents].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
        if (ev.occurredAt.slice(0, 10) <= cutoff) {
          map.set(ev.toothNumber, { condition: ev.condition, surfaces: ev.surfaces || [], status: ev.status, notes: ev.notes });
        }
      }
      return map;
    }

    if (timelineIdx >= 0 && sortedDates[timelineIdx]) {
      const cutoff = sortedDates[timelineIdx];
      for (const ev of [...historyEvents].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
        if (ev.occurredAt.slice(0, 10) <= cutoff) {
          map.set(ev.toothNumber, { condition: ev.condition, surfaces: ev.surfaces || [], status: ev.status, notes: ev.notes });
        }
      }
      return map;
    }

    for (const f of findings) {
      if (filterMode !== 'all' && f.status && f.status !== filterMode) continue;
      map.set(f.toothNumber, {
        condition: f.condition,
        surfaces: f.surfaces || [],
        status: f.status || 'current',
        notes: f.notes,
      });
    }
    return map;
  }, [findings, historyEvents, sortedDates, timelineIdx, compareBefore, filterMode]);

  // Load selected tooth details into editor
  useEffect(() => {
    const existing = effectiveFindingsMap.get(primarySelected);
    if (existing) {
      setCondition(existing.condition);
      setSurfaces(existing.surfaces || []);
      setNotes(existing.notes || '');
    }
  }, [primarySelected]);

  // Counts & cost per tooth for floating value badges
  const toothMetrics = useMemo(() => {
    const map = new Map<string, { count: number; latestCost?: string }>();
    for (const ex of executions) {
      if (!ex.toothNumber) continue;
      const cur = map.get(ex.toothNumber) || { count: 0 };
      cur.count += 1;
      if (!cur.latestCost) cur.latestCost = ex.reportingPrice || ex.agreedPrice;
      map.set(ex.toothNumber, cur);
    }
    for (const ev of historyEvents) {
      const cur = map.get(ev.toothNumber) || { count: 0 };
      if (cur.count === 0) cur.count = 1;
      if (!cur.latestCost && ev.costUsd) cur.latestCost = ev.costUsd;
      map.set(ev.toothNumber, cur);
    }
    return map;
  }, [executions, historyEvents]);

  function displayLabel(code: string): string {
    return scheme === 'Universal' ? FDI_TO_UNIVERSAL[code] || code : code;
  }

  function switchMode(mode: '3d' | '2d') {
    setViewMode(mode);
    onModeChange?.(mode);
  }

  function triggerPreset(preset: CameraPreset) {
    const p = CAMERA_PRESETS[preset];
    targetCamPosRef.current = new THREE.Vector3(...p.pos);
    targetLookAtRef.current = new THREE.Vector3(...p.target);
    requestRenderRef.current();
  }

  // Initialize Three.js WebGL scene
  useEffect(() => {
    if (viewMode !== '3d' || !containerRef.current) return;
    const container = containerRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
    } catch {
      setWebglError(isAr ? 'WebGL غير مدعوم — تم التحويل للمخطط ثنائي الأبعاد.' : 'WebGL unavailable — switched to 2D chart.');
      setViewMode('2d');
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(gpuStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (!isSoftwareGl) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(isAr ? 'تم فقدان سياق الرسوميات — التحويل للعرض 2D.' : 'WebGL context lost — falling back to 2D.');
      setViewMode('2d');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 640) / Math.max(container.clientHeight || 420, 1),
      0.1,
      100,
    );
    camera.position.set(...CAMERA_PRESETS.front.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.5;
    controls.maxDistance = 20;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // Clean clinical studio lighting
    const keyLight = new THREE.DirectionalLight('#FFFBF4', 2.0);
    keyLight.position.set(5, 8, 9);
    if (!isSoftwareGl) keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#BFDFFF', 1.05);
    fillLight.position.set(-7, 2, 6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#A7F3EC', 0.85);
    rimLight.position.set(0, -5, -8);
    scene.add(rimLight);

    scene.add(new THREE.AmbientLight('#EBF4FF', 0.5));

    // Raycasting for click selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      targetCamPosRef.current = null;
      targetLookAtRef.current = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // was orbit drag, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const meshes: THREE.Object3D[] = [];
      toothGroupsRef.current.forEach((g) => {
        if (g.visible) meshes.push(g);
      });
      const hits = raycaster.intersectObjects(meshes, true);
      if (hits.length > 0) {
        const hitObj = hits.find((h) => h.object.userData.toothNumber);
        const tn = hitObj?.object.userData.toothNumber as string | undefined;
        if (tn) {
          setSelectedTeeth((prev) => {
            if (multiSelect || e.shiftKey) {
              return prev.includes(tn) ? (prev.length > 1 ? prev.filter((t) => t !== tn) : prev) : [...prev, tn];
            }
            return [tn];
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const projectBadges = () => {
      const width = container.clientWidth || 640;
      const height = container.clientHeight || 420;
      const next: Array<{ code: string; label: string; x: number; y: number; count: number; cost?: string; color: string }> = [];
      toothGroupsRef.current.forEach((group, code) => {
        if (!group.visible) return;
        const finding = effectiveFindingsMap.get(code);
        const metric = toothMetrics.get(code);
        if ((!finding || finding.condition === 'healthy') && !metric) return;

        const worldPos = new THREE.Vector3();
        group.getWorldPosition(worldPos);
        worldPos.y += Number(code[0]) % 3 === 1 || Number(code[0]) === 2 || Number(code[0]) === 5 || Number(code[0]) === 6 ? 0.55 : -0.55;
        worldPos.project(camera);
        if (worldPos.z > 1) return;
        next.push({
          code,
          label: scheme === 'Universal' ? FDI_TO_UNIVERSAL[code] || code : code,
          x: (worldPos.x * 0.5 + 0.5) * width,
          y: (-worldPos.y * 0.5 + 0.5) * height,
          count: metric?.count || 0,
          cost: metric?.latestCost,
          color: CONDITION_COLOR_MAP.get(finding?.condition || 'healthy') || '#1686D9',
        });
      });
      setBadges(next);
    };

    const renderFrame = () => {
      let needsMore = false;
      if (targetCamPosRef.current && targetLookAtRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.14);
        controls.target.lerp(targetLookAtRef.current, 0.14);
        if (
          camera.position.distanceTo(targetCamPosRef.current) < 0.05 &&
          controls.target.distanceTo(targetLookAtRef.current) < 0.05
        ) {
          camera.position.copy(targetCamPosRef.current);
          controls.target.copy(targetLookAtRef.current);
          targetCamPosRef.current = null;
          targetLookAtRef.current = null;
        } else {
          needsMore = true;
        }
      }
      controls.update();
      renderer.render(scene, camera);
      if (showBadges) projectBadges();
      if (needsMore) {
        rafRef.current = requestAnimationFrame(renderFrame);
      } else {
        rafRef.current = null;
      }
    };

    const requestRender = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;

    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = Math.max(container.clientHeight || 420, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneRef.current = null;
      rendererRef.current = null;
      toothGroupsRef.current.clear();
      gingivaRef.current = [];
    };
  }, [viewMode]);

  // Rebuild tooth meshes whenever dentition changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || viewMode !== '3d') return;

    toothGroupsRef.current.forEach((g) => scene.remove(g));
    toothGroupsRef.current.clear();
    gingivaRef.current.forEach((m) => scene.remove(m));
    gingivaRef.current = [];

    const includePerm = dentition === 'adult' || dentition === 'mixed';
    const includePrim = dentition === 'pediatric' || dentition === 'mixed';

    if (includePerm) {
      UPPER_PERM.forEach((code, idx) => {
        const g = createToothGroup(code, true, false);
        const p = getToothArchPlacement(code, true, idx, UPPER_PERM.length, false);
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = p.rotY;
        scene.add(g);
        toothGroupsRef.current.set(code, g);
      });
      LOWER_PERM.forEach((code, idx) => {
        const g = createToothGroup(code, false, false);
        const p = getToothArchPlacement(code, false, idx, LOWER_PERM.length, false);
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = p.rotY;
        scene.add(g);
        toothGroupsRef.current.set(code, g);
      });
    }

    if (includePrim) {
      UPPER_PRIM.forEach((code, idx) => {
        const g = createToothGroup(code, true, true);
        const p = getToothArchPlacement(code, true, idx, UPPER_PRIM.length, true);
        g.position.set(p.x, dentition === 'mixed' ? p.y - 0.15 : p.y, dentition === 'mixed' ? p.z + 0.55 : p.z);
        g.rotation.y = p.rotY;
        scene.add(g);
        toothGroupsRef.current.set(code, g);
      });
      LOWER_PRIM.forEach((code, idx) => {
        const g = createToothGroup(code, false, true);
        const p = getToothArchPlacement(code, false, idx, LOWER_PRIM.length, true);
        g.position.set(p.x, dentition === 'mixed' ? p.y + 0.15 : p.y, dentition === 'mixed' ? p.z + 0.55 : p.z);
        g.rotation.y = p.rotY;
        scene.add(g);
        toothGroupsRef.current.set(code, g);
      });
    }

    const gUpper = createGingivaArch(true, dentition === 'pediatric');
    const gLower = createGingivaArch(false, dentition === 'pediatric');
    gUpper.visible = showGingiva;
    gLower.visible = showGingiva;
    scene.add(gUpper, gLower);
    gingivaRef.current = [gUpper, gLower];

    requestRenderRef.current();
  }, [dentition, viewMode]);

  // Apply colors, conditions, roots, gingiva, and selection highlights
  useEffect(() => {
    if (viewMode !== '3d') return;
    gingivaRef.current.forEach((m) => {
      m.visible = showGingiva;
    });

    toothGroupsRef.current.forEach((group, code) => {
      const f = effectiveFindingsMap.get(code);
      const cond = f?.condition || 'healthy';
      const crown = group.getObjectByName('crown') as THREE.Mesh | undefined;
      const roots = group.getObjectByName('roots') as THREE.Group | undefined;
      const implantScrew = group.getObjectByName('implantScrew') as THREE.Group | undefined;
      const canalLines = group.getObjectByName('canalLines') as THREE.Group | undefined;
      const patch = group.getObjectByName('surfacePatch') as THREE.Mesh | undefined;
      const ring = group.getObjectByName('selectionRing') as THREE.Mesh | undefined;
      const bracket = group.getObjectByName('orthoBracket') as THREE.Mesh | undefined;

      const isSelected = selectedTeeth.includes(code);
      if (ring) {
        ring.visible = isSelected || f?.status === 'planned' || f?.status === 'in_progress';
        const ringMat = ring.material as THREE.MeshBasicMaterial;
        ringMat.color.set(
          isSelected
            ? '#1686D9'
            : f?.status === 'planned'
              ? '#E0A82E'
              : '#1CA3BA',
        );
      }

      if (roots) roots.visible = showRoots && cond !== 'implant' && cond !== 'missing' && cond !== 'extraction';
      if (implantScrew) implantScrew.visible = cond === 'implant';
      if (canalLines) canalLines.visible = cond === 'root_canal';
      if (bracket) bracket.visible = cond === 'ortho';

      if (crown) {
        const mat = crown.material as THREE.MeshPhysicalMaterial;
        if (cond === 'missing' || cond === 'extraction') {
          mat.transparent = true;
          mat.opacity = 0.22;
          mat.color.set('#94A3B8');
        } else if (cond === 'crown' || cond === 'bridge') {
          mat.transparent = false;
          mat.opacity = 1;
          mat.color.set(cond === 'crown' ? '#E3B64B' : '#C98C1A');
          mat.metalness = 0.45;
          mat.roughness = 0.2;
        } else if (cond === 'veneer') {
          mat.transparent = false;
          mat.opacity = 1;
          mat.color.set('#E0F5FF');
          mat.metalness = 0.05;
          mat.roughness = 0.1;
        } else if (cond === 'fracture') {
          mat.transparent = false;
          mat.opacity = 1;
          mat.color.set('#FDBA74');
          mat.metalness = 0.02;
          mat.roughness = 0.55;
        } else if (cond === 'root_canal') {
          mat.transparent = true;
          mat.opacity = 0.72;
          mat.color.set('#F3E8FF');
        } else {
          mat.transparent = false;
          mat.opacity = 1;
          mat.color.set('#F4F1EA');
          mat.metalness = 0.02;
          mat.roughness = 0.22;
        }
      }

      if (patch) {
        if (cond === 'caries' || cond === 'filled') {
          patch.visible = true;
          (patch.material as THREE.MeshStandardMaterial).color.set(
            cond === 'caries' ? '#D93B4A' : '#2B8BE0',
          );
        } else {
          patch.visible = false;
        }
      }
    });

    requestRenderRef.current();
  }, [effectiveFindingsMap, selectedTeeth, showRoots, showGingiva, viewMode, showBadges]);

  function toggleSurface(s: string) {
    setSurfaces((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  async function handleSaveProcedure(override?: { toothNumbers: string[]; condition: string; surfaces: string[] }) {
    const targets = override?.toothNumbers || selectedTeeth;
    const cond = override?.condition || condition;
    const surfs = override?.surfaces || surfaces;
    setSaving(true);
    try {
      if (!override) {
        setUndoStack((prev) => [
          ...prev.slice(-14),
          {
            toothNumbers: [...targets],
            condition: findings.find((f) => f.toothNumber === targets[0])?.condition || 'healthy',
            surfaces: findings.find((f) => f.toothNumber === targets[0])?.surfaces || [],
          },
        ]);
        setRedoStack([]);
      }

      await apiJson(`/patients/${patientId}/chart-procedure`, 'POST', {
        toothNumbers: targets,
        condition: cond,
        surfaces: surfs,
        status,
        templateId: templateId || undefined,
        priceUsd: priceUsd || '0',
        notes: notes.trim() || undefined,
        createExecution: !override && status !== 'current',
        addToDraftInvoice: !override && addToDraftInvoice && status !== 'current',
      });

      await onProcedureAdded();
      onToast(
        isAr
          ? `تم تحديث السن (${targets.map(displayLabel).join(', ')}) وربطه بالخط الزمني.`
          : `Updated tooth (${targets.map(displayLabel).join(', ')}) and linked to timeline.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleUndo() {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, { toothNumbers: last.toothNumbers, condition, surfaces }]);
    await handleSaveProcedure(last);
  }

  async function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, next]);
    await handleSaveProcedure(next);
  }

  if (viewMode === '2d') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {webglError && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {webglError}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setWebglError(null);
              switchMode('3d');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Layers className="h-3.5 w-3.5" />
            {isAr ? 'العودة إلى المخطط ثلاثي الأبعاد (3D)' : 'Switch to 3D Interactive Chart'}
          </button>
        </div>
        <Odontogram
          lang={lang}
          findings={findings}
          plannedItems={plannedItems}
          executions={executions}
          templates={templates}
          onSaveTooth={onSaveSimpleTooth}
        />
      </div>
    );
  }

  const surfaceSelected = (s: string) => surfaces.includes(s);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* 3D Interactive Viewport */}
      <div className="xl:col-span-8 flex flex-col gap-3 min-w-0">
        <div className="relative h-[380px] min-[430px]:h-[440px] sm:h-[520px] w-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[radial-gradient(ellipse_at_50%_40%,#EAF4FC_0%,#D2E6F6_65%,#BDD8EE_100%)] dark:bg-[radial-gradient(ellipse_at_50%_40%,#1F334D_0%,#132234_65%,#0D1724_100%)]">
          {/* Unified Top Overlay Controls (no overlap at 360px) */}
          <div className="absolute inset-x-2.5 top-2.5 z-20 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
            <div className="flex flex-wrap items-center gap-1 pointer-events-auto">
              {(['adult', 'pediatric', 'mixed'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDentition(d)}
                  className={`min-h-[34px] rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    dentition === d
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)]/95 text-[var(--color-text-main)]'
                  }`}
                >
                  {d === 'adult' ? (isAr ? 'دائمة (32)' : 'Adult (32)') : d === 'pediatric' ? (isAr ? 'لبنية (20)' : 'Primary (20)') : isAr ? 'مختلطة' : 'Mixed'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setScheme((s) => (s === 'FDI' ? 'Universal' : 'FDI'))}
                className="min-h-[34px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2 py-1 font-mono text-[11px] font-semibold text-[var(--color-text-main)]"
              >
                {scheme}
              </button>
            </div>

            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title={isAr ? 'تراجع' : 'Undo'}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-1.5 text-[var(--color-text-main)] disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title={isAr ? 'إعادة' : 'Redo'}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-1.5 text-[var(--color-text-main)] disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => switchMode('2d')}
                className="min-h-[34px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2 py-1 text-[11px] font-semibold text-[var(--color-text-main)] whitespace-nowrap"
              >
                {isAr ? 'عرض 2D كلاسيكي' : '2D Fallback'}
              </button>
            </div>
          </div>

          {/* WebGL Canvas Mount */}
          <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

          {/* Floating Value Badges (projected from 3D world coords, pointer-events-none) */}
          {showBadges && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {badges.map((b) => (
                <div
                  key={b.code}
                  style={{ left: `${b.x}px`, top: `${b.y}px` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md border border-white/60 bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow-sm tabular-nums"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: b.color }} />
                  <span>{b.label}</span>
                  {b.cost && <span className="text-sky-200">${Number(b.cost).toFixed(0)}</span>}
                </div>
              ))}
            </div>
          )}

          {/* Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
          <div className="absolute bottom-2.5 left-1/2 z-20 -translate-x-1/2 w-[calc(100%-16px)] max-w-3xl">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-lg">
              <div className="flex items-center justify-between px-3 py-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  {(['front', 'upper', 'lower', 'right', 'left', 'occlusal'] as CameraPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => triggerPreset(p)}
                      className="rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--color-text-muted)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
                    >
                      {p === 'front' ? (isAr ? 'أمامي' : 'Front')
                        : p === 'upper' ? (isAr ? 'علوي' : 'Upper')
                          : p === 'lower' ? (isAr ? 'سفلي' : 'Lower')
                            : p === 'right' ? (isAr ? 'يمين' : 'Right')
                              : p === 'left' ? (isAr ? 'يسار' : 'Left')
                                : isAr ? 'إطباقي' : 'Occlusal'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]"
                  title={isAr ? 'إخفاء/إظهار الأدوات' : 'Toggle Dock'}
                >
                  {dockOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                </button>
              </div>

              {dockOpen && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRoots((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold ${
                        showRoots ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {showRoots ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {isAr ? 'الجذور' : 'Roots'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGingiva((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold ${
                        showGingiva ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {isAr ? 'اللثة' : 'Gingiva'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBadges((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold ${
                        showBadges ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {isAr ? 'القيم' : 'Badges'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMultiSelect((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold ${
                        multiSelect ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                      {isAr ? 'تحديد متعدد' : 'Multi-select'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['all', 'planned', 'completed'] as const).map((fm) => (
                      <button
                        key={fm}
                        type="button"
                        onClick={() => setFilterMode(fm)}
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          filterMode === fm ? 'bg-[var(--color-primary)] text-white' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
                        }`}
                      >
                        {fm === 'all' ? (isAr ? 'الكل' : 'All') : fm === 'planned' ? (isAr ? 'مخطط' : 'Planned') : isAr ? 'منفذ' : 'Done'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => triggerPreset('front')}
                      className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]"
                      title={isAr ? 'إعادة ضبط الكاميرا' : 'Reset camera'}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Historical Time-Slider & Before/After Compare */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-main)]">
            <History className="h-4 w-4 text-[var(--color-primary)]" />
            <span>{isAr ? 'الشريط الزمني لحالة الأسنان' : 'Historical Chart Timeline'}</span>
          </div>
          {sortedDates.length > 0 ? (
            <div className="flex flex-wrap flex-1 min-w-0 sm:min-w-[220px] items-center gap-3">
              <input
                type="range"
                min={0}
                max={sortedDates.length}
                value={timelineIdx < 0 ? sortedDates.length : timelineIdx}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCompareBefore(false);
                  setTimelineIdx(val >= sortedDates.length ? -1 : val);
                }}
                className="flex-1 accent-[var(--color-primary)]"
              />
              <span className="font-mono text-xs font-semibold text-[var(--color-primary)] tabular-nums">
                {compareBefore
                  ? `${isAr ? 'قبل' : 'Before'}: ${sortedDates[0]}`
                  : timelineIdx < 0
                    ? isAr ? 'الحالة الحالية' : 'Current'
                    : sortedDates[timelineIdx]}
              </span>
              {sortedDates.length > 1 && (
                <button
                  type="button"
                  onClick={() => setCompareBefore((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    compareBefore ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {compareBefore ? (isAr ? 'عرض بعد' : 'Show After') : isAr ? 'مقارنة قبل' : 'Compare Before'}
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs text-[var(--color-text-muted)]">
              {isAr ? 'سيظهر التطور الزمني تلقائياً عند تسجيل أول إجراء.' : 'History slider activates once chart procedures are logged.'}
            </span>
          )}
        </div>

        {/* Compact Color Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-[11px]">
          {CONDITIONS.map((c) => (
            <div key={c.code} className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
              <span className="h-2.5 w-2.5 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
              <span>{isAr ? c.ar : c.en}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right Side Tooth Inspector & Atomic Add Procedure Panel */}
      <aside className="xl:col-span-4 space-y-4">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">
                {selectedTeeth.length > 1
                  ? isAr ? `تحديد متعدد (${selectedTeeth.length} أسنان)` : `Multi-select (${selectedTeeth.length} teeth)`
                  : isAr ? 'السن المحدد' : 'Selected Tooth'}
              </div>
              <div className="mt-0.5 font-mono text-2xl font-bold text-[var(--color-primary)] tabular-nums">
                #{selectedTeeth.map(displayLabel).join(', #')}
              </div>
            </div>
            <div className="text-end font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
              {toothMetrics.get(primarySelected)?.count || 0} {isAr ? 'إجراء' : 'proc.'}
              {toothMetrics.get(primarySelected)?.latestCost && (
                <div className="font-semibold text-[var(--color-text-main)]">
                  ${Number(toothMetrics.get(primarySelected)!.latestCost).toFixed(2)}
                </div>
              )}
            </div>
          </div>

          {/* 5-Surface Clickable SVG Map */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
            <div className="text-xs space-y-1 min-w-0">
              <div className="font-semibold text-[var(--color-text-main)]">
                {isAr ? 'خريطة الأسطح الخمسة' : '5-Surface Map'}
              </div>
              <div className="text-[11px] text-[var(--color-text-muted)]">
                {isAr ? 'انقر لاختيار الأسطح المصابة أو المعالجة' : 'Click surfaces to toggle selection'}
              </div>
              <div className="font-mono text-xs font-bold text-[var(--color-primary)]">
                {surfaces.length ? surfaces.join(' · ') : '—'}
              </div>
            </div>

            <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0">
              {/* Buccal / Top */}
              <polygon
                points="15,15 85,15 68,32 32,32"
                onClick={() => toggleSurface('B')}
                className="cursor-pointer transition"
                fill={surfaceSelected('B') ? '#1686D9' : '#E2EDF5'}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* Lingual / Bottom */}
              <polygon
                points="32,68 68,68 85,85 15,85"
                onClick={() => toggleSurface('L')}
                className="cursor-pointer transition"
                fill={surfaceSelected('L') ? '#1686D9' : '#E2EDF5'}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* Mesial / Left */}
              <polygon
                points="15,15 32,32 32,68 15,85"
                onClick={() => toggleSurface('M')}
                className="cursor-pointer transition"
                fill={surfaceSelected('M') ? '#1686D9' : '#E2EDF5'}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* Distal / Right */}
              <polygon
                points="85,15 85,85 68,68 68,32"
                onClick={() => toggleSurface('D')}
                className="cursor-pointer transition"
                fill={surfaceSelected('D') ? '#1686D9' : '#E2EDF5'}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* Occlusal / Center */}
              <rect
                x="32"
                y="32"
                width="36"
                height="36"
                onClick={() => toggleSurface('O')}
                className="cursor-pointer transition"
                fill={surfaceSelected('O') ? '#0F6EB8' : '#F8FAFC'}
                stroke="#64748B"
                strokeWidth="1.5"
              />
              <text x="50" y="27" textAnchor="middle" fontSize="9" fill={surfaceSelected('B') ? '#fff' : '#334155'} className="pointer-events-none font-bold">B</text>
              <text x="50" y="80" textAnchor="middle" fontSize="9" fill={surfaceSelected('L') ? '#fff' : '#334155'} className="pointer-events-none font-bold">L</text>
              <text x="23" y="53" textAnchor="middle" fontSize="9" fill={surfaceSelected('M') ? '#fff' : '#334155'} className="pointer-events-none font-bold">M</text>
              <text x="77" y="53" textAnchor="middle" fontSize="9" fill={surfaceSelected('D') ? '#fff' : '#334155'} className="pointer-events-none font-bold">D</text>
              <text x="50" y="54" textAnchor="middle" fontSize="10" fill={surfaceSelected('O') ? '#fff' : '#334155'} className="pointer-events-none font-bold">O/I</text>
            </svg>
          </div>

          {/* Condition & Status */}
          <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-semibold text-[var(--color-text-muted)]">
                {isAr ? 'الحالة السريرية' : 'Condition'}
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
              >
                {CONDITIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {isAr ? c.ar : c.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-semibold text-[var(--color-text-muted)]">
                {isAr ? 'حالة الإجراء' : 'Status'}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
              >
                <option value="completed">{isAr ? 'منفذ ومكتمل' : 'Completed'}</option>
                <option value="planned">{isAr ? 'مخطط (قيد الخطة)' : 'Planned'}</option>
                <option value="in_progress">{isAr ? 'قيد التنفيذ' : 'In Progress'}</option>
                <option value="current">{isAr ? 'توثيق حالة فقط' : 'Status Only'}</option>
              </select>
            </div>
          </div>

          {/* Linked Procedure Template & Price */}
          {templates.length > 0 && status !== 'current' && (
            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2.5">
              <div className="min-[430px]:col-span-2 min-w-0">
                <label className="mb-1 block text-[11px] font-semibold text-[var(--color-text-muted)]">
                  {isAr ? 'الإجراء العلاجي المرتبط' : 'Procedure Template'}
                </label>
                <select
                  value={templateId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setTemplateId(id);
                    const found = templates.find((t) => t.id === id);
                    if (found) setPriceUsd(formatDecimalString(found.defaultPrice, 2));
                  }}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {isAr ? t.nameAr : t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[var(--color-text-muted)]">
                  {isAr ? 'السعر ($)' : 'Fee ($)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  dir="ltr"
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 font-mono text-xs outline-none focus:border-[var(--color-primary)] tabular-nums"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--color-text-muted)]">
              {isAr ? 'ملاحظات الطبيب' : 'Clinical Notes'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isAr ? 'تفاصيل التشخيص أو المواد المستخدمة...' : 'Diagnosis or material notes...'}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          {status !== 'current' && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-text-main)]">
              <input
                type="checkbox"
                checked={addToDraftInvoice}
                onChange={(e) => setAddToDraftInvoice(e.target.checked)}
                className="h-4 w-4 rounded text-[var(--color-primary)]"
              />
              {isAr ? 'إضافة سطر تلقائي لمسودة فاتورة المريض' : 'Auto-add line to patient draft invoice'}
            </label>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveProcedure()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {saving
              ? isAr ? 'جارٍ الحفظ والربط...' : 'Saving...'
              : isAr ? 'حفظ وتنفيذ الإجراء على المخطط' : 'Save & Record on Chart'}
          </button>
        </div>
      </aside>
    </div>
  );
}
