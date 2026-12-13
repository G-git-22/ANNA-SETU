import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Interactive 3D Mathematical Intelligence Lattice representing integer partition
 * structures and connected numerical nodes.
 */
export const MathLattice3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 260;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 4.6);

    const group = new THREE.Group();
    scene.add(group);

    // Outer icosahedron structure
    const icoGeo = new THREE.IcosahedronGeometry(1.35, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x0f8a5f,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    group.add(new THREE.Mesh(icoGeo, wireMat));

    // Inner octahedron core
    const octGeo = new THREE.OctahedronGeometry(0.72, 0);
    const octMat = new THREE.MeshBasicMaterial({
      color: 0x334e68,
      wireframe: true,
      transparent: true,
      opacity: 0.75,
    });
    const inner = new THREE.Mesh(octGeo, octMat);
    group.add(inner);

    // Partition vertex nodes
    const posAttr = icoGeo.getAttribute('position');
    const seen = new Set<string>();
    const nodeGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    for (let i = 0; i < posAttr.count; i += 1) {
      const x = Number(posAttr.getX(i).toFixed(2));
      const y = Number(posAttr.getY(i).toFixed(2));
      const z = Number(posAttr.getZ(i).toFixed(2));
      const key = `${x},${y},${z}`;
      if (!seen.has(key) && seen.size < 20) {
        seen.add(key);
        const dot = new THREE.Mesh(nodeGeo, nodeMat);
        dot.position.set(x, y, z);
        group.add(dot);
      }
    }

    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.1 }
    );
    observer.observe(container);

    let rafId = 0;
    const renderFrame = () => {
      if (isVisible && !reducedMotion) {
        group.rotation.y += 0.004;
        group.rotation.x += 0.0015;
        inner.rotation.y -= 0.006;
      }
      renderer?.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    renderFrame();

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      icoGeo.dispose();
      wireMat.dispose();
      octGeo.dispose();
      octMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      renderer?.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-xl bg-[#0F2744] text-xs text-slate-300">
        Combinatorial Partition Geometry
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl bg-[#0F2744] ring-1 ring-white/10">
      <div
        ref={containerRef}
        className="h-[240px] w-full"
        aria-label="3D geometric lattice representing integer partition structures"
      />
      <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex justify-between text-[11px] text-slate-300">
        <span>Partition Node Lattice</span>
        <span className="font-mono text-[#10B981]">p(n)</span>
      </div>
    </div>
  );
};
