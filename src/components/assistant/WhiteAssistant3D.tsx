import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface WhiteAssistant3DProps {
  geometryMode?: 'sphere' | 'monogram';
  isAudioActive?: boolean;
  audioLevel?: number; // 0.0 - 1.0
  rotationSpeed?: number;
  wireframeDensity?: number;
  interactive?: boolean;
  pointerFollow?: boolean;
  className?: string;
}

export const WhiteAssistant3D: React.FC<WhiteAssistant3DProps> = ({
  geometryMode = 'sphere',
  isAudioActive = false,
  audioLevel = 0,
  rotationSpeed = 1.0,
  interactive = true,
  pointerFollow = true,
  className = 'w-full h-full'
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  const sphereGroupRef = useRef<THREE.Group | null>(null);
  const monogramGroupRef = useRef<THREE.Group | null>(null);
  const ringsGroupRef = useRef<THREE.Group | null>(null);

  const audioLevelRef = useRef(audioLevel);
  const isAudioActiveRef = useRef(isAudioActive);
  const rotSpeedRef = useRef(rotationSpeed);
  const interactiveRef = useRef(interactive);
  const pointerFollowRef = useRef(pointerFollow);

  useEffect(() => {
    audioLevelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    isAudioActiveRef.current = isAudioActive;
  }, [isAudioActive]);

  useEffect(() => {
    rotSpeedRef.current = rotationSpeed;
  }, [rotationSpeed]);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    pointerFollowRef.current = pointerFollow;
  }, [pointerFollow]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 300;
    const height = container.clientHeight || 300;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    let targetCameraZ = 7;
    camera.position.z = targetCameraZ;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    dirLight.position.set(5, 10, 7);
    scene.add(dirLight);

    // Geometry Mode 1: Geodesic Wireframe Sphere + Inner Core
    const sphereGroup = new THREE.Group();
    sphereGroupRef.current = sphereGroup;

    const outerGeo = new THREE.IcosahedronGeometry(2.0, 2);
    const outerWireframe = new THREE.WireframeGeometry(outerGeo);
    const outerMat = new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 1 });
    const outerLine = new THREE.LineSegments(outerWireframe, outerMat);
    sphereGroup.add(outerLine);

    const innerGeo = new THREE.OctahedronGeometry(1.1, 1);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      wireframe: true,
      wireframeLinewidth: 1
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    sphereGroup.add(innerMesh);
    scene.add(sphereGroup);

    // Geometry Mode 2: Sculpted Geometric "W" Monogram
    const monogramGroup = new THREE.Group();
    monogramGroupRef.current = monogramGroup;

    const barGeo = new THREE.BoxGeometry(0.35, 2.5, 0.35);
    const barWireMat = new THREE.LineBasicMaterial({ color: 0xffffff });
    const barFillMat = new THREE.MeshBasicMaterial({ color: 0x09090c });

    const createWBar = (posX: number, angleZ: number) => {
      const barGroup = new THREE.Group();
      const mesh = new THREE.Mesh(barGeo, barFillMat);
      const wire = new THREE.LineSegments(new THREE.WireframeGeometry(barGeo), barWireMat);
      barGroup.add(mesh);
      barGroup.add(wire);
      barGroup.position.x = posX;
      barGroup.rotation.z = angleZ;
      return barGroup;
    };

    monogramGroup.add(createWBar(-1.45, -0.24));
    monogramGroup.add(createWBar(-0.48, 0.24));
    monogramGroup.add(createWBar(0.48, -0.24));
    monogramGroup.add(createWBar(1.45, 0.24));

    const frameGeo = new THREE.OctahedronGeometry(2.7, 0);
    const frameWireMat = new THREE.LineBasicMaterial({ color: 0xff5a1f });
    const frameWire = new THREE.LineSegments(new THREE.WireframeGeometry(frameGeo), frameWireMat);
    monogramGroup.add(frameWire);
    scene.add(monogramGroup);

    // Concentric Acoustic Pulse Rings
    const ringsGroup = new THREE.Group();
    ringsGroupRef.current = ringsGroup;
    const ringGeometries: THREE.RingGeometry[] = [];
    const ringMaterials: THREE.MeshBasicMaterial[] = [];
    for (let r = 0; r < 3; r++) {
      const ringGeo = new THREE.RingGeometry(2.3 + r * 0.4, 2.32 + r * 0.4, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: r === 0 ? 0xff5a1f : 0x42424e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: r === 0 ? 0.55 : 0.35
      });
      ringGeometries.push(ringGeo);
      ringMaterials.push(ringMat);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringsGroup.add(ringMesh);
    }
    scene.add(ringsGroup);

    sphereGroup.visible = geometryMode === 'sphere';
    monogramGroup.visible = geometryMode === 'monogram';

    // Interactive Orbit + Cursor Parallax Tracking
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let orbitRotationX = 0;
    let orbitRotationY = 0;
    let cursorTiltX = 0;
    let cursorTiltY = 0;
    let currentCursorTiltX = 0;
    let currentCursorTiltY = 0;
    let spinAccumY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (isDragging && interactiveRef.current) {
        const deltaX = e.clientX - prevMouseX;
        const deltaY = e.clientY - prevMouseY;
        orbitRotationY += deltaX * 0.009;
        orbitRotationX = Math.max(-1.2, Math.min(1.2, orbitRotationX + deltaY * 0.009));
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      }

      if (pointerFollowRef.current) {
        const rect = container.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const normX = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(window.innerWidth * 0.45, 220)));
        const normY = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(window.innerHeight * 0.45, 220)));
        const tiltStrength = interactiveRef.current ? 0.38 : 0.48;
        cursorTiltY = normX * tiltStrength;
        cursorTiltX = normY * tiltStrength * 0.7;
      }
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!interactiveRef.current) return;
      e.preventDefault();
      targetCameraZ = Math.max(4.2, Math.min(11, targetCameraZ + (e.deltaY > 0 ? 0.45 : -0.45)));
    };

    const onDoubleClick = () => {
      if (!interactiveRef.current) return;
      orbitRotationX = 0;
      orbitRotationY = 0;
      targetCameraZ = 7;
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width: newWidth, height: newHeight } = entry.contentRect;
        if (newWidth > 0 && newHeight > 0) {
          camera.aspect = newWidth / newHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(newWidth, newHeight);
        }
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();

    const animate = () => {
      const elapsedTime = clock.getElapsedTime();
      const effectiveAudio = isAudioActiveRef.current
        ? Math.max(0.4, audioLevelRef.current)
        : audioLevelRef.current;

      const audioPulse = Math.sin(elapsedTime * 8) * effectiveAudio * 0.15;
      const baseScale = 1 + audioPulse;

      currentCursorTiltX += (cursorTiltX - currentCursorTiltX) * 0.08;
      currentCursorTiltY += (cursorTiltY - currentCursorTiltY) * 0.08;
      camera.position.z += (targetCameraZ - camera.position.z) * 0.12;
      spinAccumY += 0.006 * rotSpeedRef.current;

      if (sphereGroup.visible) {
        const targetY = spinAccumY + orbitRotationY + currentCursorTiltY;
        const targetX = orbitRotationX + currentCursorTiltX + Math.sin(elapsedTime * 0.6) * 0.06;
        sphereGroup.rotation.y += (targetY - sphereGroup.rotation.y) * 0.12;
        sphereGroup.rotation.x += (targetX - sphereGroup.rotation.x) * 0.12;
        sphereGroup.scale.set(baseScale, baseScale, baseScale);

        innerMesh.rotation.y -= 0.012;
        innerMesh.rotation.z += 0.008;
      }

      if (monogramGroup.visible) {
        const targetY = (interactiveRef.current ? spinAccumY : Math.sin(elapsedTime * 0.8) * 0.18) + orbitRotationY + currentCursorTiltY;
        const targetX = orbitRotationX + currentCursorTiltX;
        monogramGroup.rotation.y += (targetY - monogramGroup.rotation.y) * 0.12;
        monogramGroup.rotation.x += (targetX - monogramGroup.rotation.x) * 0.12;
        monogramGroup.scale.set(baseScale, baseScale, baseScale);
      }

      if (ringsGroup) {
        ringsGroup.rotation.z += 0.004;
        ringsGroup.rotation.x = currentCursorTiltX * 0.5;
        ringsGroup.rotation.y = currentCursorTiltY * 0.5;
        ringsGroup.children.forEach((child, idx) => {
          const mesh = child as THREE.Mesh;
          const ringPulse = Math.sin(elapsedTime * 4 + idx) * 0.05 + baseScale;
          mesh.scale.set(ringPulse, ringPulse, ringPulse);
        });
      }

      renderer.render(scene, camera);
      animFrameIdRef.current = requestAnimationFrame(animate);
    };

    animFrameIdRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      resizeObserver.disconnect();

      outerGeo.dispose();
      outerWireframe.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      barGeo.dispose();
      barWireMat.dispose();
      barFillMat.dispose();
      frameGeo.dispose();
      frameWireMat.dispose();
      ringGeometries.forEach(g => g.dispose());
      ringMaterials.forEach(m => m.dispose());

      renderer.dispose();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (sphereGroupRef.current) {
      sphereGroupRef.current.visible = geometryMode === 'sphere';
    }
    if (monogramGroupRef.current) {
      monogramGroupRef.current.visible = geometryMode === 'monogram';
    }
  }, [geometryMode]);

  return (
    <div
      ref={mountRef}
      className={`relative overflow-hidden select-none ${
        interactive ? 'cursor-grab active:cursor-grabbing' : ''
      } ${className}`}
      title={interactive ? 'White 3D Assistant // Drag to orbit, scroll to zoom, double-click to reset' : undefined}
    />
  );
};
