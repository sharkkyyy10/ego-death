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
import { type CardData, drawFace } from "./face.ts";
import { type Look, look } from "./morph.ts";
import { fragment, H, vertex, W } from "./shader.ts";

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
          uSeeds: { value: new Vector2() },
          uMix: { value: 0 },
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

  setCard(d: CardData): void {
    this.setLook(look(d));
  }

  setLook(l: Look): void {
    const u = this.mesh.material.uniforms;
    u.uTraits.value = l.data.values;
    u.uSeeds.value.set(l.seedA, l.seedB);
    u.uMix.value = l.mix;
    u.uFoil.value = l.foil;
    drawFace(this.face, l.data);
    this.texture.needsUpdate = true;
  }

  /** Tilt from -1 to 1 on both axes. */
  render(x: number, y: number): void {
    this.mesh.material.uniforms.uTilt.value.set(x, y);
    this.mesh.rotation.set(y * MAX_LEAN, x * MAX_LEAN, 0);
    this.gl.render(this.scene, this.camera);
  }

  /** The pixels of a fresh frame. */
  pixels(x: number, y: number): Uint8Array {
    this.render(x, y);
    const gl = this.gl.getContext();
    const out = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out;
  }

  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
