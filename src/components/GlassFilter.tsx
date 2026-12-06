import { Fragment, type Ref } from "react";
import { CHANNELS, channelScales } from "../core/support";

type Props = {
  id: string;
  /** data URL of the displacement map (omit and set it later through imageRef) */
  href?: string;
  width?: number;
  height?: number;
  /** feDisplacementMap scale for red; green and blue bend a little more (dispersion) */
  scale?: number;
  dispersion: number;
  imageRef?: Ref<SVGFEImageElement>;
  mapRef?: (i: number, el: SVGFEDisplacementMapElement | null) => void;
};

/*
  The lens as an SVG filter, used by a surface's backdrop-filter. The backdrop is displaced three
  times, once per colour channel, each a little more than the last: that's the faint rainbow at
  the rim (dispersion). The three are added back together with screen blending.
*/
export function GlassFilter({ id, href, width = 1, height = 1, scale = 0, dispersion, imageRef, mapRef }: Props) {
  const k = channelScales(dispersion);
  return (
    <svg className="lg-defs" aria-hidden focusable="false">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage ref={imageRef} href={href} x="0" y="0" width={width} height={height} preserveAspectRatio="none" result="map" />
        {CHANNELS.map((m, i) => (
          <Fragment key={i}>
            <feDisplacementMap
              ref={mapRef ? (el) => mapRef(i, el) : undefined}
              data-k={k[i]}
              in="SourceGraphic"
              in2="map"
              scale={scale * k[i]}
              xChannelSelector="R"
              yChannelSelector="G"
              result={`d${i}`}
            />
            <feColorMatrix in={`d${i}`} type="matrix" values={m} result={`c${i}`} />
          </Fragment>
        ))}
        <feBlend in="c0" in2="c1" mode="screen" result="c01" />
        <feBlend in="c01" in2="c2" mode="screen" />
      </filter>
    </svg>
  );
}

/** A filter id from React's useId (which may contain characters a url(#…) won't take). */
export const filterId = (prefix: string, id: string) => `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
