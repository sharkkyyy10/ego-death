import {
  CanvasTexture,
  Mesh,
  NoBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";
import { hash32 } from "../lib/rng.ts";
import { type CardData, drawFace } from "./face.ts";
import { fragment, H, vertex, W } from "./shader.ts";

const FOIL = { unrated: 0.55, common: 0.55, rare: 0.7, epic: 0.8, legendary: 0.9, mythic: 1 };
const FOV = 24;
const MAX_LEAN = 0.42;

/** Draws one card. Rendering happens only when `render` is called, so the caller decides about motion. */
export class CardRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private face = document.createElement("canvas");
  private texture: CanvasTexture;

  /** Throws when WebGL is not available. */
  constructor(width: number, height: number, faceWidth: number) {
    this.gl = new WebGLRenderer({ antialias: true, alpha: true });
    this.gl.setClearColor(0, 0);
    this.gl.debug.onShaderError = (gl, _program, vs, fs) => {
      throw new Error(`shader: ${gl.getShaderInfoLog(vs) ?? ""} ${gl.getShaderInfoLog(fs) ?? ""}`);
    };
    this.canvas = this.gl.domElement;
    this.face.width = faceWidth;
    this.face.height = Math.round((faceWidth * H) / W);
    this.texture = new CanvasTexture(this.face);
    this.texture.premultiplyAlpha = true;
    this.texture.anisotropy = 4;
    this.camera = new PerspectiveCamera(FOV, 1, 1, 1000);
    this.mesh = new Mesh(
      new PlaneGeometry(63, 88),
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        blending: NoBlending,
        uniforms: {
          uTraits: { value: new Array<number>(8).fill(50) },
          uSeed: { value: 0 },
          uFoil: { value: 0.5 },
          uTilt: { value: new Vector2() },
          uFace: { value: this.texture },
        },
      }),
    );
    this.scene.add(this.mesh);
    this.resize(width, height);
  }

  resize(width: number, height: number): void {
    this.gl.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Leave just enough room around the card for its tilted corners.
    const tall = Math.max(88, 63 / this.camera.aspect) * 1.07;
    this.camera.position.z = tall / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.updateProjectionMatrix();
  }

  /** `seed` feeds the noise; it defaults to a hash of the specimen, so equal specimens get equal art. */
  setCard(d: CardData, seed = hash32(d.specimen) / 4294967296): void {
    const u = this.mesh.material.uniforms;
    u.uTraits.value = d.values;
    u.uSeed.value = seed;
    u.uFoil.value = FOIL[d.tier ?? "unrated"];
    drawFace(this.face, d);
    this.texture.needsUpdate = true;
  }

  setFoil(amount: number): void {
    this.mesh.material.uniforms.uFoil.value = amount;
  }

  /** Tilt from -1 to 1 on both axes. */
  render(x: number, y: number): void {
    this.mesh.material.uniforms.uTilt.value.set(x, y);
    this.mesh.rotation.set(y * MAX_LEAN, x * MAX_LEAN, 0);
    this.gl.render(this.scene, this.camera);
  }

  /** Hash of the pixels of a fresh frame. */
  hash(x: number, y: number): string {
    this.render(x, y);
    const gl = this.gl.getContext();
    const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let a = 0x811c9dc5;
    for (let i = 0; i < pixels.length; i++) a = Math.imul(a ^ pixels[i], 0x01000193);
    return (a >>> 0).toString(16).padStart(8, "0");
  }

  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
