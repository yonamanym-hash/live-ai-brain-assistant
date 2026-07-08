import React, { useRef, useEffect, useState } from 'react';
import { Platform, View, StyleSheet } from 'react-native';

interface Robot3DBrainProps {
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  emotion: 'neutral' | 'happy' | 'thinking' | 'excited' | 'calm';
}

function Robot3DWebCore({ isListening, isThinking, isSpeaking, emotion }: Robot3DBrainProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const stateRef = useRef({ isListening, isThinking, isSpeaking, emotion });
  stateRef.current = { isListening, isThinking, isSpeaking, emotion };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';
    script.onload = () => {
      const THREE = (window as any).THREE;
      if (!THREE) { setWebglFailed(true); return; }

      let renderer: any;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
      catch { setWebglFailed(true); return; }
      if (!renderer?.domElement) { setWebglFailed(true); return; }

      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      camera.position.z = 8;
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0x4a00e0, 0.8));
      const pl1 = new THREE.PointLight(0x8b5cf6, 2, 15); pl1.position.set(3, 2, 4); scene.add(pl1);
      const pl2 = new THREE.PointLight(0x06b6d4, 1.5, 12); pl2.position.set(-3, -1, 3); scene.add(pl2);
      const pl3 = new THREE.PointLight(0xf97316, 1, 10); pl3.position.set(0, 3, -3); scene.add(pl3);

      const brainGeo = new THREE.IcosahedronGeometry(1.5, 3);
      const brainMat = new THREE.MeshPhongMaterial({
        color: 0x8b5cf6, transparent: true, opacity: 0.85,
        emissive: 0x4a00e0, emissiveIntensity: 0.4, specular: 0x222222, shininess: 30,
      });
      const brain = new THREE.Mesh(brainGeo, brainMat); scene.add(brain);

      const wireGeo = new THREE.IcosahedronGeometry(1.55, 2);
      const wireMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.25 });
      const wireframe = new THREE.Mesh(wireGeo, wireMat); scene.add(wireframe);

      const ringMat = new THREE.MeshPhongMaterial({ color: 0x8b5cf6, emissive: 0x4a00e0, emissiveIntensity: 0.6, specular: 0x444444, shininess: 60 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.04, 16, 100), ringMat);
      ring.rotation.x = Math.PI / 2.5; scene.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.03, 16, 80), ringMat.clone());
      ring2.rotation.x = Math.PI / 1.8; ring2.rotation.y = Math.PI / 3; scene.add(ring2);

      const pc = 120;
      const pGeo = new THREE.BufferGeometry();
      const pos = new Float32Array(pc * 3);
      const pd: { r: number; s: number; o: number; a: number }[] = [];
      for (let i = 0; i < pc; i++) {
        const r = 2.0 + Math.random() * 1.5, th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI;
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
        pos[i * 3 + 2] = r * Math.cos(ph);
        pd.push({ r, s: 0.2 + Math.random() * 0.6, o: Math.random() * Math.PI * 2, a: Math.random() > 0.5 ? 1 : -1 });
      }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x06b6d4, size: 0.04, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false }));
      scene.add(pts);

      let time = 0;
      const ec: Record<string, number> = { neutral: 0x8b5cf6, happy: 0x22c55e, thinking: 0xf97316, excited: 0xef4444, calm: 0x06b6d4 };

      const animate = () => {
        requestAnimationFrame(animate);
        time += 0.016;
        const st = stateRef.current;
        const pulse = 1 + Math.sin(time * 2.5) * 0.04;
        brain.scale.setScalar(pulse); wireframe.scale.setScalar(pulse);
        brain.rotation.y += 0.003; wireframe.rotation.y += 0.003;
        brain.rotation.x += 0.001; wireframe.rotation.x += 0.001;
        ring.rotation.z += 0.005; ring2.rotation.z -= 0.004;

        const arr = pGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < pc; i++) {
          const d = pd[i], ang = time * d.s * d.a + d.o, phi = (i / pc) * Math.PI;
          arr[i * 3] = d.r * Math.sin(phi) * Math.cos(ang);
          arr[i * 3 + 1] = d.r * Math.sin(phi) * Math.sin(ang);
          arr[i * 3 + 2] = d.r * Math.cos(phi);
        }
        pGeo.attributes.position.needsUpdate = true;

        if (st.isSpeaking) { brainMat.emissiveIntensity = 0.6 + Math.sin(time * 6) * 0.3; brainMat.color.setHex(0x06b6d4); pl1.intensity = 2.5 + Math.sin(time * 8) * 1; pl2.intensity = 2 + Math.cos(time * 8) * 0.8; }
        else if (st.isThinking) { brainMat.emissiveIntensity = 0.5 + Math.sin(time * 4) * 0.2; brainMat.color.setHex(0xf97316); pl3.intensity = 1.8 + Math.sin(time * 6) * 0.7; }
        else if (st.isListening) { brainMat.emissiveIntensity = 0.5 + Math.sin(time * 5) * 0.2; brainMat.color.setHex(0x22c55e); pl2.intensity = 2 + Math.sin(time * 7) * 0.6; }
        else { brainMat.emissiveIntensity = 0.4; brainMat.color.lerp(new THREE.Color(0x8b5cf6), 0.02); }
        brainMat.emissive.lerp(new THREE.Color(ec[st.emotion] || 0x8b5cf6), 0.03);
        renderer.render(scene, camera);
      };
      animate();

      const onResize = () => { const nw = container.clientWidth || 300; const nh = container.clientHeight || 300; camera.aspect = nw / nh; camera.updateProjectionMatrix(); renderer.setSize(nw, nh); };
      window.addEventListener('resize', onResize);
      (container as any)._cleanup = () => { window.removeEventListener('resize', onResize); if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement); renderer.dispose(); scene.clear(); };
      setReady(true);
    };
    script.onerror = () => setWebglFailed(true);
    document.head.appendChild(script);

    return () => { const cl = (container as any)._cleanup; if (cl) cl(); };
  }, []);

  if (webglFailed) {
    return React.createElement(View, { style: [styles.fbBase, { borderColor: colorMap[emotion], backgroundColor: colorMap[emotion] + '1a' }] },
      React.createElement(View, { style: [styles.fbInner, { backgroundColor: colorMap[emotion] + '33' }] },
        React.createElement(View, { style: [styles.fbCore, { backgroundColor: colorMap[emotion] }] })
      )
    );
  }

  return React.createElement(View, { style: styles.webContainer },
    React.createElement('div', { ref: containerRef, style: { width: '100%', height: '100%' } })
  );
}

const colorMap: Record<string, string> = { neutral: '#8b5cf6', happy: '#22c55e', thinking: '#f97316', excited: '#ef4444', calm: '#06b6d4' };

export default function Robot3DBrain(props: Robot3DBrainProps) {
  if (Platform.OS !== 'web') {
    return React.createElement(View, { style: [styles.fbBase, { borderColor: colorMap[props.emotion], backgroundColor: colorMap[props.emotion] + '1a' }] },
      React.createElement(View, { style: [styles.fbInner, { backgroundColor: colorMap[props.emotion] + '33' }] },
        React.createElement(View, { style: [styles.fbCore, { backgroundColor: colorMap[props.emotion] }] })
      )
    );
  }
  return React.createElement(Robot3DWebCore, props);
}

const styles = StyleSheet.create({
  webContainer: { width: 280, height: 280, alignSelf: 'center' as const },
  fbBase: { width: 280, height: 280, alignSelf: 'center' as const, borderRadius: 140, borderWidth: 2, justifyContent: 'center' as const, alignItems: 'center' as const },
  fbInner: { width: 160, height: 160, borderRadius: 80, justifyContent: 'center' as const, alignItems: 'center' as const },
  fbCore: { width: 60, height: 60, borderRadius: 30, opacity: 0.8 },
});
