import type { Element } from "ziran";
import sheet from "../assets/guide-flight.webp";
import "./sprite.css";

const frames = [0, 1, 2, 3, 4, 5, 6, 7];

export function LumiSprite(): Element {
  return (
    <div className="lumi-sprite" aria-hidden={true}>
      <div className="lumi-sprite-strip">
        {frames.map((frame) => (
          <img
            key={`lumi-frame-${frame}`}
            src={sheet}
            srcX={4 + 200 * (frame % 4)}
            srcY={4 + 165 * Math.floor(frame / 4)}
            srcWidth={192}
            srcHeight={157}
            width={72}
            height={59}
            alt=""
          />
        ))}
      </div>
    </div>
  );
}
