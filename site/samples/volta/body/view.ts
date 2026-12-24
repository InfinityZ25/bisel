/* The car, drawn by the graphics card, and turned and opened by whoever has a hand on it. It draws when something about it has changed. */
import { spring, type Moving } from "../spring.js";
import { parts, type Part } from "../model/car.js";
import { about, lens, move, size, through, times, turn, type Matrix } from "./matrix.js";
import { floorFragment, floorVertex, fragment, vertex } from "./shader.js";
import { pillow, skin, wheel, WHEELS, type Mesh } from "./shape.js";

type Rgb = [number, number, number];
export type Paints = { paint: Rgb; dark: Rgb; lamp: Rgb; inside: Rgb; night: boolean };
export type CarState = { open: readonly Part[]; lamps: boolean; charging: boolean; calm: boolean; /** The part under a hand. */ near: Part | null };

/** Where each opens: what it hangs from, and how far it goes. And where a finger looks for it. */
const hinges: Record<Part, { at: [number, number, number]; axis: "y" | "z"; angle: number; middle: [number, number, number]; out: [number, number, number] }> = {
  frontLeft: { at: [3.04, 0, -0.9], axis: "y", angle: -1.08, middle: [2.6, 0.62, -0.95], out: [0, 0, -1] },
  frontRight: { at: [3.04, 0, 0.9], axis: "y", angle: 1.08, middle: [2.6, 0.62, 0.95], out: [0, 0, 1] },
  rearLeft: { at: [2.06, 0, -0.9], axis: "y", angle: -1.05, middle: [1.68, 0.64, -0.95], out: [0, 0, -1] },
  rearRight: { at: [2.06, 0, 0.9], axis: "y", angle: 1.05, middle: [1.68, 0.64, 0.95], out: [0, 0, 1] },
  bonnet: { at: [3.5, 0.95, 0], axis: "z", angle: 0.82, middle: [3.88, 0.93, 0], out: [0.25, 0.95, 0] },
  boot: { at: [0.94, 1.3, 0], axis: "z", angle: -1.12, middle: [0.42, 1.12, 0], out: [-0.6, 0.8, 0] },
  port: { at: [0.44, 0, -0.88], axis: "y", angle: -1.9, middle: [0.35, 0.795, -0.9], out: [-0.25, 0, -0.97] },
};
const none = move(0, 0, 0);

export function makeBody(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const build = (vertexSource: string, fragmentSource: string) => {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    const place = (name: string) => places.get(name) ?? (places.set(name, gl.getUniformLocation(program, name)), places.get(name)!);
    return { program, place };
  };
  const body = build(vertex, fragment);
  const ground = build(floorVertex, floorFragment);
  const load = ({ points, faces }: Mesh) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    for (const [index, length, from] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, length, gl.FLOAT, false, 28, from);
    }
    return { array, count: faces.length };
  };
  const [shell, drum, box] = [load(skin()), load(wheel()), load(pillow(0.42))];
  const plane = load({ points: new Float32Array([[-5, -5], [10, -5], [-5, 5], [10, 5]].flatMap(([x, z]) => [x, 0, z, 0, 1, 0, 0])), faces: new Uint16Array([0, 1, 2, 1, 3, 2]) });
  /** What's in it: a floor, two seats, a bench and a dashboard. */
  const seat = (x: number, z: number, long: number) => [[x, 0.42, z, 0.27, 0.1, long, 0], [x - 0.27, 0.74, z, 0.09, 0.34, long, 0.22], [x - 0.36, 1.1, z, 0.055, 0.09, long * 0.5, 0.22]];
  const insides = [[2.24, 0.27, 0, 0.98, 0.05, 0.8, 0], ...seat(2.35, -0.38, 0.25), ...seat(2.35, 0.38, 0.25), ...seat(1.45, 0, 0.62), [3.08, 0.78, 0, 0.16, 0.09, 0.76, 0]].map(([x, y, z, a, b, c, lean]) => times(times(move(x, y, z), turn("z", lean)), size(a, b, c)));

  const pose = { yaw: { at: 0.7, speed: 0 }, pitch: { at: 0.24, speed: 0 }, lamps: { at: 0, speed: 0 }, glow: { at: 0, speed: 0 }, near: parts.map((): Moving => ({ at: 0, speed: 0 })), open: parts.map((): Moving => ({ at: 0, speed: 0 })) };
  let goal = { yaw: 0.7, pitch: 0.24 };
  let camera: Matrix = none;
  let eye: [number, number, number] = [0, 0, 0];
  let first = true;

  const look = (width: number, height: number) => {
    const aspect = width / height;
    // In a tall box there's room to see its roof.
    const [yaw, pitch] = [pose.yaw.at, pose.pitch.at + Math.min(0.14, Math.max(0, 1.5 - aspect) * 0.2)];
    const focal = 3.4;
    // Far enough that it fits whichever way it's turned, and with its doors open.
    const doors = Math.max(...pose.open.slice(0, 4).map(({ at }) => at));
    const across = 2.2 * Math.abs(Math.sin(yaw)) + (1 + doors * 0.75) * Math.abs(Math.cos(yaw)) + 0.24;
    const far = Math.max((across * focal) / (aspect * 0.93), (1.35 * focal) / 0.9);
    const middle = [2.25, 0.56, 0];
    const out = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)];
    eye = [middle[0] + out[0] * far, middle[1] + out[1] * far, middle[2] + out[2] * far];
    // Yaw 0 looks at its face; a quarter turn on, at its right side.
    const turned = times(turn("x", pitch), times(turn("y", yaw - Math.PI / 2), move(-middle[0], -middle[1], -middle[2])));
    camera = times(times(lens(focal, aspect, 1, far + 14), move(0, 0, -far)), turned);
  };

  return {
    resize(width: number, height: number, dense: number) {
      canvas.width = Math.round(width * dense);
      canvas.height = Math.round(height * dense);
    },
    /** Turned by hand it's there at once; let go, it goes on to where it was thrown. */
    aim(yaw: number, held: boolean, speed = 0) {
      goal.yaw = yaw;
      if (held) pose.yaw = { at: yaw, speed: 0 };
      else pose.yaw.speed = speed;
    },
    get yaw() {
      return pose.yaw.at;
    },
    /** Where a finger would press for each part, as shares of the box, and whether it's on the side that's seen. */
    spots() {
      const [cx, cy, cz] = eye;
      return parts.map((part, index) => {
        const { middle, out, at, axis, angle } = hinges[part];
        const opened = about(...at, axis, angle * pose.open[index].at);
        const place = [0, 1, 2].map((row) => opened[row] * middle[0] + opened[4 + row] * middle[1] + opened[8 + row] * middle[2] + opened[12 + row]);
        const { x, y } = through(camera, place[0], place[1], place[2]);
        const away = [cx - middle[0], cy - middle[1], cz - middle[2]];
        const facing = (away[0] * out[0] + away[1] * out[1] + away[2] * out[2]) / Math.hypot(...away);
        return { part, x: (x + 1) / 2, y: (1 - y) / 2, facing };
      });
    },
    /** Gives back whether there's more to come. */
    draw({ open, lamps, charging, calm, near }: CarState, { paint, dark, lamp, inside, night }: Paints, seconds: number): boolean {
      const slow = Math.min(0.05, seconds);
      const follow = (it: Moving, to: number, response: number, damping: number) => (calm || first ? Object.assign(it, { at: to, speed: 0 }) : slow > 0 && spring(it, to, slow, response, damping));
      parts.forEach((part, index) => {
        follow(pose.open[index], Number(open.includes(part)), part === "port" ? 0.35 : 0.62, 0.78);
        follow(pose.near[index], Number(near === part), 0.18, 1);
      });
      follow(pose.yaw, goal.yaw, 0.7, 0.9);
      follow(pose.pitch, goal.pitch, 0.7, 1);
      follow(pose.lamps, Number(lamps), 0.28, 1);
      follow(pose.glow, Number(charging), 0.5, 1);
      first = false;
      const { width, height } = canvas;
      look(width, height);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(body.program);
      const { place } = body;
      gl.uniformMatrix4fv(place("view"), false, camera);
      for (const [name, value] of Object.entries({ eye, paint, dark, lamp, inside })) gl.uniform3fv(place(name), value);
      const doors = pose.open.slice(0, 4).map(({ at }) => at);
      for (const [name, value] of Object.entries({ night: Number(night), lamps: pose.lamps.at, cabin: Math.min(1, Math.max(...doors, pose.open[5].at * 0.6)), glowing: pose.glow.at })) gl.uniform1f(place(name), value);
      gl.uniform1fv(place("open"), pose.open.map(({ at }) => at));
      gl.uniform1fv(place("near"), pose.near.map(({ at }) => at));
      const put = (mesh: { array: WebGLVertexArrayObject; count: number }, kind: number, at: Matrix) => {
        gl.uniform1i(place("kind"), kind);
        gl.uniformMatrix4fv(place("part"), false, at);
        gl.bindVertexArray(mesh.array);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      };
      // On black glass it stands on its own picture.
      for (const mirror of night ? [-1, 1] : [1]) {
        gl.uniform1f(place("mirror"), mirror);
        if (mirror > 0) gl.clear(gl.DEPTH_BUFFER_BIT);
        for (const x of [WHEELS.rear, WHEELS.front]) for (const side of [-1, 1]) put(drum, 8, times(times(move(x, WHEELS.high, side * WHEELS.out), side < 0 ? turn("y", Math.PI) : none), size(WHEELS.grown, WHEELS.grown, 1)));
        for (const x of [WHEELS.rear, WHEELS.front]) put(box, 9, times(move(x, 0.4, 0), size(0.5, 0.47, 0.8)));
        for (const at of insides) put(box, 7, at);
        put(shell, -1, none);
        parts.forEach((part, index) => {
          const { at, axis, angle } = hinges[part];
          if (pose.open[index].at > 0.004) put(shell, index, about(...at, axis, angle * pose.open[index].at));
        });
      }
      gl.useProgram(ground.program);
      gl.depthMask(false);
      gl.uniformMatrix4fv(ground.place("view"), false, camera);
      gl.uniform3fv(ground.place("lamp"), lamp);
      gl.uniform1f(ground.place("night"), Number(night));
      gl.uniform2f(ground.place("size"), gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(ground.place("lamps"), pose.lamps.at);
      gl.uniform1fv(ground.place("sides"), [Math.max(doors[0], doors[2]), Math.max(doors[1], doors[3])]);
      gl.bindVertexArray(plane.array);
      gl.drawElements(gl.TRIANGLES, plane.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      return [pose.yaw, pose.pitch, pose.lamps, pose.glow, ...pose.open, ...pose.near].some(({ speed }) => Math.abs(speed) > 0.002);
    },
    close() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
export type Body = NonNullable<ReturnType<typeof makeBody>>;
