/* The graphics card, with as little in between as there can be: programs, shapes, and pictures to draw in. */

export type Shape = { array: WebGLVertexArrayObject; count: number; /** How many of it there are, when each has a place of its own. */ times: number; wide: number };
export type Program = { use: () => void; /** One or more numbers, or a list of them, by the name it has in there. */ set: (values: Record<string, number | readonly number[] | Float32Array>) => void };
export type Card = ReturnType<typeof makeCard> & {};

const PRECISE = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n";

export function makeCard(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;

  // Some cards say when they're done with a program, and until then nobody has to stand and wait.
  const says = gl.getExtension("KHR_parallel_shader_compile");
  const all: WebGLProgram[] = [];
  const ready = () => !says || gl.isContextLost() || all.every((each) => gl.getProgramParameter(each, says.COMPLETION_STATUS_KHR));
  /** Both halves at once, and nobody waits for one before the next is asked for. */
  const program = (vertex: string, fragment: string): Program => {
    const made = gl.createProgram();
    const halves = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([kind, text]) => {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, PRECISE + text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
      return shader;
    });
    gl.linkProgram(made);
    all.push(made);
    let known: Map<string, { at: WebGLUniformLocation; kind: number; many: boolean }> | null = null;
    /** Everything it can be told, asked once and only when it's needed. */
    const learn = () => {
      known = new Map();
      if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(made), ...halves.map((each) => gl.getShaderInfoLog(each)));
        return known;
      }
      for (let index = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) - 1; index >= 0; index--) {
        const { name, type, size } = gl.getActiveUniform(made, index)!;
        known.set(name.replace("[0]", ""), { at: gl.getUniformLocation(made, name)!, kind: type, many: size > 1 });
      }
      return known;
    };
    return {
      use: () => gl.useProgram(made),
      set(values) {
        const places = known ?? learn();
        for (const name in values) {
          const place = places.get(name);
          if (!place) continue;
          const value = values[name];
          if (typeof value === "number") {
            if (place.kind === gl.FLOAT) gl.uniform1f(place.at, value);
            else gl.uniform1i(place.at, value);
          } else if (place.kind === gl.FLOAT_MAT4) gl.uniformMatrix4fv(place.at, false, value);
          else if (place.kind === gl.FLOAT_VEC4) gl.uniform4fv(place.at, value);
          else if (place.kind === gl.FLOAT_VEC3) gl.uniform3fv(place.at, value);
          else if (place.kind === gl.FLOAT_VEC2) gl.uniform2fv(place.at, value);
          else gl.uniform1fv(place.at, value);
        }
      },
    };
  };

  /** What a list of numbers holds, corner by corner: so many for each thing it's asked for. */
  const read = (from: number, widths: readonly number[], each: boolean) => {
    const stride = widths.reduce((all, wide) => all + wide, 0) * 4;
    let far = 0;
    widths.forEach((wide, index) => {
      gl.enableVertexAttribArray(from + index);
      gl.vertexAttribPointer(from + index, wide, gl.FLOAT, false, stride, far);
      gl.vertexAttribDivisor(from + index, each ? 1 : 0);
      far += wide * 4;
    });
  };
  const hold = (points: Float32Array, widths: readonly number[], faces?: Uint16Array | Uint32Array): Shape => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    read(0, widths, false);
    if (faces) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    }
    return { array, count: faces?.length ?? points.length / widths.reduce((all, wide) => all + wide, 0), times: 1, wide: faces ? (faces instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT) : 0 };
  };
  /** The same shape in many places. What each has of its own comes after what the shape has. */
  const spread = (shape: Shape, from: number, widths: readonly number[], values: Float32Array | number): ((values: Float32Array, times: number) => void) => {
    gl.bindVertexArray(shape.array);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (typeof values === "number") gl.bufferData(gl.ARRAY_BUFFER, values * 4, gl.DYNAMIC_DRAW);
    else {
      gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
      shape.times = values.length / widths.reduce((all, wide) => all + wide, 0);
    }
    read(from, widths, true);
    return (next, times) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, next);
      shape.times = times;
    };
  };
  const draw = ({ array, count, times, wide }: Shape) => {
    if (!times) return;
    gl.bindVertexArray(array);
    if (wide) gl.drawElementsInstanced(gl.TRIANGLES, count, wide, 0, times);
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, count, times);
  };

  /** Something to draw in that isn't the screen: a picture, or only how far away everything in it is. */
  const picture = (kind: "colour" | "depth") => {
    const [texture, frame] = [gl.createTexture(), gl.createFramebuffer()];
    const room = kind === "colour" ? gl.createRenderbuffer() : null;
    let [wide, high] = [0, 0];
    return {
      texture,
      /** From here on it's drawn in this, or in the lower left of it when that's all that's wanted: one that's made anew for each of several would take the card longer than all the drawing. */
      open(width: number, height: number, much = width, tall = height) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        if (wide !== width || high !== height) {
          [wide, high] = [width, height];
          gl.activeTexture(gl.TEXTURE7);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
          for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
          if (room) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            gl.bindRenderbuffer(gl.RENDERBUFFER, room);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, room);
          } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
            gl.drawBuffers([gl.NONE]);
            gl.readBuffer(gl.NONE);
          }
        }
        gl.viewport(0, 0, much, tall);
      },
    };
  };
  /** A drawing, to be laid on something. */
  const print = (source: HTMLCanvasElement) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    // It's looked at from low down, and would be a blur.
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return texture;
  };
  const lay = (texture: WebGLTexture, place: number) => {
    gl.activeTexture(gl.TEXTURE0 + place);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };
  const forget = ({ array }: Shape) => gl.deleteVertexArray(array);
  return { gl, ready, program, hold, spread, draw, picture, print, lay, forget };
}
