// What every 3D scene of the site shares: the studio light and the reader of our model files.
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const models = (url) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);

/** The studio the metal and the lacquer reflect: a soft room, one big window, two strips and two dark boards that give the gold its depth. */
export function studio(renderer) {
  const s = new Scene(), box = new BoxGeometry();
  const add = (x, y, z, w, h, d, v, tint) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint || 0xffffff).multiplyScalar(v) }));
    m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); return m;
  };
  add(0, 4, 0, 24, 14, 24, 0.5, 0xe6eeff).material.side = BackSide;
  add(0, -2.9, 0, 23, 0.1, 23, 0.42, 0xfff6ea);
  add(-4.5, 10.4, 3, 7, 0.1, 6, 17, 0xfff1de);
  add(6, 10.4, -3, 4, 0.1, 5, 9, 0xffffff);
  add(10.6, 4.5, 4, 0.1, 8, 1.6, 15, 0xfff6ec);
  add(-11, 3.4, 3.4, 0.1, 7, 1.5, 13, 0xffffff);
  add(-1, 5.2, 11.6, 7, 1.1, 0.1, 5, 0xffffff);
  add(2, 6, -11, 10, 2.4, 0.1, 5, 0xdfeaff);
  add(0, 2, 11.9, 12, 5, 0.1, 1.5, 0xffeed6); add(6.6, 2, 10.8, 1.6, 7, 0.1, 0.02); add(-7.2, 1, 10.6, 1.6, 7, 0.1, 0.02); add(1.2, 3.1, 11.6, 9, 0.5, 0.1, 0.1); add(11, 0.5, -3, 0.1, 6, 7, 0.04); add(-11.2, 0, -4, 0.1, 6, 6, 0.04);
  const pmrem = new PMREMGenerator(renderer), env = pmrem.fromScene(s, 0.035).texture;
  pmrem.dispose(); s.traverse((o) => o.material && o.material.dispose()); box.dispose();
  return env;
}
