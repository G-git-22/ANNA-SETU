import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const RELIEF_NODES = [
  { name: 'Central Supply Depot', lat: 0.55, lon: 0.4 },
  { name: 'Brahmaputra Basin Hub', lat: -0.45, lon: 0.85 },
  { name: 'Kosi River Relief Camp', lat: 1.05, lon: -0.35 },
  { name: 'Sundarbans Delta Depot', lat: -0.85, lon: -0.55 },
  { name: 'Garhwal Ridge Outpost', lat: 0.2, lon: -1.05 },
  { name: 'Cauvery Coastal Shelter', lat: 0.8, lon: 0.95 },
];

/**
 * Interactive 3D Humanitarian Globe with particle atmosphere, floating supply
 * package cubes, dynamic lighting, mouse parallax, and node highlights.
 */
export const HeroGlobe3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const [activeNode, setActiveNode] = useState<string>(RELIEF_NODES[0].name);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 350;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 5.4);

    // Dynamic lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);
    const pointLight = new THREE.PointLight(0x10a878, 2.4, 15);
    pointLight.position.set(3.2, 2.5, 3.5);
    scene.add(pointLight);

    const group = new THREE.Group();
    scene.add(group);

    // Core Globe
    const sphereGeo = new THREE.SphereGeometry(1.55, 28, 20);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x334e68,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    });
    group.add(new THREE.Mesh(sphereGeo, wireMat));

    const innerGeo = new THREE.SphereGeometry(1.5, 24, 24);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x101b2d,
      roughness: 0.7,
      metalness: 0.15,
      transparent: true,
      opacity: 0.92,
    });
    group.add(new THREE.Mesh(innerGeo, innerMat));

    // Relief Centre Nodes
    const nodePositions: THREE.Vector3[] = RELIEF_NODES.map(({ lat, lon }) => {
      const r = 1.57;
      return new THREE.Vector3(
        r * Math.cos(lat) * Math.cos(lon),
        r * Math.sin(lat),
        r * Math.cos(lat) * Math.sin(lon)
      );
    });

    const nodeGeo = new THREE.SphereGeometry(0.068, 14, 14);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x10a878 });
    nodePositions.forEach((pos) => {
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.copy(pos);
      group.add(node);
    });

    // Resource Flow Arcs & Pulses
    const hub = nodePositions[0];
    const pulses: Array<{ mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; offset: number }> = [];
    const pulseGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });

    nodePositions.slice(1).forEach((dest, idx) => {
      const mid = hub.clone().add(dest).multiplyScalar(0.5).normalize().multiplyScalar(2.15);
      const curve = new THREE.QuadraticBezierCurve3(hub, mid, dest);
      const pts = curve.getPoints(32);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x10a878,
        transparent: true,
        opacity: 0.55,
      });
      group.add(new THREE.Line(lineGeo, lineMat));

      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      group.add(pulse);
      pulses.push({ mesh: pulse, curve, offset: idx * 0.2 });
    });

    // Floating Food Resource Supply Cubes
    const boxGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.4 });
    const supplyBoxes: Array<{ mesh: THREE.Mesh; angle: number; radius: number; y: number }> = [];
    for (let i = 0; i < 4; i += 1) {
      const box = new THREE.Mesh(boxGeo, boxMat);
      const angle = (i * Math.PI) / 2;
      const radius = 2.05;
      const y = (i % 2 === 0 ? 1 : -1) * 0.45;
      box.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      group.add(box);
      supplyBoxes.push({ mesh: box, angle, radius, y });
    }

    // 3D Particle Atmosphere (capped at 90 particles for GPU efficiency)
    const particleCount = 90;
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const r = 2.2 + Math.random() * 1.1;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      particlePos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      particlePos[i * 3 + 1] = r * Math.cos(phi);
      particlePos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xddf5ea,
      size: 0.032,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    group.add(particles);

    // Mouse-responsive parallax
    let targetRotX = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 0.35;
      targetRotX = ny;
    };
    container.addEventListener('pointermove', onPointerMove);

    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.1 }
    );
    observer.observe(container);

    let rafId = 0;
    let t = 0;

    const renderFrame = () => {
      if (isVisible && !reducedMotion) {
        t += 0.006;
        group.rotation.y += 0.003;
        group.rotation.x += (targetRotX - group.rotation.x) * 0.05;
        pointLight.position.x = Math.cos(t * 0.8) * 3.4;
        pulses.forEach((p) => {
          const u = (t + p.offset) % 1;
          p.mesh.position.copy(p.curve.getPoint(u));
        });
        supplyBoxes.forEach((b, idx) => {
          b.mesh.rotation.x += 0.01;
          b.mesh.rotation.y += 0.012;
          b.mesh.position.y = b.y + Math.sin(t * 2 + idx) * 0.08;
        });
      }
      renderer?.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    renderFrame();

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 400;
      const h = container.clientHeight || 350;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', handleResize);
      sphereGeo.dispose();
      wireMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      boxGeo.dispose();
      boxMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer?.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className="flex h-[320px] w-full items-center justify-center rounded-2xl bg-[#101B2D] p-6 text-center text-white">
        <div>
          <div className="mx-auto h-28 w-28 rounded-full border-2 border-[#10A878]/50 bg-[#17243A]" />
          <p className="mt-4 text-xs font-medium text-slate-300">
            Equitable Humanitarian Supply Network
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#101B2D] shadow-elevated ring-1 ring-white/10">
      <div
        ref={containerRef}
        className="h-[300px] w-full cursor-grab sm:h-[360px]"
        aria-label="Interactive 3D globe illustrating humanitarian food distribution pathways"
      />
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#17243A]/85 px-3 py-2 text-[11px] text-slate-200 backdrop-blur">
        <div className="flex flex-wrap items-center gap-1.5">
          {RELIEF_NODES.slice(0, 3).map((n) => (
            <button
              key={n.name}
              type="button"
              onMouseEnter={() => setActiveNode(n.name)}
              onClick={() => setActiveNode(n.name)}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                activeNode === n.name
                  ? 'bg-[#10A878] text-white'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {n.name.split(' ')[0]}
            </button>
          ))}
        </div>
        <span className="font-mono text-[#DDF5EA]">{activeNode}</span>
      </div>
    </div>
  );
};
