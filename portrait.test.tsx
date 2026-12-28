import { LumiSprite } from "./guide/sprite";
export default (
  <window title="Lumi poses" w={960} h={264} bg="#22303e">
    <main style="display:flex;flex-direction:row">
      <LumiSprite size={320} pose={0} />
      <LumiSprite size={320} pose={2.3} />
      <LumiSprite size={320} pose={3.45} />
    </main>
  </window>
);
