import * as THREE from 'three';

// Studyjne środowisko generowane w kodzie: gradientowa kopuła + duże softboxy i listwy świetlne.
// Dzięki nim lakier (zwłaszcza czarny) odbija czytelne, jasne linie, które pokazują kształt nadwozia.
export function makeStudioEnv(renderer) {
  const s = new THREE.Scene();
  // kopuła z gradientem pionowym
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.00, '#cfd8ea'); gr.addColorStop(0.35, '#7d889c'); gr.addColorStop(0.5, '#59627a'); gr.addColorStop(0.62, '#2d3442'); gr.addColorStop(1.0, '#12151b');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, color: new THREE.Color(0.9, 0.9, 0.9) }));
  s.add(dome);
  const panel = (w, h, I, pos, tint = 0xffffff, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(I), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  // duży softbox nad autem
  panel(14, 7, 5.5, [0, 9, 0]);
  panel(5, 16, 3.2, [-3.5, 8.5, 0]);   // wąska długa listwa na dachu/maski
  // pionowe listwy po bokach (podkreślają linię barków i drzwi)
  panel(1.6, 7, 8, [11, 3.4, 0]);
  panel(1.6, 7, 8, [-11, 3.4, 0]);
  panel(1.6, 7, 6, [10, 3.4, 8], 0xdde8ff);
  panel(1.6, 7, 6, [-10, 3.4, 8], 0xdde8ff);
  panel(1.6, 7, 6, [10, 3.4, -8], 0xfff0dd);
  panel(1.6, 7, 6, [-10, 3.4, -8], 0xfff0dd);
  // poziome listwy na wysokości linii bocznej (długie odbicie wzdłuż drzwi)
  panel(22, 0.7, 5, [0, 1.6, 12]);
  panel(22, 0.7, 5, [0, 1.6, -12]);
  panel(22, 0.5, 3, [0, 4.6, 12.5], 0xe6efff);
  panel(22, 0.5, 3, [0, 4.6, -12.5], 0xe6efff);
  // przód/tył: białe panele (odbicia na masce, bagażniku i zderzakach)
  panel(8, 3.6, 4, [14, 4, 0]);
  panel(8, 3.6, 4, [-14, 4, 0]);
  // jasna podłoga-odbijacz (rozjaśnia dolne partie nadwozia)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.58, 0.64) }));
  floor.position.y = -0.5; s.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.012, 0.1, 100);
  s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
  pm.dispose();
  return rt.texture;
}
