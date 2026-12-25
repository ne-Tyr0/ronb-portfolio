// Works out the way back for the 3x3 on a thread of its own, so the picture never stops for it: the same engine, only its
// solver used. Its tables take about half a second, once.
interface Raw {
  memory: WebAssembly.Memory;
  buffer(): number;
  cael_ready(): number;
  way_back(): number;
}
let made: Promise<Raw> | null = null;
const make = async (file: string): Promise<Raw> => {
  const { instance } = await WebAssembly.instantiate(await (await fetch(file)).arrayBuffer());
  return instance.exports as unknown as Raw;
};
onmessage = async (e: MessageEvent<[string, Float32Array]>) => {
  const [file, cube] = e.data;
  const x = await (made ??= make(file));
  new Float32Array(x.memory.buffer, x.buffer(), 40).set(cube);
  const n = x.way_back();
  postMessage(Array.from(new Float32Array(x.memory.buffer, x.buffer(), n)));
};
